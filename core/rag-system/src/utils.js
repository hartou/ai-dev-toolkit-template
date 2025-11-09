import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import Database from 'better-sqlite3'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Database setup
const dbPath = path.join(__dirname, '../db/rag.db')
const schemaPath = path.join(__dirname, '../db/schema.sql')

export function initializeDatabase() {
    // Ensure db directory exists
    const dbDir = path.dirname(dbPath)
    if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true })
    }

    // Create/connect to database
    const db = new Database(dbPath)
    
    // Read and execute schema
    const schema = fs.readFileSync(schemaPath, 'utf8')
    db.exec(schema)
    
    console.log('✅ Database initialized successfully')
    return db
}

// Text chunking utilities
export function chunkText(text, maxLength = 1000, overlap = 200) {
    const chunks = []
    let start = 0
    
    while (start < text.length) {
        let end = start + maxLength
        
        // Try to break at sentence boundaries
        if (end < text.length) {
            const lastPeriod = text.lastIndexOf('.', end)
            const lastNewline = text.lastIndexOf('\n', end)
            const breakPoint = Math.max(lastPeriod, lastNewline)
            
            if (breakPoint > start + maxLength * 0.7) {
                end = breakPoint + 1
            }
        }
        
        chunks.push({
            text: text.slice(start, end).trim(),
            start,
            end
        })
        
        start = end - overlap
    }
    
    return chunks
}

// Cosine similarity for vector comparison
export function cosineSimilarity(vecA, vecB) {
    if (vecA.length !== vecB.length) {
        throw new Error('Vectors must have same length')
    }
    
    let dotProduct = 0
    let normA = 0
    let normB = 0
    
    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i]
        normA += vecA[i] * vecA[i]
        normB += vecB[i] * vecB[i]
    }
    
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB))
}

// Extract code blocks from markdown/html
export function extractCodeBlocks(content) {
    const codeBlocks = []
    
    // Markdown code blocks
    const markdownRegex = /```(\w+)?\n([\s\S]*?)```/g
    let match
    
    while ((match = markdownRegex.exec(content)) !== null) {
        codeBlocks.push({
            language: match[1] || 'javascript',
            code: match[2].trim(),
            type: 'markdown'
        })
    }
    
    // HTML script/pre blocks
    const htmlRegex = /<(?:script|pre)(?:[^>]*)>([\s\S]*?)<\/(?:script|pre)>/gi
    while ((match = htmlRegex.exec(content)) !== null) {
        codeBlocks.push({
            language: 'javascript',
            code: match[1].trim(),
            type: 'html'
        })
    }
    
    return codeBlocks
}

// Clean text for better embeddings
export function cleanText(text) {
    return text
        .replace(/\s+/g, ' ')  // Normalize whitespace
        .replace(/[^\w\s\.\,\;\:\!\?\-\(\)]/g, '')  // Remove special chars
        .trim()
}