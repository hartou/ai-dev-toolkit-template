import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { marked } from 'marked'
import * as cheerio from 'cheerio'
import { initializeDatabase, chunkText, extractCodeBlocks, cleanText } from './utils.js'
import { createEmbedding } from './embeddings.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

class DocumentIndexer {
    constructor() {
        this.db = initializeDatabase()
        this.docsPath = path.join(__dirname, '../../docs-reference')
        this.legacyPath = path.join(__dirname, '../../JointJsTuto') // Fallback
    }

    async indexAllDocuments() {
        console.log('🔍 Starting document indexing...')
        
        // Clear existing data
        this.db.prepare('DELETE FROM embeddings').run()
        this.db.prepare('DELETE FROM documents').run()
        
        const files = this.getDocumentFiles()
        console.log(`📁 Found ${files.length} files to index`)
        
        for (const file of files) {
            await this.indexDocument(file)
        }
        
        console.log('✅ Indexing complete!')
    }

    getDocumentFiles() {
        const files = []
        
        function scanDirectory(dir, basePath = '') {
            if (!fs.existsSync(dir)) {
                console.log(`⚠️  Directory not found: ${dir}`)
                return
            }
            
            const items = fs.readdirSync(dir)
            
            for (const item of items) {
                const fullPath = path.join(dir, item)
                const stat = fs.statSync(fullPath)
                
                if (stat.isDirectory()) {
                    scanDirectory(fullPath, path.join(basePath, item))
                } else if (item.endsWith('.md') || 
                          item.endsWith('.html') || 
                          item.endsWith('.js') ||
                          item.endsWith('.ts') ||
                          item.endsWith('.json')) {
                    files.push(fullPath)
                }
            }
        }
        
        // Scan primary docs-reference directory
        console.log(`📖 Scanning docs-reference: ${this.docsPath}`)
        scanDirectory(this.docsPath)
        
        // Fallback to legacy JointJsTuto if docs-reference is empty
        if (files.length === 0 && fs.existsSync(this.legacyPath)) {
            console.log(`📖 Falling back to JointJsTuto: ${this.legacyPath}`)
            scanDirectory(this.legacyPath)
        }
        
        return files
    }

    async indexDocument(filePath) {
        try {
            console.log(`📄 Processing: ${path.basename(filePath)}`)
            
            const content = fs.readFileSync(filePath, 'utf8')
            const { title, cleanContent } = this.processContent(filePath, content)
            
            // Extract code blocks for special handling
            const codeBlocks = extractCodeBlocks(content)
            
            // Chunk the content
            const chunks = chunkText(cleanContent, 800, 150)
            
            for (let i = 0; i < chunks.length; i++) {
                const chunk = chunks[i]
                
                // Store document chunk
                const docResult = this.db.prepare(`
                    INSERT INTO documents (file_path, title, content, chunk_index)
                    VALUES (?, ?, ?, ?)
                `).run(filePath, title, chunk.text, i)
                
                // Create embedding
                const embedding = await createEmbedding(chunk.text)
                
                // Store embedding
                this.db.prepare(`
                    INSERT INTO embeddings (document_id, embedding, chunk_text, metadata)
                    VALUES (?, ?, ?, ?)
                `).run(
                    docResult.lastInsertRowid,
                    JSON.stringify(embedding),
                    chunk.text,
                    JSON.stringify({
                        file: path.basename(filePath),
                        chunk_index: i,
                        has_code: codeBlocks.length > 0,
                        code_count: codeBlocks.length
                    })
                )
            }
            
            // Index code blocks separately if significant
            for (let i = 0; i < codeBlocks.length; i++) {
                const block = codeBlocks[i]
                if (block.code.length > 100) { // Only index substantial code blocks
                    
                    const codeDocResult = this.db.prepare(`
                        INSERT INTO documents (file_path, title, content, chunk_index)
                        VALUES (?, ?, ?, ?)
                    `).run(
                        filePath,
                        `${title} - Code Block ${i + 1}`,
                        block.code,
                        -1 - i // Negative index for code blocks
                    )
                    
                    const codeEmbedding = await createEmbedding(
                        `${block.language} code: ${block.code.substring(0, 500)}`
                    )
                    
                    this.db.prepare(`
                        INSERT INTO embeddings (document_id, embedding, chunk_text, metadata)
                        VALUES (?, ?, ?, ?)
                    `).run(
                        codeDocResult.lastInsertRowid,
                        JSON.stringify(codeEmbedding),
                        block.code,
                        JSON.stringify({
                            file: path.basename(filePath),
                            type: 'code_block',
                            language: block.language,
                            is_code: true
                        })
                    )
                }
            }
            
        } catch (error) {
            console.error(`❌ Error processing ${filePath}:`, error.message)
        }
    }

    processContent(filePath, content) {
        const ext = path.extname(filePath)
        let title = path.basename(filePath, ext)
        let cleanContent = content
        
        if (ext === '.html') {
            const $ = cheerio.load(content)
            title = $('title').text() || $('h1').first().text() || title
            
            // Remove script tags and get main content
            $('script, style, nav, footer').remove()
            cleanContent = $('body').text() || $.text()
            
        } else if (ext === '.md') {
            // Extract title from markdown
            const titleMatch = content.match(/^#\s+(.+)$/m)
            if (titleMatch) {
                title = titleMatch[1]
            }
            
            // Convert to HTML then extract text for cleaner processing
            const html = marked(content)
            const $ = cheerio.load(html)
            cleanContent = $.text()
        }
        
        return {
            title: title.trim(),
            cleanContent: cleanText(cleanContent)
        }
    }
}

// Run indexing if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
    const indexer = new DocumentIndexer()
    await indexer.indexAllDocuments()
}