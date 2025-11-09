# AI Development Toolkit - MCP Server  
FROM node:18-alpine

LABEL maintainer="AI Dev Toolkit Team"
LABEL description="Model Context Protocol server for AI agent integration"

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production && npm cache clean --force

# Copy application code
COPY . .

# Create necessary directories  
RUN mkdir -p /app/database /app/logs

# Set permissions
RUN chown -R node:node /app
USER node

# Health check
HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
    CMD curl -f http://localhost:3000/health || exit 1

# Expose port
EXPOSE 3000

# Start application
CMD ["node", "index.js"]