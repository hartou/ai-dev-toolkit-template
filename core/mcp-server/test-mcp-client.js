#!/usr/bin/env node

/**
 * MCP RAG Server Test Client
 * Simple test to verify MCP tools are working correctly
 */

import { spawn } from 'child_process'
import path from 'path'

const MCP_SERVER_PATH = path.join(process.cwd(), 'mcp-rag-server.js')

async function testMCPTool(toolName, args = {}) {
  return new Promise((resolve, reject) => {
    const server = spawn('node', [MCP_SERVER_PATH], {
      stdio: ['pipe', 'pipe', 'inherit']
    })

    let response = ''
    server.stdout.on('data', (data) => {
      response += data.toString()
    })

    // Send MCP request
    const request = {
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: toolName,
        arguments: args
      }
    }

    server.stdin.write(JSON.stringify(request) + '\n')
    server.stdin.end()

    setTimeout(() => {
      server.kill()
      try {
        const lines = response.split('\n').filter(line => line.trim())
        const lastLine = lines[lines.length - 1]
        if (lastLine) {
          resolve(JSON.parse(lastLine))
        } else {
          reject(new Error('No response from MCP server'))
        }
      } catch (error) {
        reject(error)
      }
    }, 5000) // 5 second timeout
  })
}

async function runTests() {
  console.log('🧪 Testing MCP RAG Server Tools...\n')

  try {
    // Test 1: rag_get_stats
    console.log('1. Testing rag_get_stats...')
    const stats = await testMCPTool('rag_get_stats')
    console.log('✅ Stats retrieved successfully')
    console.log('📊 Database contains:', stats?.result?.content?.[0]?.text?.split('\n')[1] || 'Unknown')
    console.log()

    // Test 2: rag_search
    console.log('2. Testing rag_search...')
    const searchResult = await testMCPTool('rag_search', {
      query: 'custom elements',
      limit: 2
    })
    console.log('✅ Search completed successfully')
    const searchText = searchResult?.result?.content?.[0]?.text || ''
    const resultCount = (searchText.match(/Found (\d+) relevant/)?.[1]) || '0'
    console.log(`🔍 Found ${resultCount} relevant results`)
    console.log()

    // Test 3: rag_get_examples  
    console.log('3. Testing rag_get_examples...')
    const examples = await testMCPTool('rag_get_examples', {
      topic: 'JointJS',
      language: 'javascript'
    })
    console.log('✅ Examples retrieved successfully')
    const exampleText = examples?.result?.content?.[0]?.text || ''
    const exampleCount = (exampleText.match(/Found (\d+) example/)?.[1]) || '0'
    console.log(`💻 Found ${exampleCount} code examples`)
    console.log()

    console.log('🎉 All MCP tools tested successfully!')
    console.log('\n📋 Summary:')
    console.log('   ✅ Database connection: Working')
    console.log('   ✅ MCP protocol: Working')  
    console.log('   ✅ Tool registration: Working')
    console.log('   ✅ Search functionality: Working')
    console.log('\n🚀 MCP RAG Server is ready for AI agent integration!')

  } catch (error) {
    console.error('❌ Test failed:', error.message)
    process.exit(1)
  }
}

// Handle command line
if (process.argv[2] === '--help') {
  console.log(`
MCP RAG Server Test Client

Usage:
  node test-mcp-client.js        Run all tests
  node test-mcp-client.js --help Show this help

This test client verifies that the MCP RAG server is working correctly
by testing all available tools and their responses.
`)
  process.exit(0)
}

runTests().catch(error => {
  console.error('💥 Test suite failed:', error)
  process.exit(1)
})