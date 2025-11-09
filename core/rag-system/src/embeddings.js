import OpenAI from 'openai'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Simple local embeddings fallback (TF-IDF style)
class LocalEmbeddings {
    constructor() {
        this.vocabulary = new Map()
        this.idf = new Map()
        this.dimension = 384 // Smaller dimension for local use
    }

    // Simple word-based embedding (fallback when no OpenAI)
    createSimpleEmbedding(text) {
        const words = text.toLowerCase()
            .replace(/[^\w\s]/g, ' ')
            .split(/\s+/)
            .filter(w => w.length > 2)

        // Create a fixed-size vector based on word hashes
        const vector = new Array(this.dimension).fill(0)
        
        for (const word of words) {
            const hash = this.simpleHash(word) % this.dimension
            vector[hash] += 1 / words.length
        }
        
        // Normalize
        const norm = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0))
        return norm > 0 ? vector.map(val => val / norm) : vector
    }

    simpleHash(str) {
        let hash = 0
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i)
            hash = ((hash << 5) - hash) + char
            hash = hash & hash // Convert to 32-bit integer
        }
        return Math.abs(hash)
    }
}

// Initialize OpenAI client (optional)
let openai = null
const localEmbeddings = new LocalEmbeddings()

// Try to load OpenAI API key
try {
    const envPath = path.join(__dirname, '../../.env')
    if (fs.existsSync(envPath)) {
        const envContent = fs.readFileSync(envPath, 'utf8')
        const apiKeyMatch = envContent.match(/OPENAI_API_KEY=(.+)/)
        if (apiKeyMatch) {
            const apiKey = apiKeyMatch[1].trim()
            // Only use OpenAI if we have a real API key (not placeholder)
            if (apiKey && apiKey.startsWith('sk-') && !apiKey.includes('your-') && !apiKey.includes('*')) {
                openai = new OpenAI({ apiKey })
                console.log('✅ OpenAI API key loaded')
            } else {
                console.log('📝 Placeholder API key detected, using local embeddings')
            }
        } else {
            console.log('📝 No OpenAI API key found, using local embeddings')
        }
    }
} catch (error) {
    console.log('⚠️  OpenAI not available, using local embeddings')
}

export async function createEmbedding(text) {
    // Limit text length for efficiency
    const maxLength = 1000
    const truncatedText = text.length > maxLength ? 
        text.substring(0, maxLength) + '...' : text

    if (openai) {
        try {
            const response = await openai.embeddings.create({
                model: 'text-embedding-3-small',
                input: truncatedText
            })
            return response.data[0].embedding
        } catch (error) {
            console.log(`⚠️  OpenAI API error, falling back to local: ${error.message}`)
        }
    }
    
    // Fallback to local embeddings
    return localEmbeddings.createSimpleEmbedding(truncatedText)
}

export function getEmbeddingDimension() {
    return openai ? 1536 : localEmbeddings.dimension // OpenAI text-embedding-3-small is 1536d
}