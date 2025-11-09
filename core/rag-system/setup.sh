#!/bin/bash

# JointJS RAG System Setup Script
echo "🚀 Setting up JointJS RAG System..."

# Check if we're in the right directory
if [ ! -d "JointJsTuto" ]; then
    echo "❌ Error: JointJsTuto directory not found. Please run this from the project root."
    exit 1
fi

# Change to RAG system directory
cd rag-system

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Create .env file if it doesn't exist
if [ ! -f "../.env" ]; then
    echo "📝 Creating .env file..."
    cat > ../.env << EOL
# Optional: Add OpenAI API key for better embeddings
# OPENAI_API_KEY=your_api_key_here

# RAG System will use local embeddings if no API key provided
EOL
    echo "✅ Created .env file. You can add an OpenAI API key for better embeddings (optional)."
fi

# Initialize database and index documents
echo "🗄️  Initializing database and indexing documents..."
node src/indexer.js

echo ""
echo "✅ RAG System setup complete!"
echo ""
echo "📖 Usage:"
echo "  CLI Search:  node src/query.js \"your search query\""
echo "  Web Server:  npm run server (then visit http://localhost:3001)"
echo "  Stats:       node src/query.js (no arguments)"
echo ""
echo "🔍 Example searches:"
echo "  node src/query.js \"custom elements\""
echo "  node src/query.js \"ports and connections\""
echo "  node src/query.js \"Azure service shapes\""
echo ""