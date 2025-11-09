# 🏗️ AI Development Toolkit Template Architecture

## System Overview

The AI Development Toolkit is designed as a **modular, microservices-based system** that can be deployed to any development project to provide AI-enhanced capabilities.

## Core Principles

### 🎯 **Project Agnostic**
- Works with any programming language or framework
- Automatically detects and adapts to project structure
- Minimal configuration required

### 🔧 **Modular Design**  
- Each component runs independently
- Services can be enabled/disabled individually
- Easy to extend with new capabilities

### 🚀 **Zero External Dependencies**
- Runs completely offline
- No cloud services required
- Local embeddings and databases

### 🔄 **Template-Based Deployment**
- Single template repository
- Deploy to unlimited projects
- Consistent experience across projects

## Architecture Diagram

```mermaid
graph TB
    subgraph "User Interfaces"
        UI1[RAG Search Web UI :3001]
        UI2[File Manager :3003] 
        UI3[Control Panel :3004]
    end
    
    subgraph "API Layer"
        API1[RAG API]
        API2[MCP Server :3002]
        API3[File Upload API]
        API4[Control API]
    end
    
    subgraph "Core Services"
        RAG[RAG System<br/>Semantic Search]
        MCP[MCP Server<br/>AI Integration]
        FM[File Manager<br/>Doc Upload]
        CP[Control Panel<br/>Service Mgmt]
    end
    
    subgraph "Data Layer"
        DB[(SQLite Database<br/>Embeddings)]
        DOCS[(/docs-reference/<br/>Documentation)]
        LOGS[(/logs/<br/>Service Logs)]
    end
    
    subgraph "External Integration"
        AI[AI Assistants<br/>VS Code Copilot]
        DEV[Development Tools<br/>IDEs, CLI]
        CI[CI/CD Pipelines<br/>GitHub Actions]
    end
    
    UI1 --> API1
    UI2 --> API3
    UI3 --> API4
    AI --> API2
    DEV --> API1
    CI --> API1
    
    API1 --> RAG
    API2 --> MCP
    API3 --> FM
    API4 --> CP
    
    RAG --> DB
    RAG --> DOCS
    MCP --> DB
    FM --> DOCS
    CP --> LOGS
    
    style RAG fill:#e1f5fe
    style MCP fill:#f3e5f5  
    style FM fill:#e8f5e8
    style CP fill:#fff3e0
```

## Component Details

### 🧠 **RAG System** (Port 3001)

**Purpose**: Local semantic search across project documentation

**Technology Stack**:
- **Backend**: Node.js + Express
- **Database**: SQLite with vector embeddings
- **Search**: TF-IDF + cosine similarity  
- **Frontend**: Vanilla JavaScript + Tailwind CSS

**Key Features**:
- Document chunking and indexing
- Semantic search with relevance scoring
- Real-time reindexing
- Web UI for human queries
- REST API for programmatic access

**Data Flow**:
```
Documentation Files → Chunker → Embeddings → SQLite → Search API
```

### 🤖 **MCP Server** (Port 3002)

**Purpose**: AI agent integration via Model Context Protocol

**Technology Stack**:
- **Protocol**: Model Context Protocol (MCP)
- **Transport**: stdio, HTTP
- **Backend**: Node.js
- **Integration**: AI assistants (VS Code Copilot, etc.)

**MCP Tools Provided**:
1. `rag_search` - Semantic search queries
2. `rag_get_examples` - Code example retrieval
3. `rag_suggest_patterns` - Best practices
4. `rag_validate_approach` - Implementation validation
5. `rag_get_stats` - Knowledge base statistics

**Usage**:
```javascript
// AI Assistant integration
import { MCPClient } from '@modelcontextprotocol/sdk'

const mcp = new MCPClient('stdio', {
  command: 'node',
  args: ['./ai-dev-toolkit/mcp-server/index.js']
})

const result = await mcp.request({
  method: 'tools/call',
  params: {
    name: 'rag_search',
    arguments: { query: 'authentication patterns' }
  }
})
```

### 📁 **File Manager** (Port 3003)

**Purpose**: Documentation upload and organization interface

**Technology Stack**:
- **Backend**: Node.js + Express + Multer
- **Frontend**: HTML5 + Drag-and-Drop API
- **Storage**: Local filesystem

**Features**:
- Drag-and-drop file uploads
- Category-based organization
- Automatic file type detection
- Real-time RAG reindexing
- Batch upload support

**Supported Formats**:
- Markdown (`.md`, `.mdx`)
- Text files (`.txt`, `.rst`) 
- PDFs (`.pdf`)
- Word documents (`.docx`)
- Code files (`.js`, `.py`, `.java`, etc.)

### 🎛️ **Control Panel** (Port 3004)

**Purpose**: Visual service management dashboard

**Technology Stack**:
- **Backend**: Node.js + Express
- **Frontend**: HTML5 + WebSocket (planned)
- **Management**: Shell script integration

**Features**:
- Service start/stop/restart
- Real-time status monitoring  
- Log aggregation and viewing
- Health check endpoints
- Bulk operations

**Service Management**:
- Individual service control
- Dependency-aware startup
- Graceful shutdown handling
- Error recovery and restart

## Deployment Strategies

### 1. **Direct Deployment**

Copy all components directly into target project:

```bash
./scripts/deploy.sh /path/to/project
```

**Pros**: Simple, no additional dependencies
**Cons**: Components mixed with project code
**Best for**: Small projects, rapid prototyping

### 2. **NPM Package Installation**

Install as global CLI tool:

```bash
npm install -g ai-dev-toolkit
ai-dev-toolkit init
```

**Pros**: Clean separation, easy updates
**Cons**: Requires NPM/Node.js
**Best for**: Node.js projects, teams

### 3. **Docker Container Deployment**

Run as containerized services:

```bash
docker-compose up -d
```

**Pros**: Isolated, production-ready
**Cons**: Requires Docker
**Best for**: Production, multi-environment

### 4. **GitHub Template**

Use as repository template:

```bash
gh repo create my-project --template ai-dev-toolkit-template
```

**Pros**: Version controlled, collaborative
**Cons**: Repository-specific
**Best for**: New projects, open source

## Configuration System

### Environment-Based Configuration

Each deployment method uses `.env` files for customization:

```bash
# Service Configuration
RAG_PORT=3001
MCP_PORT=3002
FILE_MANAGER_PORT=3003
CONTROL_PANEL_PORT=3004

# Feature Flags
ENABLE_WEB_UI=true
ENABLE_MCP_SERVER=true
ENABLE_AUTO_REINDEX=true
DEBUG_MODE=false

# Paths
PROJECT_ROOT=/path/to/project
DOCS_PATH=./ai-dev-toolkit/rag-system/docs-reference
DB_PATH=./ai-dev-toolkit/rag-system/database
```

### Project Type Detection

Automatic detection and adaptation:

```javascript
// Project type detection logic
const detectProjectType = (projectPath) => {
  if (fs.existsSync(path.join(projectPath, 'package.json'))) return 'nodejs'
  if (fs.existsSync(path.join(projectPath, 'requirements.txt'))) return 'python'
  if (fs.existsSync(path.join(projectPath, 'Cargo.toml'))) return 'rust'
  if (fs.existsSync(path.join(projectPath, 'go.mod'))) return 'go'
  return 'generic'
}

// Adapt configuration based on project type
const adaptConfiguration = (projectType) => {
  const configs = {
    nodejs: { indexFiles: ['*.js', '*.ts', '*.md'], port: 3001 },
    python: { indexFiles: ['*.py', '*.md', '*.rst'], port: 3001 },
    rust: { indexFiles: ['*.rs', '*.md'], port: 3001 },
    go: { indexFiles: ['*.go', '*.md'], port: 3001 }
  }
  return configs[projectType] || configs.generic
}
```

## Integration Points

### 1. **IDE Integration**

**VS Code**: Automatic workspace configuration

```json
{
  "ai-dev-toolkit": {
    "enabled": true,
    "ragEndpoint": "http://localhost:3001",
    "mcpServer": "stdio:./ai-dev-toolkit/mcp-server/index.js"
  },
  "tasks": [
    {
      "label": "Start AI Toolkit",
      "command": "./ai-control.sh start"
    }
  ]
}
```

### 2. **CI/CD Integration**

**GitHub Actions**: Automated testing with AI assistance

```yaml
- name: Setup AI Dev Toolkit
  run: |
    curl -sSL https://get.ai-dev-toolkit.com | bash
    ai-dev-toolkit start --headless
    
- name: AI-Enhanced Testing
  run: |
    ai-dev-toolkit query "test patterns for ${{ matrix.framework }}"
    npm test
```

### 3. **Command Line Integration**

**Shell Aliases**: Quick access commands

```bash
# Add to .bashrc or .zshrc
alias ais='ai-dev-toolkit search'
alias aiq='curl -s -X POST http://localhost:3001/api/search -d'
alias aic='./ai-control.sh'
```

## Performance Characteristics

### Resource Usage

| Component | Memory | CPU | Disk | Network |
|-----------|--------|-----|------|---------|
| RAG System | 50-100MB | Low | 10-50MB | HTTP only |
| MCP Server | 20-50MB | Low | 1-5MB | stdio/HTTP |
| File Manager | 30-60MB | Low | Variable | HTTP only |
| Control Panel | 40-80MB | Low | 5-10MB | HTTP only |
| **Total** | **140-290MB** | **Low** | **16-65MB** | **Local only** |

### Performance Metrics

- **Setup Time**: < 2 minutes
- **Cold Start**: < 5 seconds  
- **Search Speed**: 50-100ms per query
- **Index Speed**: 1000 docs/minute
- **Memory Footprint**: < 300MB total

### Scalability

**Document Capacity**:
- Small projects: 100-1,000 documents
- Medium projects: 1,000-10,000 documents  
- Large projects: 10,000+ documents

**Performance Optimization**:
```javascript
// Configurable chunk size for large projects
const chunkSize = process.env.CHUNK_SIZE || 1000
const maxChunks = process.env.MAX_CHUNKS || 10000

// Database optimization
const dbConfig = {
  cache_size: -64000,  // 64MB cache
  journal_mode: 'WAL',
  synchronous: 'NORMAL'
}
```

## Security Model

### Network Security
- **Localhost binding**: Services only accept local connections
- **No external dependencies**: No data leaves local machine
- **Port isolation**: Each service uses dedicated port

### Data Security
- **Local storage**: All data stored locally
- **No authentication by default**: Suitable for single-user development
- **Optional authentication**: Can be added via nginx proxy

### File System Security
```bash
# Secure file permissions
chmod 755 ai-dev-toolkit/
chmod 644 ai-dev-toolkit/**/*.js
chmod 600 ai-dev-toolkit/.env
chmod 700 ai-dev-toolkit/scripts/*.sh
```

## Extension Points

### 1. **Custom Components**

Add new services to the toolkit:

```bash
# Create new component
mkdir core/my-component
cd core/my-component

# Implement component
cat > index.js << 'EOF'
import express from 'express'
const app = express()

app.get('/health', (req, res) => res.json({ status: 'healthy' }))
app.listen(3005, () => console.log('My Component running on port 3005'))
EOF

# Register in app-control.sh
echo "my-component) start_my_component ;;" >> scripts/app-control.sh
```

### 2. **Custom MCP Tools**

Extend MCP server with new tools:

```javascript
// Add to mcp-server/tools/
export const customTool = {
  name: 'custom_analysis',
  description: 'Perform custom code analysis',
  inputSchema: {
    type: 'object',
    properties: {
      codeSnippet: { type: 'string' }
    }
  },
  
  async execute(args) {
    // Custom analysis logic
    return { analysis: 'Custom result' }
  }
}
```

### 3. **Custom RAG Sources**

Add new document sources:

```javascript
// Add to rag-system/src/indexers/
export class GitHubIndexer {
  async index(repoUrl) {
    // Fetch and index GitHub repository
    const docs = await this.fetchGitHubDocs(repoUrl)
    return this.processDocuments(docs)
  }
}
```

## Monitoring and Observability

### Health Endpoints

All services expose health checks:

```bash
# Health check all services
curl http://localhost:3001/health  # RAG System
curl http://localhost:3002/health  # MCP Server  
curl http://localhost:3003/health  # File Manager
curl http://localhost:3004/health  # Control Panel
```

### Logging Strategy

Centralized logging with structured format:

```javascript
// Logging configuration
const logger = {
  level: process.env.LOG_LEVEL || 'info',
  format: 'json',
  transports: [
    { type: 'console' },
    { type: 'file', filename: 'logs/ai-toolkit.log' }
  ]
}

// Log structure
{
  timestamp: '2024-11-09T13:30:00.000Z',
  level: 'info',
  service: 'rag-system',
  message: 'Document indexed',
  metadata: { docId: 'abc123', chunks: 15 }
}
```

### Metrics Collection

Optional metrics for performance monitoring:

```javascript
// Built-in metrics
const metrics = {
  searchQueries: counter('search_queries_total'),
  searchLatency: histogram('search_duration_seconds'),
  documentsIndexed: counter('documents_indexed_total'),
  serviceHealth: gauge('service_health_status')
}
```

## Future Roadmap

### v1.1 - Enhanced Integration
- [ ] Real-time collaboration features
- [ ] Advanced VS Code extension
- [ ] Slack/Discord bot integration
- [ ] Git hooks for automatic indexing

### v1.2 - Enterprise Features  
- [ ] Multi-user authentication
- [ ] Role-based access control
- [ ] Team workspace sharing
- [ ] SSO integration

### v1.3 - AI Enhancements
- [ ] Large language model integration
- [ ] Automated code generation
- [ ] Intelligent documentation suggestions
- [ ] Code review assistance

### v2.0 - Platform Expansion
- [ ] Support for more programming languages
- [ ] Cloud deployment options
- [ ] Mobile applications
- [ ] Third-party integrations

---

This architecture enables the AI Development Toolkit to be a **truly reusable, project-agnostic solution** that enhances any development workflow with minimal setup and maximum value.