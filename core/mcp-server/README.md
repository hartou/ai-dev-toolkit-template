# MCP RAG Server

Model Context Protocol integration for the Azure Architecture Designer RAG system.

This server provides AI agents with semantic search capabilities over project documentation and code examples through the MCP protocol.

## Overview

The MCP RAG Server replaces the previous REST API approach with a purpose-built MCP interface that enables:

- **Direct AI Agent Integration** - Native MCP protocol support
- **Structured Tool Interface** - Well-defined schemas for all operations  
- **Enhanced Search Capabilities** - Multiple search modes and validation
- **Better Error Handling** - Robust error responses and fallbacks
- **Performance Optimization** - Direct database access without HTTP overhead

## Installation

```bash
# Install dependencies
cd mcp-rag-server
npm install

# Test database connection
node mcp-rag-server.js --test

# Start MCP server (for AI agent connections)
node mcp-rag-server.js
```

## MCP Tools

### 1. `rag_search`

Semantic search across project documentation

```json
{
  "query": "custom Azure service shapes",
  "categories": ["jointjs", "azure"],
  "includeCode": true,
  "limit": 5,
  "threshold": 0.1
}
```

**Returns**: Ranked search results with relevance scores, content snippets, and metadata.

### 2. `rag_get_examples`

Get code examples for specific implementation topics

```json
{
  "topic": "JointJS ports configuration",
  "language": "javascript",
  "complexity": "intermediate"
}
```

**Returns**: Code examples with syntax highlighting, descriptions, and source references.

### 3. `rag_suggest_patterns`

Get architectural patterns and best practices

```json
{
  "context": "canvas element positioning",
  "domain": "jointjs",
  "serviceType": "Microsoft.Web/sites"
}
```

**Returns**: Architectural patterns with examples, benefits, and implementation guidance.

### 4. `rag_validate_approach`

Validate implementation approaches against best practices

```json
{
  "approach": "custom element namespace organization",
  "domain": "jointjs",
  "context": "Azure service components"
}
```

**Returns**: Validation results with confidence score, issues found, and improvement suggestions.

### 5. `rag_get_stats`

Get knowledge base statistics

```json
{}
```

**Returns**: Database statistics, file counts, categories, and last indexed timestamp.

## Architecture

```text
┌─────────────────────────────────────┐
│  AI Agent (GitHub Copilot)         │
│  - Uses MCP protocol                │
│  - Structured tool calls            │
│  - Error handling                   │
└──────────────┬──────────────────────┘
               │ MCP Protocol
┌──────────────▼──────────────────────┐
│  MCP RAG Server                     │
│  - Tool registration & validation   │
│  - Request routing & processing     │
│  - Response formatting              │
└──────────────┬──────────────────────┘
               │ Direct DB Access  
┌──────────────▼──────────────────────┐
│  RAG Engine                         │
│  - Semantic search algorithms       │
│  - Vector embeddings & similarity   │
│  - Text search fallback             │
│  - Result ranking & filtering       │
└──────────────┬──────────────────────┘
               │ SQLite Queries
┌──────────────▼──────────────────────┐
│  RAG Database                       │
│  - Documents & embeddings           │
│  - Metadata & categories            │
│  - Code examples & patterns         │
└─────────────────────────────────────┘
```

## Usage Examples

### For AI Agents (via MCP)

```javascript
// Search for implementation guidance
const results = await mcpTool("rag_search", {
  query: "custom Azure service shapes in JointJS",
  categories: ["jointjs", "azure"],
  limit: 3
})

// Get code examples
const examples = await mcpTool("rag_get_examples", {
  topic: "Azure service connections",
  language: "javascript"
})

// Validate approach
const validation = await mcpTool("rag_validate_approach", {
  approach: "using joint.dia.Element.extend for custom shapes",
  domain: "jointjs"
})
```

### Command Line Testing

```bash
# Test database connection
node mcp-rag-server.js --test

# Check help
node mcp-rag-server.js --help

# Start server (blocks for MCP connections)
node mcp-rag-server.js
```

## Configuration

### Environment Variables

```bash
# Database path (auto-detected from ../rag-system/)
RAG_DB_PATH=/path/to/rag-database.db

# Environment mode
NODE_ENV=development
```

### Database Requirements

The MCP server expects the existing RAG database structure:

```sql
-- Documents table
CREATE TABLE documents (
  id INTEGER PRIMARY KEY,
  title TEXT,
  content TEXT,
  file_path TEXT,
  metadata TEXT,
  is_code INTEGER,
  language TEXT,
  category TEXT,
  chunk_index INTEGER
);

-- Embeddings table  
CREATE TABLE embeddings (
  id INTEGER PRIMARY KEY,
  document_id INTEGER,
  embedding_text TEXT,
  FOREIGN KEY (document_id) REFERENCES documents (id)
);
```

## Performance

- **Search Speed**: ~50-100ms per query
- **Memory Usage**: ~10-15MB runtime
- **Database Size**: ~500KB for full documentation
- **Connection Overhead**: Minimal (no HTTP layer)

## Error Handling

The MCP server provides structured error responses:

```json
{
  "content": [
    {
      "type": "text", 
      "text": "Error: Database connection failed"
    }
  ],
  "isError": true
}
```

Common error scenarios:

1. **Database not found** - Run `./scripts/app-control.sh rag reindex`
2. **No results** - Try broader search terms or check categories
3. **Permission errors** - Verify file paths and database permissions

## Integration with App Control

```bash
# Start MCP RAG server via app control
./scripts/app-control.sh mcp start

# Check MCP server status  
./scripts/app-control.sh mcp status

# Stop MCP RAG server
./scripts/app-control.sh mcp stop

# Test MCP functionality
./scripts/app-control.sh mcp test
```

## Troubleshooting

### Common Issues

**"Cannot connect to database":**
```bash
# Re-index the documentation
./scripts/app-control.sh rag reindex

# Verify database exists
ls -la ../rag-system/rag-database.db

# Test connection
node mcp-rag-server.js --test
```

**"No search results":**

- Try broader search terms
- Check if content is indexed (`rag_get_stats`)
- Verify categories exist in database

**"MCP connection fails":**

- Ensure server is started: `node mcp-rag-server.js`
- Check AI agent MCP configuration
- Verify stdio transport is working

### Debug Mode

```bash
# Enable debug logging
DEBUG=mcp* node mcp-rag-server.js

# Verbose database queries
SQLITE_DEBUG=1 node mcp-rag-server.js --test
```

## Migration from REST API

The MCP server replaces the previous REST API with these improvements:

| Feature | REST API | MCP Server |
|---------|----------|------------|
| Protocol | HTTP | MCP (stdio) |
| Validation | Manual | Zod schemas |
| Error Handling | HTTP codes | Structured responses |
| Tool Discovery | Manual docs | Built-in schemas |
| Performance | Network overhead | Direct connection |
| AI Integration | Generic HTTP | Purpose-built |

### Migration Steps

1. **Install MCP server**: `npm install` in `mcp-rag-server/`
2. **Test connection**: `node mcp-rag-server.js --test`  
3. **Update AI agent**: Configure MCP instead of REST endpoints
4. **Remove REST API**: Delete old server endpoints (optional)
5. **Update app control**: Use `mcp` commands instead of `rag`

## Contributing

When adding new MCP tools:

1. **Define schema** in `src/index.js` tool registration
2. **Implement handler** with proper validation
3. **Add to RAG engine** if new database operations needed
4. **Update documentation** with examples and use cases
5. **Test thoroughly** with `--test` flag

### Tool Schema Example

```javascript
{
  name: 'rag_custom_tool',
  description: 'Description of what the tool does',
  inputSchema: {
    type: 'object',
    properties: {
      param: {
        type: 'string',
        description: 'Parameter description'
      }
    },
    required: ['param']
  }
}
```

## Future Enhancements

- **Real-time indexing** - Watch file changes and auto-update
- **Advanced embeddings** - Better vector search with OpenAI/local models
- **Caching layer** - Redis cache for frequent queries
- **Multi-database** - Support multiple project knowledge bases
- **Streaming responses** - Large result streaming for better UX

---

**Note**: This MCP server is specifically designed for AI agent integration with the Azure Architecture Designer project. It provides enhanced semantic search capabilities optimized for development assistance and code generation tasks.
