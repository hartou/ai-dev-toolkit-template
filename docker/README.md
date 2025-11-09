# 🐳 Docker Deployment for AI Development Toolkit

This directory contains Docker configurations for containerized deployment of the AI Development Toolkit.

## Quick Start

### 1. Environment Setup
```bash
# Copy environment template
cp .env.example .env

# Edit configuration
nano .env
```

### 2. Start Services
```bash
# Development mode
docker-compose up -d

# Production mode with Nginx
docker-compose --profile production up -d

# View logs
docker-compose logs -f
```

### 3. Access Services
- **RAG System**: http://localhost:3001
- **File Manager**: http://localhost:3003
- **Control Panel**: http://localhost:3004
- **MCP Server**: http://localhost:3002 (API only)

## Configuration

### Environment Variables (.env)
```bash
# Service Ports
RAG_PORT=3001
MCP_PORT=3002
FILE_MANAGER_PORT=3003
CONTROL_PANEL_PORT=3004

# Data Paths
DATA_DIR=./data
DOCS_DIR=./data/rag-docs
DB_DIR=./data/rag-db

# Production Settings
ENABLE_SSL=false
DOMAIN=localhost
```

### Volume Mapping
- `./data/rag-docs` → Documentation storage
- `./data/rag-db` → Database files  
- `./data/uploads` → File upload cache

## Services

### RAG System
- **Purpose**: Local semantic search engine
- **Port**: 3001
- **Health**: `curl http://localhost:3001/health`
- **Volumes**: Documentation and database

### MCP Server  
- **Purpose**: AI agent integration protocol
- **Port**: 3002
- **Health**: `curl http://localhost:3002/health`
- **Depends**: RAG system database

### File Manager
- **Purpose**: Documentation upload interface
- **Port**: 3003
- **Health**: `curl http://localhost:3003/health`
- **Features**: Drag-drop, categorization

### Control Panel
- **Purpose**: Service management dashboard  
- **Port**: 3004
- **Health**: `curl http://localhost:3004/health`
- **Controls**: All other services

## Production Deployment

### With SSL/Nginx
```bash
# Generate SSL certificates
./scripts/generate-ssl.sh

# Start with production profile
docker-compose --profile production up -d
```

### Load Balancing
Modify `nginx.conf` for:
- SSL termination
- Load balancing
- Static asset serving
- Security headers

## Management Commands

```bash
# Stop all services
docker-compose down

# Restart specific service
docker-compose restart rag-system

# View service logs
docker-compose logs -f control-panel

# Scale services
docker-compose up -d --scale rag-system=2

# Update containers
docker-compose pull && docker-compose up -d
```

## Backup and Restore

### Backup Data
```bash
# Create backup
tar -czf ai-toolkit-backup-$(date +%Y%m%d).tar.gz data/

# Upload to storage
aws s3 cp ai-toolkit-backup-*.tar.gz s3://my-backups/
```

### Restore Data
```bash
# Download backup
aws s3 cp s3://my-backups/ai-toolkit-backup-20241109.tar.gz .

# Restore files
tar -xzf ai-toolkit-backup-20241109.tar.gz
docker-compose up -d
```

## Monitoring

### Health Checks
```bash
# Check all services
docker-compose ps

# Individual health endpoints
curl http://localhost:3001/health  # RAG
curl http://localhost:3002/health  # MCP
curl http://localhost:3003/health  # File Manager
curl http://localhost:3004/health  # Control Panel
```

### Logs and Metrics
```bash
# Aggregate logs
docker-compose logs --tail=100 -f

# Container stats
docker stats $(docker-compose ps -q)

# Disk usage
docker system df
```

## Troubleshooting

### Port Conflicts
```bash
# Check what's using ports
netstat -tlnp | grep -E ":(3001|3002|3003|3004)"

# Change ports in .env file
echo "RAG_PORT=4001" >> .env
docker-compose up -d
```

### Database Issues
```bash
# Reset RAG database
docker-compose down
rm -rf data/rag-db/*
docker-compose up -d

# Re-index documentation
docker-compose exec rag-system npm run reindex
```

### Container Updates
```bash
# Pull latest images
docker-compose pull

# Rebuild from source
docker-compose build --no-cache

# Rolling update
docker-compose up -d --force-recreate
```

## Security Considerations

### Network Security
- Services communicate on internal Docker network
- Only necessary ports exposed to host
- Nginx reverse proxy for production

### Data Protection
- Mount volumes with appropriate permissions
- Regular backup of persistent data
- Use secrets for sensitive configuration

### Updates
- Regular container image updates
- Monitor security advisories
- Automated backup before updates

## Integration

### CI/CD Pipeline
```yaml
# Example GitHub Actions
deploy:
  runs-on: ubuntu-latest
  steps:
    - name: Deploy AI Toolkit
      run: |
        docker-compose pull
        docker-compose up -d
        docker-compose exec -T rag-system npm run health-check
```

### External Services
- Connect to external databases
- Integrate with cloud storage
- Add authentication providers

---

**For support and updates, see the main template repository.**