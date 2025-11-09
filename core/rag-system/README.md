# JointJS RAG System

A local Retrieval-Augmented Generation (RAG) system for searching through JointJS tutorials and documentation.

## Features

🔍 **Semantic Search** - Find relevant content using natural language queries  
💻 **Code-Aware** - Special handling for code blocks and examples  
🌐 **Web Interface** - Clean, responsive search interface  
⚡ **Local & Fast** - No external dependencies for basic functionality  
🔧 **CLI Support** - Command-line interface for quick searches  

## Quick Start

```bash
# Setup (run from project root)
chmod +x rag-system/setup.sh
./rag-system/setup.sh

# Search via CLI
cd rag-system
node src/query.js "custom elements"

# Start web server
npm run server
# Visit http://localhost:3001
```

## Architecture

```
rag-system/
├── src/
│   ├── indexer.js      # Document processing & indexing
│   ├── embeddings.js   # Vector embeddings (OpenAI + local fallback)
│   ├── query.js        # Search engine & CLI
│   ├── server.js       # Web API server
│   └── utils.js        # Utilities (chunking, similarity, etc.)
├── db/
│   ├── schema.sql      # Database schema
│   └── rag.db          # SQLite database (created on setup)
├── public/
│   └── index.html      # Web search interface
└── package.json
```

## Usage Examples

### Command Line Interface

```bash
# Basic search
node src/query.js "How to create custom shapes"

# Find code examples
node src/query.js "port connection examples"

# Azure-specific queries
node src/query.js "namespace organization for Azure services"

# Get database stats
node src/query.js
```

### Web Interface

Start the server and visit `http://localhost:3001`:

```bash
npm run server
```

Features:
- Real-time search with relevance scoring
- Syntax-highlighted code blocks
- File source information
- Example query suggestions

### API Endpoints

```bash
# Search (GET)
curl "http://localhost:3001/api/search?q=custom+elements&limit=3"

# Search (POST)
curl -X POST http://localhost:3001/api/search \
  -H "Content-Type: application/json" \
  -d '{"query": "ports and connections", "limit": 5}'

# Statistics
curl http://localhost:3001/api/stats
```

## Configuration

### Embedding Options

**Option 1: Local Embeddings (Default)**
- No setup required
- Uses TF-IDF style word-based vectors
- Good for basic semantic matching

**Option 2: OpenAI Embeddings (Recommended)**
- Add API key to `.env` file:
  ```bash
  OPENAI_API_KEY=sk-your-key-here
  ```
- Uses `text-embedding-3-small` model
- Much better semantic understanding

### Database

The system uses SQLite for storage:
- **Documents**: Chunked text content with metadata
- **Embeddings**: Vector representations for semantic search
- **Auto-indexing**: Processes all `.md` and `.html` files in `JointJsTuto/`

## How It Works

### 1. Document Indexing
```javascript
// Processes JointJsTuto/ directory
// Chunks content into ~800 character segments
// Extracts code blocks separately
// Creates embeddings for semantic search
```

### 2. Semantic Search
```javascript
// User query → embedding vector
// Compare against all document embeddings
// Rank by cosine similarity
// Return top matches with context
```

### 3. Results Enhancement
- Groups results by source file
- Adds surrounding text context
- Highlights code blocks
- Provides relevance scoring

## Example Queries for JointJS

| Query | Finds |
|-------|-------|
| `"custom elements"` | Shape creation tutorials |
| `"ports and connections"` | Link/connection examples |
| `"cell namespace"` | Shape organization patterns |
| `"event handling"` | User interaction code |
| `"serialization save load"` | Persistence examples |
| `"Azure service shapes"` | Custom shape patterns |
| `"rectangle circle shape"` | Basic shape examples |
| `"link tools labels"` | Link customization |

## Development

### Re-index Documents
```bash
node src/indexer.js
```

### Test Search Function
```javascript
import RAGQueryEngine from './src/query.js'
const rag = new RAGQueryEngine()
const results = await rag.search("your query")
```

### Database Queries
```javascript
// Direct database access
import { initializeDatabase } from './src/utils.js'
const db = initializeDatabase()
const stats = db.prepare('SELECT COUNT(*) FROM documents').get()
```

## Performance

- **Indexing**: ~2-3 seconds for full JointJS tutorial collection
- **Search**: ~50-100ms for typical queries
- **Storage**: ~500KB for database with embeddings
- **Memory**: ~10MB runtime footprint

## Integration with Main Project

### In Development Workflow
```bash
# Quick reference while coding
cd rag-system
node src/query.js "how to add custom ports"
```

### API Integration
```javascript
// Add to main project
const response = await fetch('http://localhost:3001/api/search', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: 'Azure service connections' })
})
```

### VS Code Extension
Future: Build VS Code extension for inline JointJS help.

## Troubleshooting

**Database locked error:**
```bash
rm rag-system/db/rag.db
node src/indexer.js
```

**No results found:**
- Try broader search terms
- Check if indexing completed successfully
- Verify `JointJsTuto/` directory exists

**Embedding errors:**
- System falls back to local embeddings automatically
- Check OpenAI API key format in `.env`

## Future Enhancements

- [ ] Vector database integration (Pinecone/Chroma)
- [ ] Conversation memory for follow-up queries
- [ ] Auto-update when tutorial files change
- [ ] Integration with main project AI assistant
- [ ] Multi-language code example search
- [ ] Visual similarity search for diagrams