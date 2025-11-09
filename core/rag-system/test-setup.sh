#!/bin/bash

# RAG System Test Script
echo "🧪 Testing RAG System Setup..."

# Test 1: Check if database exists
if [ -f "/workspaces/devosapi/rag-system/db/rag.db" ]; then
    echo "✅ Database file exists"
else
    echo "❌ Database file missing"
    exit 1
fi

# Test 2: Test CLI search
echo ""
echo "🔍 Testing CLI search..."
cd /workspaces/devosapi/rag-system
RESULT=$(node src/query.js "ports" | grep "📄")
if [ ! -z "$RESULT" ]; then
    echo "✅ CLI search working"
    echo "$RESULT" | head -1
else
    echo "❌ CLI search failed"
fi

# Test 3: Check documentation structure
echo ""
echo "📁 Checking documentation structure..."
DOCS_COUNT=$(find /workspaces/devosapi/docs-reference -name "*.md" -o -name "*.html" -o -name "*.js" | wc -l)
echo "📄 Found $DOCS_COUNT documentation files"

if [ $DOCS_COUNT -gt 30 ]; then
    echo "✅ Documentation properly organized"
else
    echo "⚠️  Low documentation count, may need to check migration"
fi

# Test 4: Check .env configuration
echo ""
echo "⚙️  Checking configuration..."
if grep -q "RAG_ENABLED=true" /workspaces/devosapi/.env; then
    echo "✅ RAG enabled in configuration"
else
    echo "⚠️  RAG not enabled in .env"
fi

# Test 5: Check app control script
echo ""
echo "🎛️  Testing app control script..."
if [ -x "/workspaces/devosapi/scripts/app-control.sh" ]; then
    echo "✅ App control script is executable"
    
    # Test help output
    HELP_OUTPUT=$(/workspaces/devosapi/scripts/app-control.sh 2>&1 | grep "rag")
    if [ ! -z "$HELP_OUTPUT" ]; then
        echo "✅ RAG commands available in app control"
    else
        echo "❌ RAG commands missing from app control"
    fi
else
    echo "❌ App control script not executable"
fi

echo ""
echo "🎉 RAG System Test Complete!"
echo ""
echo "💡 Quick commands:"
echo "   Search CLI:    cd rag-system && node src/query.js \"your query\""
echo "   Start server:  cd rag-system && node src/server.js"
echo "   App control:   ./scripts/app-control.sh rag start"
echo "   Re-index:      ./scripts/app-control.sh rag reindex"