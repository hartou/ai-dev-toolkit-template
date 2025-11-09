#!/usr/bin/env node

/**
 * RAG File Manager Server
 * Simple web UI for managing RAG documentation files
 */

import RAGFileManager from './src/file-manager.js'

console.log('🚀 Starting RAG File Manager...')
console.log('📁 Upload, organize, and manage your RAG documentation')
console.log('')

const fileManager = new RAGFileManager()
fileManager.start()