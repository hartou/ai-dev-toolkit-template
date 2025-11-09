import Database from 'better-sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'

/**
 * Helper functions for RAG File Manager
 * Provides integration with existing RAG system
 */

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DB_PATH = path.join(__dirname, '..', 'db', 'rag.db')

export async function getRAGStats() {
  let db
  try {
    db = new Database(DB_PATH)
    
    const stats = db.prepare(`
      SELECT 
        COUNT(*) as documents,
        COUNT(DISTINCT file_path) as files
      FROM documents
    `).get()

    const fileTypes = db.prepare(`
      SELECT 
        CASE 
          WHEN file_path LIKE '%.html' THEN 'html'
          WHEN file_path LIKE '%.md' THEN 'md'
          WHEN file_path LIKE '%.js' THEN 'js'
          WHEN file_path LIKE '%.ts' THEN 'ts'
          WHEN file_path LIKE '%.json' THEN 'json'
          WHEN file_path LIKE '%.pdf' THEN 'pdf'
          ELSE 'other'
        END as type,
        COUNT(DISTINCT file_path) as count
      FROM documents 
      GROUP BY type
    `).all().reduce((acc, row) => {
      acc[row.type] = row.count
      return acc
    }, {})

    // Get categories (infer from file paths if not in schema)
    const categories = ['jointjs', 'azure', 'bicep', 'general']

    return {
      documents: stats.documents,
      files: stats.files,
      categories,
      fileTypes,
      lastIndexed: new Date().toISOString()
    }
  } catch (error) {
    console.error('Failed to get RAG stats:', error)
    return {
      documents: 0,
      files: 0,
      categories: [],
      fileTypes: {},
      lastIndexed: null
    }
  } finally {
    if (db) db.close()
  }
}

export async function reindexDocuments() {
  try {
    console.log('🔄 Starting RAG re-indexing...')
    
    // Import and run the indexer
    const { default: indexer } = await import('./indexer.js')
    await indexer()
    
    console.log('✅ RAG re-indexing completed')
    return { success: true, timestamp: new Date().toISOString() }
  } catch (error) {
    console.error('❌ RAG re-indexing failed:', error)
    throw error
  }
}

export async function validateDocumentFile(filePath) {
  try {
    const allowedExtensions = ['.md', '.html', '.js', '.ts', '.json', '.pdf', '.txt', '.yml', '.yaml']
    const ext = path.extname(filePath).toLowerCase()
    
    if (!allowedExtensions.includes(ext)) {
      return { valid: false, reason: `File type ${ext} not supported` }
    }

    // Check file size (max 10MB)
    const fs = await import('fs/promises')
    const stats = await fs.stat(filePath)
    
    if (stats.size > 10 * 1024 * 1024) {
      return { valid: false, reason: 'File too large (max 10MB)' }
    }

    return { valid: true }
  } catch (error) {
    return { valid: false, reason: error.message }
  }
}

export function getCategoryFromPath(filePath) {
  const path = filePath.toLowerCase()
  
  if (path.includes('jointjs') || path.includes('joint')) return 'jointjs'
  if (path.includes('azure')) return 'azure'
  if (path.includes('bicep')) return 'bicep'
  
  return 'general'
}

export function getFileIcon(fileName) {
  const ext = path.extname(fileName).toLowerCase()
  
  const iconMap = {
    '.md': '📝',
    '.html': '🌐',
    '.js': '📜',
    '.ts': '📘',
    '.json': '📋',
    '.pdf': '📄',
    '.txt': '📄',
    '.yml': '⚙️',
    '.yaml': '⚙️'
  }
  
  return iconMap[ext] || '📄'
}