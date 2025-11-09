import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import RAGQueryEngine from './query.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const port = 3001
const rag = new RAGQueryEngine()

// Middleware
app.use(cors())
app.use(express.json())
app.use(express.static(path.join(__dirname, '../public')))

// API Routes
app.get('/api/stats', (req, res) => {
    try {
        const stats = rag.getStats()
        res.json(stats)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

app.post('/api/search', async (req, res) => {
    try {
        const { query, limit = 5 } = req.body
        
        if (!query) {
            return res.status(400).json({ error: 'Query is required' })
        }
        
        const results = await rag.searchWithContext(query, limit)
        res.json({
            query,
            results,
            count: results.length
        })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

app.get('/api/search', async (req, res) => {
    try {
        const { q: query, limit = 5 } = req.query
        
        if (!query) {
            return res.status(400).json({ error: 'Query parameter "q" is required' })
        }
        
        const results = await rag.searchWithContext(query, parseInt(limit))
        res.json({
            query,
            results,
            count: results.length
        })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Start server
app.listen(port, () => {
    console.log(`🚀 RAG Server running at http://localhost:${port}`)
    console.log(`📊 Stats: http://localhost:${port}/api/stats`)
    console.log(`🔍 Search: http://localhost:${port}/api/search?q=your-query`)
})

export default app