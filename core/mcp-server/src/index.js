import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'
import { RAGEngine } from './rag-engine.js'

/**
 * MCP RAG Server - Provides AI agents with semantic search capabilities
 * over project documentation and code examples
 */
class MCPRAGServer {
  constructor() {
    this.ragEngine = new RAGEngine()
    this.server = new Server(
      {
        name: 'rag-knowledge-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    )

    this.setupToolHandlers()
    this.setupTransport()
  }

  setupToolHandlers() {
    // Register available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'rag_search',
            description: 'Search project documentation and code examples semantically using natural language queries',
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'Natural language search query (e.g., "custom Azure service shapes", "JointJS ports configuration")'
                },
                categories: {
                  type: 'array',
                  items: {
                    type: 'string',
                    enum: ['jointjs', 'azure', 'bicep', 'all']
                  },
                  description: 'Limit search to specific documentation categories',
                  default: ['all']
                },
                includeCode: {
                  type: 'boolean',
                  description: 'Include code blocks and examples in results',
                  default: true
                },
                limit: {
                  type: 'integer',
                  description: 'Maximum number of results to return',
                  default: 5,
                  minimum: 1,
                  maximum: 20
                },
                threshold: {
                  type: 'number',
                  description: 'Minimum relevance score (0-1)',
                  default: 0.1,
                  minimum: 0,
                  maximum: 1
                }
              },
              required: ['query']
            }
          },
          {
            name: 'rag_get_examples',
            description: 'Get specific code examples and implementation patterns for development tasks',
            inputSchema: {
              type: 'object',
              properties: {
                topic: {
                  type: 'string',
                  description: 'Implementation topic or pattern (e.g., "custom JointJS elements", "Azure service connections")'
                },
                language: {
                  type: 'string',
                  enum: ['javascript', 'typescript', 'bicep', 'json', 'html', 'all'],
                  description: 'Filter by programming/markup language',
                  default: 'all'
                },
                complexity: {
                  type: 'string',
                  enum: ['basic', 'intermediate', 'advanced', 'all'],
                  description: 'Filter by example complexity',
                  default: 'all'
                }
              },
              required: ['topic']
            }
          },
          {
            name: 'rag_suggest_patterns',
            description: 'Get architectural patterns and best practices for specific development contexts',
            inputSchema: {
              type: 'object',
              properties: {
                context: {
                  type: 'string',
                  description: 'Development context or problem description'
                },
                domain: {
                  type: 'string',
                  enum: ['jointjs', 'azure-services', 'bicep', 'canvas-engine', 'ui-components', 'all'],
                  description: 'Technical domain for pattern suggestions',
                  default: 'all'
                },
                serviceType: {
                  type: 'string',
                  description: 'Azure service type if applicable (e.g., "Microsoft.Web/sites")',
                  default: null
                }
              },
              required: ['context']
            }
          },
          {
            name: 'rag_validate_approach',
            description: 'Validate if a proposed implementation approach follows documented best practices',
            inputSchema: {
              type: 'object',
              properties: {
                approach: {
                  type: 'string',
                  description: 'Proposed implementation approach or code pattern'
                },
                domain: {
                  type: 'string',
                  enum: ['jointjs', 'azure-services', 'bicep', 'canvas-engine', 'ui-components'],
                  description: 'Technical domain for validation'
                },
                context: {
                  type: 'string',
                  description: 'Additional context about the use case',
                  default: ''
                }
              },
              required: ['approach', 'domain']
            }
          },
          {
            name: 'rag_get_stats',
            description: 'Get statistics about the RAG knowledge base',
            inputSchema: {
              type: 'object',
              properties: {},
              additionalProperties: false
            }
          }
        ]
      }
    })

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params

      try {
        switch (name) {
          case 'rag_search':
            return await this.handleSearch(args)
          case 'rag_get_examples':
            return await this.handleGetExamples(args)
          case 'rag_suggest_patterns':
            return await this.handleSuggestPatterns(args)
          case 'rag_validate_approach':
            return await this.handleValidateApproach(args)
          case 'rag_get_stats':
            return await this.handleGetStats()
          default:
            throw new Error(`Unknown tool: ${name}`)
        }
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${error.message}`
            }
          ],
          isError: true
        }
      }
    })
  }

  async handleSearch(args) {
    const { query, categories = ['all'], includeCode = true, limit = 5, threshold = 0.1 } = args
    
    const results = await this.ragEngine.search(query, {
      categories: categories.includes('all') ? null : categories,
      includeCode,
      limit,
      threshold
    })

    return {
      content: [
        {
          type: 'text',
          text: this.formatSearchResults(results, query)
        }
      ]
    }
  }

  async handleGetExamples(args) {
    const { topic, language = 'all', complexity = 'all' } = args
    
    const results = await this.ragEngine.searchExamples(topic, {
      language: language === 'all' ? null : language,
      complexity: complexity === 'all' ? null : complexity
    })

    return {
      content: [
        {
          type: 'text',
          text: this.formatExampleResults(results, topic)
        }
      ]
    }
  }

  async handleSuggestPatterns(args) {
    const { context, domain = 'all', serviceType } = args
    
    const patterns = await this.ragEngine.suggestPatterns(context, {
      domain: domain === 'all' ? null : domain,
      serviceType
    })

    return {
      content: [
        {
          type: 'text',
          text: this.formatPatternResults(patterns, context)
        }
      ]
    }
  }

  async handleValidateApproach(args) {
    const { approach, domain, context = '' } = args
    
    const validation = await this.ragEngine.validateApproach(approach, domain, context)

    return {
      content: [
        {
          type: 'text',
          text: this.formatValidationResults(validation, approach, domain)
        }
      ]
    }
  }

  async handleGetStats() {
    const stats = await this.ragEngine.getStats()

    return {
      content: [
        {
          type: 'text',
          text: this.formatStatsResults(stats)
        }
      ]
    }
  }

  formatSearchResults(results, query) {
    if (results.length === 0) {
      return `No relevant documentation found for: "${query}"\n\nTry:\n- Broader search terms\n- Different keywords\n- Check if documentation is indexed`
    }

    let output = `🔍 Search Results for: "${query}"\n`
    output += `Found ${results.length} relevant ${results.length === 1 ? 'result' : 'results'}\n\n`

    results.forEach((result, index) => {
      const fileName = result.filePath.split('/').pop()
      const relevance = Math.round(result.score * 100)
      
      output += `${index + 1}. 📄 **${result.title}**\n`
      output += `   📁 File: ${fileName}\n`
      output += `   🎯 Relevance: ${relevance}%\n`
      
      if (result.isCode && result.language) {
        output += `   💻 Code (${result.language}):\n`
        output += `   \`\`\`${result.language}\n`
        output += `   ${result.content.substring(0, 500)}${result.content.length > 500 ? '...' : ''}\n`
        output += `   \`\`\`\n`
      } else {
        output += `   📝 Content:\n`
        output += `   ${result.content.substring(0, 400)}${result.content.length > 400 ? '...' : ''}\n`
      }
      
      if (result.metadata) {
        const meta = result.metadata
        if (meta.tags) {
          output += `   🏷️  Tags: ${meta.tags.join(', ')}\n`
        }
        if (meta.category) {
          output += `   📂 Category: ${meta.category}\n`
        }
      }
      
      output += '\n'
    })

    return output
  }

  formatExampleResults(results, topic) {
    if (results.length === 0) {
      return `No code examples found for: "${topic}"\n\nSuggested searches:\n- Try broader terms\n- Search for related concepts\n- Check available documentation categories`
    }

    let output = `💻 Code Examples for: "${topic}"\n`
    output += `Found ${results.length} ${results.length === 1 ? 'example' : 'examples'}\n\n`

    results.forEach((result, index) => {
      output += `${index + 1}. **${result.title}**\n`
      output += `   Language: ${result.language || 'Unknown'}\n`
      output += `   Source: ${result.filePath.split('/').pop()}\n`
      
      if (result.description) {
        output += `   Description: ${result.description}\n`
      }
      
      output += `   \`\`\`${result.language || 'javascript'}\n`
      output += `   ${result.content}\n`
      output += `   \`\`\`\n\n`
    })

    return output
  }

  formatPatternResults(patterns, context) {
    if (patterns.length === 0) {
      return `No architectural patterns found for: "${context}"\n\nTry:\n- More specific context\n- Different technical domain\n- Related implementation topics`
    }

    let output = `🏗️  Architectural Patterns for: "${context}"\n`
    output += `Found ${patterns.length} relevant ${patterns.length === 1 ? 'pattern' : 'patterns'}\n\n`

    patterns.forEach((pattern, index) => {
      output += `${index + 1}. **${pattern.title}**\n`
      output += `   Domain: ${pattern.domain}\n`
      output += `   Complexity: ${pattern.complexity || 'Not specified'}\n`
      output += `   \n   ${pattern.description}\n`
      
      if (pattern.example) {
        output += `   \n   Example:\n   \`\`\`${pattern.language || 'javascript'}\n`
        output += `   ${pattern.example}\n`
        output += `   \`\`\`\n`
      }
      
      if (pattern.benefits) {
        output += `   \n   Benefits:\n`
        pattern.benefits.forEach(benefit => {
          output += `   ✅ ${benefit}\n`
        })
      }
      
      output += '\n'
    })

    return output
  }

  formatValidationResults(validation, approach, domain) {
    const { isValid, confidence, issues, suggestions, references } = validation

    let output = `✅ Approach Validation for ${domain}\n\n`
    output += `**Approach**: ${approach}\n\n`
    output += `**Status**: ${isValid ? '✅ Valid' : '⚠️  Needs Improvement'}\n`
    output += `**Confidence**: ${Math.round(confidence * 100)}%\n\n`

    if (issues && issues.length > 0) {
      output += `**Issues Found**:\n`
      issues.forEach((issue, index) => {
        output += `${index + 1}. ⚠️  ${issue}\n`
      })
      output += '\n'
    }

    if (suggestions && suggestions.length > 0) {
      output += `**Suggestions**:\n`
      suggestions.forEach((suggestion, index) => {
        output += `${index + 1}. 💡 ${suggestion}\n`
      })
      output += '\n'
    }

    if (references && references.length > 0) {
      output += `**References**:\n`
      references.forEach((ref, index) => {
        output += `${index + 1}. 📖 ${ref.title} (${ref.source})\n`
      })
    }

    return output
  }

  formatStatsResults(stats) {
    let output = `📊 RAG Knowledge Base Statistics\n\n`
    output += `📄 Documents: ${stats.documents}\n`
    output += `🔗 Embeddings: ${stats.embeddings}\n`
    output += `📁 Files: ${stats.files}\n`
    output += `🗂️  Categories: ${stats.categories.join(', ')}\n`
    output += `💻 Code Examples: ${stats.codeExamples}\n`
    output += `📝 Text Documents: ${stats.textDocuments}\n`
    
    if (stats.lastIndexed) {
      output += `🕐 Last Indexed: ${stats.lastIndexed}\n`
    }
    
    output += `\n**File Breakdown**:\n`
    Object.entries(stats.fileTypes).forEach(([type, count]) => {
      output += `  ${type}: ${count}\n`
    })

    return output
  }

  setupTransport() {
    const transport = new StdioServerTransport()
    this.server.connect(transport)
    
    console.error('🚀 MCP RAG Server started successfully')
    console.error('📊 Ready to handle AI agent queries')
  }
}

// Start the server
const server = new MCPRAGServer()

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.error('📴 Shutting down MCP RAG Server...')
  await server.ragEngine.close()
  process.exit(0)
})

process.on('SIGTERM', async () => {
  console.error('📴 Shutting down MCP RAG Server...')
  await server.ragEngine.close()
  process.exit(0)
})