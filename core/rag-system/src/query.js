import { initializeDatabase, cosineSimilarity } from './utils.js'
import { createEmbedding } from './embeddings.js'

class RAGQueryEngine {
    constructor() {
        this.db = initializeDatabase()
    }

    async search(query, limit = 5, threshold = 0.1) {
        console.log(`🔍 Searching for: "${query}"`)
        
        // Create query embedding
        const queryEmbedding = await createEmbedding(query)
        
        // Get all embeddings from database
        const embeddings = this.db.prepare(`
            SELECT e.*, d.title, d.content, d.file_path, d.chunk_index
            FROM embeddings e
            JOIN documents d ON e.document_id = d.id
        `).all()
        
        // Calculate similarities
        const results = []
        for (const row of embeddings) {
            const embedding = JSON.parse(row.embedding)
            const similarity = cosineSimilarity(queryEmbedding, embedding)
            
            if (similarity > threshold) {
                const metadata = JSON.parse(row.metadata || '{}')
                results.push({
                    score: similarity,
                    title: row.title,
                    content: row.content,
                    filePath: row.file_path,
                    chunkIndex: row.chunk_index,
                    isCode: metadata.is_code || false,
                    language: metadata.language,
                    metadata
                })
            }
        }
        
        // Sort by similarity and return top results
        results.sort((a, b) => b.score - a.score)
        return results.slice(0, limit)
    }

    async searchWithContext(query, limit = 5) {
        const results = await this.search(query, limit * 2) // Get more for filtering
        
        // Group results by file and enhance with context
        const grouped = {}
        for (const result of results) {
            const file = result.filePath
            if (!grouped[file]) {
                grouped[file] = []
            }
            grouped[file].push(result)
        }
        
        // Take best result from each file, up to limit
        const finalResults = []
        const files = Object.keys(grouped).sort((a, b) => {
            const maxScoreA = Math.max(...grouped[a].map(r => r.score))
            const maxScoreB = Math.max(...grouped[b].map(r => r.score))
            return maxScoreB - maxScoreA
        })
        
        for (const file of files.slice(0, limit)) {
            const bestFromFile = grouped[file][0]
            
            // Add context from surrounding chunks
            const contextChunks = this.getContextChunks(bestFromFile.filePath, bestFromFile.chunkIndex)
            bestFromFile.context = contextChunks
            
            finalResults.push(bestFromFile)
        }
        
        return finalResults
    }

    getContextChunks(filePath, chunkIndex, contextSize = 1) {
        if (chunkIndex < 0) return [] // Code blocks don't have context
        
        const chunks = this.db.prepare(`
            SELECT content, chunk_index
            FROM documents
            WHERE file_path = ? AND chunk_index BETWEEN ? AND ?
            ORDER BY chunk_index
        `).all(
            filePath,
            Math.max(0, chunkIndex - contextSize),
            chunkIndex + contextSize
        )
        
        return chunks
    }

    formatResults(results) {
        let output = ''
        
        for (let i = 0; i < results.length; i++) {
            const result = results[i]
            const fileName = result.filePath.split('/').pop()
            
            output += `\n${'='.repeat(60)}\n`
            output += `📄 ${result.title}\n`
            output += `📁 File: ${fileName}\n`
            output += `🎯 Relevance: ${(result.score * 100).toFixed(1)}%\n`
            
            if (result.isCode) {
                output += `💻 Code (${result.language}):\n`
                output += '```' + (result.language || 'javascript') + '\n'
                output += result.content + '\n'
                output += '```\n'
            } else {
                output += `📝 Content:\n`
                output += result.content + '\n'
                
                if (result.context && result.context.length > 1) {
                    output += `\n🔗 Context:\n`
                    for (const ctx of result.context) {
                        if (ctx.chunk_index !== result.chunkIndex) {
                            output += `  ${ctx.content.substring(0, 200)}...\n`
                        }
                    }
                }
            }
        }
        
        return output
    }

    getStats() {
        const docCount = this.db.prepare('SELECT COUNT(*) as count FROM documents').get()
        const embeddingCount = this.db.prepare('SELECT COUNT(*) as count FROM embeddings').get()
        const fileCount = this.db.prepare('SELECT COUNT(DISTINCT file_path) as count FROM documents').get()
        
        return {
            documents: docCount.count,
            embeddings: embeddingCount.count,
            files: fileCount.count
        }
    }
}

// CLI interface
if (import.meta.url === `file://${process.argv[1]}`) {
    const engine = new RAGQueryEngine()
    const query = process.argv[2]
    
    if (!query) {
        console.log('Usage: node query.js "your search query"')
        console.log('\nDatabase stats:')
        console.log(engine.getStats())
        process.exit(1)
    }
    
    try {
        const results = await engine.searchWithContext(query, 3)
        
        if (results.length === 0) {
            console.log('❌ No relevant results found. Try a different query.')
        } else {
            console.log(engine.formatResults(results))
        }
    } catch (error) {
        console.error('❌ Search error:', error.message)
    }
}

export default RAGQueryEngine