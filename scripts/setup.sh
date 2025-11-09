#!/bin/bash
set -euo pipefail

# 🔧 AI Development Toolkit - Initial Setup Script
# Prepares the template for deployment

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMPLATE_DIR="$(dirname "$SCRIPT_DIR")"

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${BLUE}ℹ️  $1${NC}"; }
log_success() { echo -e "${GREEN}✅ $1${NC}"; }

echo "🔧 Setting up AI Development Toolkit Template"
echo "=============================================="

# Validate template structure
log_info "Validating template structure..."
required_dirs=("core/rag-system" "core/mcp-server" "core/file-manager" "core/control-panel" "scripts")
for dir in "${required_dirs[@]}"; do
    if [[ ! -d "$TEMPLATE_DIR/$dir" ]]; then
        echo "❌ Missing required directory: $dir"
        exit 1
    fi
done

# Install template dependencies
log_info "Installing template dependencies..."
cd "$TEMPLATE_DIR"

# Install core dependencies for each component
for component in core/rag-system core/mcp-server core/file-manager core/control-panel; do
    if [[ -f "$component/package.json" ]]; then
        log_info "Installing dependencies for $component..."
        cd "$component"
        npm install --silent
        cd "$TEMPLATE_DIR"
        log_success "Dependencies installed for $component"
    fi
done

# Create template configuration
log_info "Creating template configuration..."
cat > "$TEMPLATE_DIR/template.config.json" << EOF
{
  "template": {
    "name": "AI Development Toolkit",
    "version": "1.0.0",
    "description": "Complete AI-enhanced development environment",
    "author": "AI Dev Toolkit Team"
  },
  "components": {
    "rag-system": {
      "enabled": true,
      "port": 3001,
      "description": "Local semantic search system"
    },
    "mcp-server": {
      "enabled": true, 
      "port": 3002,
      "description": "Model Context Protocol server for AI agents"
    },
    "file-manager": {
      "enabled": true,
      "port": 3003,
      "description": "Documentation upload and management"
    },
    "control-panel": {
      "enabled": true,
      "port": 3004,
      "description": "Visual service management dashboard"
    }
  },
  "deployment": {
    "autoDetectProject": true,
    "autoIndexDocs": true,
    "createVSCodeIntegration": true,
    "generateUsageGuide": true
  },
  "compatibility": {
    "nodejs": ">=18.0.0",
    "platforms": ["linux", "macos", "windows"],
    "projectTypes": ["nodejs", "python", "rust", "go", "generic"]
  }
}
EOF

# Make all scripts executable
log_info "Setting script permissions..."
find "$TEMPLATE_DIR/scripts" -name "*.sh" -exec chmod +x {} \;

# Create documentation
log_info "Generating template documentation..."
cat > "$TEMPLATE_DIR/TEMPLATE.md" << 'EOF'
# 🚀 AI Development Toolkit Template

This is a template repository for deploying a complete AI development ecosystem to any project.

## Template Structure

```
ai-dev-toolkit-template/
├── 📦 core/                    # Core reusable components
│   ├── rag-system/            # Local semantic search system
│   ├── mcp-server/            # Model Context Protocol server
│   ├── file-manager/          # Documentation management UI
│   └── control-panel/         # Service management dashboard
├── 🔧 scripts/                # Deployment and management scripts
│   ├── deploy.sh              # Main deployment script
│   ├── setup.sh               # Template initialization
│   └── app-control.sh         # Service management
├── 📋 configs/                # Configuration templates
└── 📚 docs/                   # Template documentation
```

## Using This Template

### Option 1: Deploy to Existing Project
```bash
cd my-existing-project
curl -sSL https://raw.githubusercontent.com/user/ai-dev-toolkit-template/main/scripts/deploy.sh | bash
```

### Option 2: Clone Template
```bash
git clone https://github.com/user/ai-dev-toolkit-template.git
cd ai-dev-toolkit-template
./scripts/deploy.sh /path/to/target/project
```

### Option 3: GitHub Template
1. Click "Use this template" on GitHub
2. Create new repository
3. Clone and deploy to your project

## What Gets Deployed

- **Complete AI toolkit** in `ai-dev-toolkit/` directory
- **Control script** `ai-control.sh` in project root
- **VS Code integration** (if `.vscode/` exists)
- **Auto-indexed documentation** from project files
- **Web interfaces** for all services

## Customization

Edit `template.config.json` to customize:
- Component selection
- Port assignments  
- Feature flags
- Project detection

## Maintenance

To update deployed toolkits:
1. Update this template repository
2. Re-run deployment script on target projects
3. Existing configurations are preserved

## Support

- 📖 **Documentation**: See generated `USAGE.md` after deployment
- 🐛 **Issues**: Report to template repository
- 💡 **Improvements**: Submit PRs to template
EOF

# Generate GitHub repository template files
log_info "Creating GitHub template configuration..."
mkdir -p "$TEMPLATE_DIR/.github"

cat > "$TEMPLATE_DIR/.github/template_description.md" << 'EOF'
# AI Development Toolkit Template

🚀 **Complete AI development ecosystem** for any project

Deploy a full suite of AI development tools including local RAG search, MCP server, documentation management, and visual service control panel in under 2 minutes.

**Features:**
- 🧠 Local semantic search (RAG system)
- 🤖 AI agent integration (MCP server)  
- 📁 Documentation management
- 🎛️ Visual service dashboard
- ⚡ One-command deployment

**Perfect for:** Individual developers, teams, and organizations wanting to enhance their development workflow with AI assistance.
EOF

cat > "$TEMPLATE_DIR/.gitignore" << 'EOF'
# AI Development Toolkit Template

# Node modules
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Environment files
.env
.env.local
.env.production

# Database files
*.db
*.sqlite
database/

# Logs
logs/
*.log

# Runtime data
pids/
*.pid
*.seed
*.pid.lock

# Coverage directory used by tools like istanbul
coverage/

# Temporary folders
tmp/
temp/

# OS generated files
.DS_Store
.DS_Store?
._*
.Spotlight-V100
.Trashes
ehthumbs.db
Thumbs.db

# IDE files
.vscode/settings.json
.idea/

# Backup files
*.backup.*
EOF

log_success "🎉 Template setup complete!"
echo ""
echo "📦 Template ready for deployment"
echo "🚀 Deploy with: ./scripts/deploy.sh /path/to/project"
echo "📖 See TEMPLATE.md for usage instructions"