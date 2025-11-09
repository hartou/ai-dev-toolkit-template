#!/bin/bash

# Azure Architecture Designer - Application Control Script
# Usage: ./scripts/app-control.sh [start|stop|restart|rag|status]

ACTION=${1:-restart}

# Configuration from .env
source /workspaces/devosapi/.env 2>/dev/null || true
RAG_PORT=${RAG_PORT:-3001}
API_PORT=${API_PORT:-3000}
FRONTEND_PORT=${FRONTEND_PORT:-5173}

stop_app() {
    echo "🛑 Stopping application..."
    pkill -f "node.*server.js" 2>/dev/null
    pkill -f "vite" 2>/dev/null
    pkill -f "rag-system.*server.js" 2>/dev/null
    sleep 1
    echo "✅ Application stopped."
} 

start_app() {
    echo "🚀 Starting application..."
    
    # Start backend server
    cd /workspaces/devosapi
    node server.js &
    BACKEND_PID=$!
    echo "   Backend server started (PID: $BACKEND_PID)"
    
    # Start frontend dev server
    cd /workspaces/devosapi/frontend
    npm run dev &
    FRONTEND_PID=$!
    echo "   Frontend dev server started (PID: $FRONTEND_PID)"
    
    # Start RAG system if enabled
    if [ "$RAG_ENABLED" = "true" ]; then
        start_rag
    fi
    
    sleep 2
    echo ""
    echo "✅ Application is running!"
    echo "   Backend:  http://localhost:$API_PORT"
    echo "   Frontend: http://localhost:$FRONTEND_PORT"
    if [ "$RAG_ENABLED" = "true" ]; then
        echo "   RAG Search: http://localhost:$RAG_PORT"
    fi
    echo ""
}

start_rag() {
    echo "🔍 Starting RAG system..."
    cd /workspaces/devosapi/rag-system
    
    # Check if dependencies are installed
    if [ ! -d "node_modules" ]; then
        echo "   Installing RAG system dependencies..."
        npm install > /dev/null 2>&1
    fi
    
    # Check if database exists, if not run setup
    if [ ! -f "db/rag.db" ]; then
        echo "   Initializing RAG database..."
        node src/indexer.js > /dev/null 2>&1
    fi
    
    # Start RAG server
    node src/server.js &
    RAG_PID=$!
    echo "   RAG server started (PID: $RAG_PID)"
}

stop_rag() {
    echo "🛑 Stopping RAG system..."
    pkill -f "rag-system.*server.js" 2>/dev/null
    echo "✅ RAG system stopped."
}

restart_rag() {
    stop_rag
    sleep 1
    start_rag
}

reindex_rag() {
    echo "🔄 Re-indexing RAG documentation..."
    cd /workspaces/devosapi/rag-system
    node src/indexer.js
    echo "✅ RAG re-indexing complete."
}

# RAG File Manager Functions
start_file_manager() {
    echo "📁 Starting RAG File Manager..."
    cd /workspaces/devosapi/rag-system
    
    # Check if dependencies are installed
    if [ ! -d "node_modules" ]; then
        echo "   Installing file manager dependencies..."
        npm install > /dev/null 2>&1
    fi
    
    # Start file manager server
    node file-manager-server.js &
    FILE_MANAGER_PID=$!
    echo "   File Manager started (PID: $FILE_MANAGER_PID)"
    echo "   📂 Available at: http://localhost:3002"
}

stop_file_manager() {
    echo "🛑 Stopping RAG File Manager..."
    pkill -f "file-manager-server.js" 2>/dev/null
    echo "✅ File Manager stopped."
}

restart_file_manager() {
    stop_file_manager
    sleep 1
    start_file_manager
}

# App Control Panel Functions
start_control_panel() {
    echo "🎛️  Starting App Control Panel..."
    cd /workspaces/devosapi/rag-system
    
    # Check if dependencies are installed
    if [ ! -d "node_modules" ]; then
        echo "   Installing control panel dependencies..."
        npm install > /dev/null 2>&1
    fi
    
    # Start control panel server
    node app-control-server.js &
    CONTROL_PANEL_PID=$!
    echo "   Control Panel started (PID: $CONTROL_PANEL_PID)"
    echo "   🎛️  Available at: http://localhost:3003"
}

stop_control_panel() {
    echo "🛑 Stopping App Control Panel..."
    pkill -f "app-control-server.js" 2>/dev/null
    echo "✅ Control Panel stopped."
}

restart_control_panel() {
    stop_control_panel
    sleep 1
    start_control_panel
}

# MCP Server Management Functions
start_mcp() {
    echo "🚀 Starting MCP RAG server..."
    cd /workspaces/devosapi/mcp-rag-server
    
    # Check if dependencies are installed
    if [ ! -d "node_modules" ]; then
        echo "   Installing MCP server dependencies..."
        npm install > /dev/null 2>&1
    fi
    
    # Check if RAG database exists
    if [ ! -f "../rag-system/rag-database.db" ]; then
        echo "   ⚠️  RAG database not found. Run: $0 rag reindex"
        return 1
    fi
    
    # Start MCP server (in background mode for testing)
    node mcp-rag-server.js &
    MCP_PID=$!
    echo "   MCP server started (PID: $MCP_PID)"
    echo "   📡 Ready for AI agent connections via MCP protocol"
}

stop_mcp() {
    echo "🛑 Stopping MCP RAG server..."
    pkill -f "mcp-rag-server" 2>/dev/null
    echo "✅ MCP server stopped."
}

restart_mcp() {
    stop_mcp
    sleep 1
    start_mcp
}

test_mcp() {
    echo "🧪 Testing MCP RAG server..."
    cd /workspaces/devosapi/mcp-rag-server
    
    # First test database connection
    node mcp-rag-server.js --test
    
    if [ $? -eq 0 ]; then
        echo ""
        echo "🔧 Testing MCP tools..."
        # Run the MCP test client
        node test-mcp-client.js
    fi
}

handle_mcp_command() {
    case "$1" in
        start)
            start_mcp
            ;;
        stop)
            stop_mcp
            ;;
        restart)
            restart_mcp
            ;;
        test)
            test_mcp
            ;;
        *)
            echo "MCP Commands:"
            echo "  ./scripts/app-control.sh mcp start     - Start MCP RAG server"
            echo "  ./scripts/app-control.sh mcp stop      - Stop MCP RAG server"
            echo "  ./scripts/app-control.sh mcp restart   - Restart MCP RAG server"
            echo "  ./scripts/app-control.sh mcp test      - Test MCP database connection"
            ;;
    esac
}

show_status() {
    echo "📊 Application Status:"
    echo ""
    
    # Check backend
    if pgrep -f "node.*server.js" > /dev/null; then
        echo "   ✅ Backend: Running on http://localhost:$API_PORT"
    else
        echo "   ❌ Backend: Not running"
    fi
    
    # Check frontend
    if pgrep -f "vite" > /dev/null; then
        echo "   ✅ Frontend: Running on http://localhost:$FRONTEND_PORT"
    else
        echo "   ❌ Frontend: Not running"
    fi
    
    # Check RAG system
    if pgrep -f "rag-system.*server.js" > /dev/null; then
        echo "   ✅ RAG System: Running on http://localhost:$RAG_PORT"
    else
        echo "   ❌ RAG System: Not running"
    fi
    
    # Check MCP RAG server
    if pgrep -f "mcp-rag-server" > /dev/null; then
        echo "   ✅ MCP Server: Running (AI agent ready)"
    else
        echo "   ❌ MCP Server: Not running"
    fi
    
    # Check File Manager
    if pgrep -f "file-manager-server.js" > /dev/null; then
        echo "   ✅ File Manager: Running on http://localhost:3002"
    else
        echo "   ❌ File Manager: Not running"
    fi
    
    # Check Control Panel
    if pgrep -f "app-control-server.js" > /dev/null; then
        echo "   ✅ Control Panel: Running on http://localhost:3003"
    else
        echo "   ❌ Control Panel: Not running"
    fi
    
    echo ""
    echo "📁 Documentation Status:"
    if [ -d "/workspaces/devosapi/docs-reference" ]; then
        DOC_COUNT=$(find /workspaces/devosapi/docs-reference -type f \( -name "*.md" -o -name "*.html" -o -name "*.js" \) | wc -l)
        echo "   📄 Reference docs: $DOC_COUNT files"
    fi
    
    if [ -d "/workspaces/devosapi/JointJsTuto" ]; then
        TUTORIAL_COUNT=$(find /workspaces/devosapi/JointJsTuto -type f \( -name "*.md" -o -name "*.html" \) | wc -l)
        echo "   📚 JointJS tutorials: $TUTORIAL_COUNT files"
    fi
    
    if [ -f "/workspaces/devosapi/rag-system/db/rag.db" ]; then
        echo "   💾 RAG database: Initialized"
    else
        echo "   💾 RAG database: Not initialized"
    fi
}

restart_app() {
    stop_app
    start_app
}

case "$ACTION" in
    start)
        start_app
        ;;
    stop)
        stop_app
        ;;
    restart)
        restart_app
        ;;
    rag)
        case "$2" in
            start)
                start_rag
                ;;
            stop)
                stop_rag
                ;;
            restart)
                restart_rag
                ;;
            reindex)
                reindex_rag
                ;;
            *)
                echo "RAG Commands:"
                echo "  ./scripts/app-control.sh rag start     - Start RAG system"
                echo "  ./scripts/app-control.sh rag stop      - Stop RAG system"
                echo "  ./scripts/app-control.sh rag restart   - Restart RAG system"
                echo "  ./scripts/app-control.sh rag reindex   - Re-index documentation"
                ;;
        esac
        ;;
    status)
        show_status
        ;;
    mcp)
        handle_mcp_command "$2" "$3"
        ;;
    filemgr)
        case "$2" in
            start)
                start_file_manager
                ;;
            stop)
                stop_file_manager
                ;;
            restart)
                restart_file_manager
                ;;
            *)
                echo "File Manager Commands:"
                echo "  ./scripts/app-control.sh filemgr start     - Start RAG File Manager"
                echo "  ./scripts/app-control.sh filemgr stop      - Stop RAG File Manager"
                echo "  ./scripts/app-control.sh filemgr restart   - Restart RAG File Manager"
                ;;
        esac
        ;;
    panel)
        case "$2" in
            start)
                start_control_panel
                ;;
            stop)
                stop_control_panel
                ;;
            restart)
                restart_control_panel
                ;;
            *)
                echo "Control Panel Commands:"
                echo "  ./scripts/app-control.sh panel start     - Start App Control Panel"
                echo "  ./scripts/app-control.sh panel stop      - Stop App Control Panel"
                echo "  ./scripts/app-control.sh panel restart   - Restart App Control Panel"
                ;;
        esac
        ;;
    status)
        show_status
        ;;
    *)
        echo "Usage: $0 {start|stop|restart|rag|mcp|filemgr|panel|status}"
        echo ""
        echo "Commands:"
        echo "  start    - Start all services (backend, frontend, RAG)"
        echo "  stop     - Stop all services"
        echo "  restart  - Restart all services"
        echo "  rag      - RAG system management (start|stop|restart|reindex)"
        echo "  mcp      - MCP RAG server management (start|stop|restart|test)"
        echo "  filemgr  - RAG File Manager (start|stop|restart)"
        echo "  panel    - App Control Panel (start|stop|restart)"
        echo "  status   - Show service status"
        echo ""
        echo "Examples:"
        echo "  $0 start              # Start everything"
        echo "  $0 rag reindex        # Re-index documentation"
        echo "  $0 mcp start          # Start MCP server"
        echo "  $0 mcp test           # Test MCP database connection"
        echo "  $0 filemgr start      # Start file manager web UI"
        echo "  $0 panel start        # Start control panel"
        echo "  $0 status             # Check what's running"
        exit 1
        ;;
esac
