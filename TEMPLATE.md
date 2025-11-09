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
