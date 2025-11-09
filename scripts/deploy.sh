#!/bin/bash
set -euo pipefail

# 🚀 AI Development Toolkit - Universal Deployment Script
# Deploy the complete AI development ecosystem to any project

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMPLATE_DIR="$(dirname "$SCRIPT_DIR")"
TARGET_PROJECT="${1:-$(pwd)}"
TOOLKIT_DIR="$TARGET_PROJECT/ai-dev-toolkit"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() { echo -e "${BLUE}ℹ️  $1${NC}"; }
log_success() { echo -e "${GREEN}✅ $1${NC}"; }
log_warning() { echo -e "${YELLOW}⚠️  $1${NC}"; }
log_error() { echo -e "${RED}❌ $1${NC}"; }

# Banner
cat << 'EOF'
🚀 AI Development Toolkit Deployment
=====================================
Deploying complete AI development ecosystem:
• Local RAG System (Semantic Search)
• MCP Server (AI Agent Integration)  
• File Manager (Documentation Upload)
• Control Panel (Service Management)
• App Control Scripts (CLI Management)
EOF

echo ""
log_info "Target Project: $TARGET_PROJECT"
log_info "Toolkit Directory: $TOOLKIT_DIR"
echo ""

# Validate target project
if [[ ! -d "$TARGET_PROJECT" ]]; then
    log_error "Target project directory does not exist: $TARGET_PROJECT"
    exit 1
fi

# Check if toolkit already exists
if [[ -d "$TOOLKIT_DIR" ]]; then
    log_warning "Toolkit directory already exists. Backing up..."
    mv "$TOOLKIT_DIR" "$TOOLKIT_DIR.backup.$(date +%Y%m%d_%H%M%S)"
    log_success "Backup created"
fi

# Create toolkit directory structure
log_info "Creating toolkit directory structure..."
mkdir -p "$TOOLKIT_DIR"/{rag-system,mcp-server,file-manager,control-panel,scripts,configs,docs}

# Deploy RAG System
log_info "Deploying RAG System..."
cp -r "$TEMPLATE_DIR/core/rag-system"/* "$TOOLKIT_DIR/rag-system/"
mkdir -p "$TOOLKIT_DIR/rag-system/docs-reference"

# Deploy MCP Server
log_info "Deploying MCP Server..."
cp -r "$TEMPLATE_DIR/core/mcp-server"/* "$TOOLKIT_DIR/mcp-server/"

# Deploy File Manager
log_info "Deploying File Manager..."
cp -r "$TEMPLATE_DIR/core/file-manager"/* "$TOOLKIT_DIR/file-manager/"

# Deploy Control Panel
log_info "Deploying Control Panel..."
cp -r "$TEMPLATE_DIR/core/control-panel"/* "$TOOLKIT_DIR/control-panel/"

# Deploy Scripts
log_info "Deploying management scripts..."
cp -r "$TEMPLATE_DIR/scripts"/* "$TOOLKIT_DIR/scripts/"
chmod +x "$TOOLKIT_DIR/scripts"/*.sh

# Create project-specific configurations
log_info "Generating project-specific configurations..."

# Detect project type
PROJECT_TYPE="generic"
if [[ -f "$TARGET_PROJECT/package.json" ]]; then
    PROJECT_TYPE="nodejs"
elif [[ -f "$TARGET_PROJECT/requirements.txt" ]] || [[ -f "$TARGET_PROJECT/pyproject.toml" ]]; then
    PROJECT_TYPE="python"
elif [[ -f "$TARGET_PROJECT/Cargo.toml" ]]; then
    PROJECT_TYPE="rust"
elif [[ -f "$TARGET_PROJECT/go.mod" ]]; then
    PROJECT_TYPE="go"
fi

log_info "Detected project type: $PROJECT_TYPE"

# Generate main package.json for toolkit
cat > "$TOOLKIT_DIR/package.json" << EOF
{
  "name": "ai-dev-toolkit",
  "version": "1.0.0",
  "description": "AI Development Toolkit for $(basename "$TARGET_PROJECT")",
  "type": "module",
  "main": "index.js",
  "scripts": {
    "start": "./scripts/app-control.sh start",
    "stop": "./scripts/app-control.sh stop", 
    "restart": "./scripts/app-control.sh restart",
    "status": "./scripts/app-control.sh status",
    "rag": "./scripts/app-control.sh rag start",
    "mcp": "./scripts/app-control.sh mcp start",
    "panel": "./scripts/app-control.sh panel start",
    "install": "npm install --prefix rag-system && npm install --prefix mcp-server",
    "health": "curl -s http://localhost:3001/health && curl -s http://localhost:3002/health && curl -s http://localhost:3003/health"
  },
  "dependencies": {
    "express": "^4.18.2",
    "sqlite3": "^5.1.6",
    "multer": "^2.0.0",
    "@modelcontextprotocol/sdk": "^0.5.0",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
EOF

# Generate environment configuration
cat > "$TOOLKIT_DIR/.env" << EOF
# AI Development Toolkit Configuration
PROJECT_NAME=$(basename "$TARGET_PROJECT")
PROJECT_TYPE=$PROJECT_TYPE
PROJECT_ROOT=$TARGET_PROJECT

# Service Ports
RAG_PORT=3001
MCP_PORT=3002
FILE_MANAGER_PORT=3003
CONTROL_PANEL_PORT=3004

# Database Configuration
RAG_DB_PATH=./rag-system/database/embeddings.db
MCP_DB_PATH=./mcp-server/database/mcp.db

# Documentation Paths
DOCS_ROOT=$TARGET_PROJECT
RAG_DOCS_PATH=./rag-system/docs-reference

# Feature Flags
ENABLE_WEB_UI=true
ENABLE_MCP_SERVER=true
ENABLE_AUTO_REINDEX=true
DEBUG_MODE=false
EOF

# Create main control script in project root
cat > "$TARGET_PROJECT/ai-control.sh" << EOF
#!/bin/bash
# AI Development Toolkit Controller
# Generated on $(date)

TOOLKIT_DIR="\$(dirname "\$0")/ai-dev-toolkit"
cd "\$TOOLKIT_DIR"
exec ./scripts/app-control.sh "\$@"
EOF
chmod +x "$TARGET_PROJECT/ai-control.sh"

# Install dependencies
log_info "Installing dependencies..."
cd "$TOOLKIT_DIR"
npm install --silent
npm install --prefix rag-system --silent
npm install --prefix mcp-server --silent

# Initialize RAG system with project documentation
log_info "Initializing RAG system with project documentation..."
cd rag-system

# Auto-discover and index project documentation
DOCS_TO_INDEX=()

# Add common documentation files
[[ -f "$TARGET_PROJECT/README.md" ]] && DOCS_TO_INDEX+=("$TARGET_PROJECT/README.md")
[[ -f "$TARGET_PROJECT/CHANGELOG.md" ]] && DOCS_TO_INDEX+=("$TARGET_PROJECT/CHANGELOG.md")
[[ -f "$TARGET_PROJECT/CONTRIBUTING.md" ]] && DOCS_TO_INDEX+=("$TARGET_PROJECT/CONTRIBUTING.md")

# Add docs directory if exists
[[ -d "$TARGET_PROJECT/docs" ]] && DOCS_TO_INDEX+=("$TARGET_PROJECT/docs")
[[ -d "$TARGET_PROJECT/documentation" ]] && DOCS_TO_INDEX+=("$TARGET_PROJECT/documentation")

# Copy discovered documentation
if [[ ${#DOCS_TO_INDEX[@]} -gt 0 ]]; then
    log_info "Indexing discovered documentation files..."
    for doc in "${DOCS_TO_INDEX[@]}"; do
        if [[ -f "$doc" ]]; then
            cp "$doc" "docs-reference/"
            log_success "Indexed: $(basename "$doc")"
        elif [[ -d "$doc" ]]; then
            cp -r "$doc"/* "docs-reference/" 2>/dev/null || true
            log_success "Indexed: $doc/*"
        fi
    done
else
    log_warning "No documentation files found. You can add them later via the File Manager."
fi

# Initial RAG indexing
if [[ -n "$(ls docs-reference/ 2>/dev/null)" ]]; then
    log_info "Building initial search index..."
    node src/indexer.js 2>/dev/null || log_warning "Initial indexing failed - will retry on first start"
fi

cd "$TARGET_PROJECT"

# Create VS Code integration (if .vscode directory exists)
if [[ -d "$TARGET_PROJECT/.vscode" ]]; then
    log_info "Creating VS Code integration..."
    cat > "$TARGET_PROJECT/.vscode/ai-toolkit.json" << EOF
{
    "ai-dev-toolkit": {
        "enabled": true,
        "ragEndpoint": "http://localhost:3001",
        "mcpEndpoint": "http://localhost:3002", 
        "controlPanel": "http://localhost:3004",
        "fileManager": "http://localhost:3003"
    },
    "tasks": [
        {
            "label": "Start AI Toolkit",
            "type": "shell",
            "command": "./ai-control.sh start",
            "group": "build",
            "presentation": {
                "echo": true,
                "reveal": "always",
                "focus": false,
                "panel": "shared"
            }
        },
        {
            "label": "Stop AI Toolkit", 
            "type": "shell",
            "command": "./ai-control.sh stop",
            "group": "build"
        }
    ]
}
EOF
    log_success "VS Code integration created"
fi

# Generate usage guide
cat > "$TOOLKIT_DIR/USAGE.md" << 'EOF'
# 🚀 AI Development Toolkit Usage Guide

## Quick Start

### Start All Services
```bash
./ai-control.sh start
```

### Access Web Interfaces
- **RAG Search**: http://localhost:3001
- **File Manager**: http://localhost:3003  
- **Control Panel**: http://localhost:3004
- **MCP Server**: http://localhost:3002 (API only)

### Command Line Management
```bash
# Individual services
./ai-control.sh rag start
./ai-control.sh mcp start
./ai-control.sh panel start

# Status and monitoring
./ai-control.sh status
./ai-control.sh health

# Stop everything
./ai-control.sh stop
```

## Service Overview

### 🧠 RAG System (Port 3001)
- **Purpose**: Semantic search across project documentation
- **Web UI**: Upload docs, search knowledge base
- **API**: `POST /api/search` with `{"query": "your question"}`

### 🤖 MCP Server (Port 3002)
- **Purpose**: AI agent integration via Model Context Protocol
- **Usage**: Connect AI assistants for enhanced development
- **Tools**: 5 structured tools for code assistance

### 📁 File Manager (Port 3003)  
- **Purpose**: Documentation upload and organization
- **Features**: Drag-and-drop, categorization, auto-reindexing
- **Supported**: .md, .txt, .rst, .pdf, .docx files

### 🎛️ Control Panel (Port 3004)
- **Purpose**: Visual service management dashboard
- **Features**: Start/stop services, view logs, monitor health
- **Real-time**: Live service status and activity monitoring

## Integration Examples

### Search Project Knowledge
```bash
curl -X POST http://localhost:3001/api/search \
  -H "Content-Type: application/json" \
  -d '{"query": "authentication implementation", "limit": 5}'
```

### Add Documentation
```bash
# Upload via File Manager web interface
# OR copy directly to rag-system/docs-reference/
cp my-docs.md ai-dev-toolkit/rag-system/docs-reference/
./ai-control.sh rag reindex
```

### Connect AI Assistant
```javascript
// Use MCP server in your AI workflow
import { MCPClient } from '@modelcontextprotocol/sdk'

const mcp = new MCPClient('stdio', {
  command: 'node',
  args: ['./ai-dev-toolkit/mcp-server/index.js']
})
```

## Troubleshooting

### Services Won't Start
```bash
# Check what's running on ports
lsof -i :3001,:3002,:3003,:3004

# Force stop and restart
./ai-control.sh stop --force
./ai-control.sh start
```

### RAG Search Not Working
```bash
# Re-index documentation
./ai-control.sh rag reindex

# Check database
ls -la ai-dev-toolkit/rag-system/database/
```

### Update Documentation
1. Add files to `ai-dev-toolkit/rag-system/docs-reference/`
2. Use File Manager web UI to upload
3. Auto-reindexing happens on file changes

## Configuration

Edit `ai-dev-toolkit/.env` to customize:
- Service ports
- Database paths  
- Feature flags
- Debug settings

## Support

For help and updates:
- 📖 **Full Docs**: https://docs.ai-dev-toolkit.com
- 🐛 **Issues**: https://github.com/hartou/ai-dev-toolkit-template/issues
- 💬 **Community**: https://discord.gg/ai-dev-toolkit
EOF

# Final success message
echo ""
log_success "🎉 AI Development Toolkit deployed successfully!"
echo ""
echo "📁 Installation Directory: $TOOLKIT_DIR"
echo "🎮 Control Script: $TARGET_PROJECT/ai-control.sh"
echo ""
echo "🚀 Quick Start:"
echo "   ./ai-control.sh start"
echo ""
echo "🌐 Access Points:"
echo "   • RAG Search:     http://localhost:3001"
echo "   • File Manager:   http://localhost:3003"  
echo "   • Control Panel:  http://localhost:3004"
echo "   • MCP Server:     http://localhost:3002"
echo ""
echo "📖 Usage Guide: $TOOLKIT_DIR/USAGE.md"
echo ""
log_info "Ready to enhance your development workflow with AI! 🤖"