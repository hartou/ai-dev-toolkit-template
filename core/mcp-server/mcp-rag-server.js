#!/usr/bin/env node

/**
 * MCP RAG Server - Entry point for Model Context Protocol integration
 * Provides AI agents with semantic search capabilities over project documentation
 * 
 * Usage:
 *   node mcp-rag-server.js          # Start MCP server (stdio transport)
 *   node mcp-rag-server.js --test   # Test database connection
 *   node mcp-rag-server.js --help   # Show help
 */

import { fileURLToPath } from 'url'
import path from 'path'

// Setup paths
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Parse command line arguments
const args = process.argv.slice(2)

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
MCP RAG Server - AI Agent Knowledge Interface

Usage:
  node mcp-rag-server.js          Start MCP server
  node mcp-rag-server.js --test   Test database connection
  node mcp-rag-server.js --help   Show this help

MCP Tools Available:
  - rag_search              Semantic search across documentation
  - rag_get_examples        Get code examples for specific topics  
  - rag_suggest_patterns    Get architectural patterns and best practices
  - rag_validate_approach   Validate implementation against best practices
  - rag_get_stats          Get knowledge base statistics

Environment Variables:
  RAG_DB_PATH              Path to RAG database (auto-detected)
  NODE_ENV                 Environment (development/production)

Examples:
  # AI agent queries (via MCP):
  rag_search("custom Azure service shapes")
  rag_get_examples("JointJS ports configuration") 
  rag_suggest_patterns("canvas element positioning")
  rag_validate_approach("custom element namespace", "jointjs")
`)
  process.exit(0)
}

if (args.includes('--test')) {
  // Test database connection
  console.log('🧪 Testing RAG database connection...')
  
  try {
    const { RAGEngine } = await import('./src/rag-engine.js')
    const engine = new RAGEngine()
    
    const stats = await engine.getStats()
    console.log('✅ Database connection successful')
    console.log(`📄 Documents: ${stats.documents}`)
    console.log(`📁 Files: ${stats.files}`)
    console.log(`🏷️  Categories: ${stats.categories.join(', ')}`)
    
    await engine.close()
    process.exit(0)
  } catch (error) {
    console.error('❌ Database connection failed:', error.message)
    console.error('\nTroubleshooting:')
    console.error('1. Ensure RAG system is indexed: ./scripts/app-control.sh rag reindex')
    console.error('2. Check database path exists: ../rag-system/rag-database.db')
    console.error('3. Verify dependencies: npm install')
    process.exit(1)
  }
}

// Start MCP server
console.error('🚀 Starting MCP RAG Server...')
console.error('📊 Initializing knowledge base connection...')

try {
  const { default: MCPRAGServer } = await import('./src/index.js')
  // Server starts automatically in constructor
} catch (error) {
  console.error('❌ Failed to start MCP RAG Server:', error.message)
  
  if (error.message.includes('database')) {
    console.error('\n💡 Quick Fix:')
    console.error('Run: ./scripts/app-control.sh rag reindex')
  }
  
  process.exit(1)
}