import express from 'express'
import { spawn, exec } from 'child_process'
import { promisify } from 'util'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const execAsync = promisify(exec)

/**
 * App Control Panel - Web UI for managing all services
 * Provides visual interface for starting, stopping, and monitoring services
 */
class AppControlPanel {
  constructor() {
    this.app = express()
    this.port = process.env.APP_CONTROL_PORT || 3003
    this.projectRoot = path.resolve(__dirname, '..', '..')
    this.appControlScript = path.join(this.projectRoot, 'scripts', 'app-control.sh')
    
    this.setupMiddleware()
    this.setupRoutes()
  }

  setupMiddleware() {
    this.app.use(express.json())
    this.app.use(express.static(path.join(__dirname, 'public')))
  }

  setupRoutes() {
    // Main control panel page
    this.app.get('/', (req, res) => {
      res.send(this.generateControlPanelHTML())
    })

    // Get current status of all services
    this.app.get('/api/status', async (req, res) => {
      try {
        const status = await this.getServiceStatus()
        res.json(status)
      } catch (error) {
        res.status(500).json({ error: error.message })
      }
    })

    // Start a service
    this.app.post('/api/services/:service/start', async (req, res) => {
      try {
        const { service } = req.params
        const result = await this.executeAppControl(service, 'start')
        res.json({ 
          success: true, 
          service, 
          action: 'start',
          output: result.stdout,
          timestamp: new Date().toISOString()
        })
      } catch (error) {
        res.status(500).json({ 
          success: false, 
          error: error.message,
          stderr: error.stderr 
        })
      }
    })

    // Stop a service
    this.app.post('/api/services/:service/stop', async (req, res) => {
      try {
        const { service } = req.params
        const result = await this.executeAppControl(service, 'stop')
        res.json({ 
          success: true, 
          service, 
          action: 'stop',
          output: result.stdout,
          timestamp: new Date().toISOString()
        })
      } catch (error) {
        res.status(500).json({ 
          success: false, 
          error: error.message,
          stderr: error.stderr 
        })
      }
    })

    // Restart a service
    this.app.post('/api/services/:service/restart', async (req, res) => {
      try {
        const { service } = req.params
        const result = await this.executeAppControl(service, 'restart')
        res.json({ 
          success: true, 
          service, 
          action: 'restart',
          output: result.stdout,
          timestamp: new Date().toISOString()
        })
      } catch (error) {
        res.status(500).json({ 
          success: false, 
          error: error.message,
          stderr: error.stderr 
        })
      }
    })

    // Special actions (like reindex, test)
    this.app.post('/api/services/:service/:action', async (req, res) => {
      try {
        const { service, action } = req.params
        const result = await this.executeAppControl(service, action)
        res.json({ 
          success: true, 
          service, 
          action,
          output: result.stdout,
          timestamp: new Date().toISOString()
        })
      } catch (error) {
        res.status(500).json({ 
          success: false, 
          error: error.message,
          stderr: error.stderr 
        })
      }
    })

    // Bulk operations for "Start All", "Stop All", "Restart All"
    this.app.post('/api/services/:action', async (req, res) => {
      try {
        const { action } = req.params
        const result = await this.executeAppControl(action, '')
        res.json({ 
          success: true, 
          service: 'all', 
          action,
          output: result.stdout,
          timestamp: new Date().toISOString()
        })
      } catch (error) {
        res.status(500).json({ 
          success: false, 
          error: error.message,
          stderr: error.stderr 
        })
      }
    })

    // Get service logs (if available)
    this.app.get('/api/services/:service/logs', async (req, res) => {
      try {
        const { service } = req.params
        const logs = await this.getServiceLogs(service)
        res.json({ logs })
      } catch (error) {
        res.status(500).json({ error: error.message })
      }
    })

    // Health check
    this.app.get('/health', (req, res) => {
      res.json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      })
    })
  }

  async executeAppControl(service, action) {
    const command = `${this.appControlScript} ${service} ${action}`
    console.log(`Executing: ${command}`)
    
    try {
      const result = await execAsync(command, { 
        cwd: this.projectRoot,
        timeout: 30000 // 30 second timeout
      })
      return result
    } catch (error) {
      console.error(`Command failed: ${command}`, error)
      throw error
    }
  }

  async getServiceStatus() {
    try {
      const result = await execAsync(`${this.appControlScript} status`, { 
        cwd: this.projectRoot 
      })
      
      const output = result.stdout
      
      // Parse the status output
      const services = {
        backend: this.parseServiceStatus(output, 'Backend'),
        frontend: this.parseServiceStatus(output, 'Frontend'),
        rag: this.parseServiceStatus(output, 'RAG System'),
        mcp: this.parseServiceStatus(output, 'MCP Server'),
        filemgr: this.parseServiceStatus(output, 'File Manager')
      }

      // Parse documentation stats
      const docStats = this.parseDocumentationStats(output)

      return {
        services,
        documentation: docStats,
        timestamp: new Date().toISOString(),
        rawOutput: output
      }
    } catch (error) {
      console.error('Failed to get service status:', error)
      throw error
    }
  }

  parseServiceStatus(output, serviceName) {
    const lines = output.split('\n')
    const serviceLine = lines.find(line => line.includes(serviceName))
    
    if (!serviceLine) {
      return { status: 'unknown', url: null }
    }

    const isRunning = serviceLine.includes('✅')
    const urlMatch = serviceLine.match(/http:\/\/localhost:\d+/)
    
    return {
      status: isRunning ? 'running' : 'stopped',
      url: urlMatch ? urlMatch[0] : null,
      raw: serviceLine.trim()
    }
  }

  parseDocumentationStats(output) {
    const stats = {}
    const lines = output.split('\n')
    
    // Parse documentation stats
    lines.forEach(line => {
      if (line.includes('Reference docs:')) {
        const match = line.match(/(\d+) files/)
        stats.referenceFiles = match ? parseInt(match[1]) : 0
      }
      if (line.includes('JointJS tutorials:')) {
        const match = line.match(/(\d+) files/)
        stats.tutorialFiles = match ? parseInt(match[1]) : 0
      }
      if (line.includes('RAG database:')) {
        stats.ragStatus = line.includes('Initialized') ? 'initialized' : 'not_initialized'
      }
    })
    
    return stats
  }

  async getServiceLogs(service) {
    // This is a placeholder - in a real implementation you might
    // read from log files or get process output
    try {
      const result = await execAsync(`pgrep -f ${service}`, { cwd: this.projectRoot })
      return `Service ${service} PID: ${result.stdout.trim()}`
    } catch (error) {
      return `No running process found for ${service}`
    }
  }

  generateControlPanelHTML() {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>App Control Panel</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        
        body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            color: #333;
        }
        
        .header {
            background: rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(10px);
            color: white;
            padding: 2rem;
            text-align: center;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        }
        
        .header h1 {
            font-size: 2.5rem;
            margin-bottom: 0.5rem;
            font-weight: 300;
        }
        
        .header p {
            font-size: 1.1rem;
            opacity: 0.9;
        }
        
        .container {
            max-width: 1200px;
            margin: 2rem auto;
            padding: 0 2rem;
        }
        
        .grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
            gap: 2rem;
            margin-bottom: 2rem;
        }
        
        .card {
            background: white;
            border-radius: 12px;
            padding: 1.5rem;
            box-shadow: 0 8px 32px rgba(0,0,0,0.1);
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255,255,255,0.2);
        }
        
        .service-card {
            position: relative;
            transition: transform 0.2s ease;
        }
        
        .service-card:hover {
            transform: translateY(-2px);
        }
        
        .service-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 1rem;
        }
        
        .service-name {
            font-size: 1.2rem;
            font-weight: 600;
        }
        
        .status-indicator {
            width: 12px;
            height: 12px;
            border-radius: 50%;
            display: inline-block;
            margin-left: 8px;
        }
        
        .status-running { background: #22c55e; }
        .status-stopped { background: #ef4444; }
        .status-unknown { background: #f59e0b; }
        
        .service-url {
            color: #6366f1;
            text-decoration: none;
            font-size: 0.9rem;
            margin: 0.5rem 0;
            display: block;
        }
        
        .service-url:hover {
            text-decoration: underline;
        }
        
        .button-group {
            display: flex;
            gap: 0.5rem;
            margin-top: 1rem;
            flex-wrap: wrap;
        }
        
        .btn {
            padding: 0.5rem 1rem;
            border: none;
            border-radius: 6px;
            cursor: pointer;
            font-size: 0.9rem;
            font-weight: 500;
            transition: all 0.2s ease;
            text-decoration: none;
            display: inline-block;
            text-align: center;
        }
        
        .btn-start { background: #22c55e; color: white; }
        .btn-stop { background: #ef4444; color: white; }
        .btn-restart { background: #f59e0b; color: white; }
        .btn-special { background: #6366f1; color: white; }
        .btn-link { background: #06b6d4; color: white; }
        
        .btn:hover {
            transform: translateY(-1px);
            filter: brightness(110%);
        }
        
        .btn:disabled {
            background: #9ca3af;
            cursor: not-allowed;
            transform: none;
        }
        
        .stats-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 1rem;
            margin-top: 1rem;
        }
        
        .stat-item {
            text-align: center;
            padding: 1rem;
            background: rgba(99, 102, 241, 0.1);
            border-radius: 8px;
        }
        
        .stat-number {
            font-size: 2rem;
            font-weight: 700;
            color: #6366f1;
            display: block;
        }
        
        .stat-label {
            color: #6b7280;
            font-size: 0.9rem;
        }
        
        .logs-container {
            background: #1f2937;
            color: #f9fafb;
            border-radius: 8px;
            padding: 1rem;
            margin-top: 1rem;
            font-family: 'Courier New', monospace;
            font-size: 0.8rem;
            max-height: 200px;
            overflow-y: auto;
        }
        
        .loading {
            display: inline-block;
            width: 20px;
            height: 20px;
            border: 2px solid #f3f3f3;
            border-top: 2px solid #6366f1;
            border-radius: 50%;
            animation: spin 1s linear infinite;
        }
        
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
        
        .notification {
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 1rem;
            border-radius: 8px;
            color: white;
            font-weight: 500;
            z-index: 1000;
            opacity: 0;
            transform: translateX(100%);
            transition: all 0.3s ease;
        }
        
        .notification.show {
            opacity: 1;
            transform: translateX(0);
        }
        
        .notification.success { background: #22c55e; }
        .notification.error { background: #ef4444; }
        .notification.info { background: #6366f1; }
        
        .refresh-controls {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 2rem;
        }
        
        .auto-refresh {
            display: flex;
            align-items: center;
            gap: 0.5rem;
            color: white;
        }
        
        .auto-refresh input[type="checkbox"] {
            width: 18px;
            height: 18px;
        }
        
        .last-updated {
            color: rgba(255,255,255,0.8);
            font-size: 0.9rem;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🚀 App Control Panel</h1>
        <p>Manage all services for the Azure Architecture Designer project</p>
    </div>

    <div class="container">
        <div class="refresh-controls">
            <div class="auto-refresh">
                <input type="checkbox" id="autoRefresh" checked>
                <label for="autoRefresh">Auto-refresh (5s)</label>
            </div>
            <div class="last-updated" id="lastUpdated">Last updated: Never</div>
        </div>

        <div class="grid">
            <!-- Backend Service -->
            <div class="card service-card" data-service="backend">
                <div class="service-header">
                    <span class="service-name">Backend Server</span>
                    <span class="status-indicator status-unknown" id="status-backend"></span>
                </div>
                <div class="service-url" id="url-backend">http://localhost:3000</div>
                <div class="button-group">
                    <button class="btn btn-start" onclick="executeAction('backend', 'start')">Start</button>
                    <button class="btn btn-stop" onclick="executeAction('backend', 'stop')">Stop</button>
                    <button class="btn btn-restart" onclick="executeAction('backend', 'restart')">Restart</button>
                    <a href="http://localhost:3000" class="btn btn-link" target="_blank">Open</a>
                </div>
            </div>

            <!-- Frontend Service -->
            <div class="card service-card" data-service="frontend">
                <div class="service-header">
                    <span class="service-name">Frontend Dev Server</span>
                    <span class="status-indicator status-unknown" id="status-frontend"></span>
                </div>
                <div class="service-url" id="url-frontend">http://localhost:5173</div>
                <div class="button-group">
                    <button class="btn btn-start" onclick="executeAction('frontend', 'start')">Start</button>
                    <button class="btn btn-stop" onclick="executeAction('frontend', 'stop')">Stop</button>
                    <button class="btn btn-restart" onclick="executeAction('frontend', 'restart')">Restart</button>
                    <a href="http://localhost:5173" class="btn btn-link" target="_blank">Open</a>
                </div>
            </div>

            <!-- RAG System -->
            <div class="card service-card" data-service="rag">
                <div class="service-header">
                    <span class="service-name">RAG System</span>
                    <span class="status-indicator status-unknown" id="status-rag"></span>
                </div>
                <div class="service-url" id="url-rag">http://localhost:3001</div>
                <div class="button-group">
                    <button class="btn btn-start" onclick="executeAction('rag', 'start')">Start</button>
                    <button class="btn btn-stop" onclick="executeAction('rag', 'stop')">Stop</button>
                    <button class="btn btn-restart" onclick="executeAction('rag', 'restart')">Restart</button>
                    <button class="btn btn-special" onclick="executeAction('rag', 'reindex')">Re-index</button>
                    <a href="http://localhost:3001" class="btn btn-link" target="_blank">Open</a>
                </div>
            </div>

            <!-- MCP Server -->
            <div class="card service-card" data-service="mcp">
                <div class="service-header">
                    <span class="service-name">MCP RAG Server</span>
                    <span class="status-indicator status-unknown" id="status-mcp"></span>
                </div>
                <div class="service-url" id="url-mcp">AI Agent Ready</div>
                <div class="button-group">
                    <button class="btn btn-start" onclick="executeAction('mcp', 'start')">Start</button>
                    <button class="btn btn-stop" onclick="executeAction('mcp', 'stop')">Stop</button>
                    <button class="btn btn-restart" onclick="executeAction('mcp', 'restart')">Restart</button>
                    <button class="btn btn-special" onclick="executeAction('mcp', 'test')">Test</button>
                </div>
            </div>

            <!-- File Manager -->
            <div class="card service-card" data-service="filemgr">
                <div class="service-header">
                    <span class="service-name">RAG File Manager</span>
                    <span class="status-indicator status-unknown" id="status-filemgr"></span>
                </div>
                <div class="service-url" id="url-filemgr">http://localhost:3002</div>
                <div class="button-group">
                    <button class="btn btn-start" onclick="executeAction('filemgr', 'start')">Start</button>
                    <button class="btn btn-stop" onclick="executeAction('filemgr', 'stop')">Stop</button>
                    <button class="btn btn-restart" onclick="executeAction('filemgr', 'restart')">Restart</button>
                    <a href="http://localhost:3002" class="btn btn-link" target="_blank">Open</a>
                </div>
            </div>

            <!-- Documentation Stats -->
            <div class="card">
                <div class="service-header">
                    <span class="service-name">📊 Documentation Stats</span>
                </div>
                <div class="stats-grid">
                    <div class="stat-item">
                        <span class="stat-number" id="stat-reference-files">-</span>
                        <span class="stat-label">Reference Files</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-number" id="stat-tutorial-files">-</span>
                        <span class="stat-label">Tutorial Files</span>
                    </div>
                    <div class="stat-item">
                        <span class="stat-number" id="stat-rag-status">-</span>
                        <span class="stat-label">RAG Database</span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Quick Actions -->
        <div class="card">
            <div class="service-header">
                <span class="service-name">🎛️ Quick Actions</span>
            </div>
            <div class="button-group">
                <button class="btn btn-start" onclick="executeAction('start', '')">Start All</button>
                <button class="btn btn-stop" onclick="executeAction('stop', '')">Stop All</button>
                <button class="btn btn-restart" onclick="executeAction('restart', '')">Restart All</button>
                <button class="btn btn-special" onclick="refreshStatus()">Refresh Status</button>
            </div>
        </div>

        <!-- Activity Logs -->
        <div class="card">
            <div class="service-header">
                <span class="service-name">📋 Activity Log</span>
            </div>
            <div class="logs-container" id="activityLog">
                <div>Control panel initialized...</div>
            </div>
        </div>
    </div>

    <div class="notification" id="notification"></div>

    <script>
        let autoRefreshInterval;
        const activityLog = document.getElementById('activityLog');
        
        // Initialize
        document.addEventListener('DOMContentLoaded', function() {
            refreshStatus();
            setupAutoRefresh();
            logActivity('Control panel ready');
        });
        
        // Auto-refresh setup
        function setupAutoRefresh() {
            const checkbox = document.getElementById('autoRefresh');
            
            function toggleAutoRefresh() {
                if (checkbox.checked) {
                    autoRefreshInterval = setInterval(refreshStatus, 5000);
                } else {
                    clearInterval(autoRefreshInterval);
                }
            }
            
            checkbox.addEventListener('change', toggleAutoRefresh);
            toggleAutoRefresh(); // Initial setup
        }
        
        // Execute service action
        async function executeAction(service, action) {
            try {
                logActivity(\`Executing: \${service} \${action}\`);
                showNotification('Executing command...', 'info');
                
                // Handle bulk operations
                if (service === 'start' && action === '') {
                    await executeBulkStart();
                    return;
                } else if (service === 'stop' && action === '') {
                    await executeBulkStop();
                    return;
                } else if (service === 'restart' && action === '') {
                    await executeBulkRestart();
                    return;
                }
                
                let url;
                if (action === '') {
                    // Individual service operations
                    url = \`/api/services/\${service}\`;
                } else {
                    url = \`/api/services/\${service}/\${action}\`;
                }
                
                const response = await fetch(url, { 
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' }
                });
                
                const result = await response.json();
                
                if (result.success) {
                    showNotification(\`\${service} \${action} successful\`, 'success');
                    logActivity(\`✅ \${service} \${action} completed\`);
                    setTimeout(refreshStatus, 1000); // Refresh after action
                } else {
                    throw new Error(result.error || 'Unknown error');
                }
            } catch (error) {
                showNotification(\`Error: \${error.message}\`, 'error');
                logActivity(\`❌ \${service} \${action} failed: \${error.message}\`);
                console.error('Action failed:', error);
            }
        }
        
        // Bulk operation functions
        async function executeBulkStart() {
            const services = ['backend', 'rag'];
            for (const service of services) {
                try {
                    logActivity(\`Starting \${service}...\`);
                    const response = await fetch(\`/api/services/\${service}/start\`, { 
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const result = await response.json();
                    if (result.success) {
                        logActivity(\`✅ \${service} started\`);
                    } else {
                        logActivity(\`❌ \${service} failed: \${result.error}\`);
                    }
                } catch (error) {
                    logActivity(\`❌ \${service} failed: \${error.message}\`);
                }
            }
            showNotification('Bulk start completed', 'success');
            setTimeout(refreshStatus, 2000);
        }
        
        async function executeBulkStop() {
            const services = ['backend', 'frontend', 'rag', 'mcp'];
            for (const service of services) {
                try {
                    logActivity(\`Stopping \${service}...\`);
                    const response = await fetch(\`/api/services/\${service}/stop\`, { 
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const result = await response.json();
                    if (result.success) {
                        logActivity(\`✅ \${service} stopped\`);
                    } else {
                        logActivity(\`❌ \${service} failed: \${result.error}\`);
                    }
                } catch (error) {
                    logActivity(\`❌ \${service} failed: \${error.message}\`);
                }
            }
            showNotification('Bulk stop completed', 'success');
            setTimeout(refreshStatus, 2000);
        }
        
        async function executeBulkRestart() {
            showNotification('Restarting all services...', 'info');
            await executeBulkStop();
            await new Promise(resolve => setTimeout(resolve, 2000)); // Wait 2 seconds
            await executeBulkStart();
            showNotification('Bulk restart completed', 'success');
        }
        
        // Refresh service status
        async function refreshStatus() {
            try {
                const response = await fetch('/api/status');
                const data = await response.json();
                
                updateServiceStatus(data.services);
                updateDocumentationStats(data.documentation);
                updateLastUpdated();
                
            } catch (error) {
                console.error('Failed to refresh status:', error);
                logActivity(\`❌ Status refresh failed: \${error.message}\`);
            }
        }
        
        // Update service status indicators
        function updateServiceStatus(services) {
            for (const [serviceName, serviceData] of Object.entries(services)) {
                const statusElement = document.getElementById(\`status-\${serviceName}\`);
                const urlElement = document.getElementById(\`url-\${serviceName}\`);
                
                if (statusElement) {
                    statusElement.className = \`status-indicator status-\${serviceData.status}\`;
                }
                
                if (urlElement && serviceData.url) {
                    urlElement.textContent = serviceData.url;
                    urlElement.href = serviceData.url;
                }
            }
        }
        
        // Update documentation stats
        function updateDocumentationStats(docStats) {
            if (docStats) {
                document.getElementById('stat-reference-files').textContent = docStats.referenceFiles || '-';
                document.getElementById('stat-tutorial-files').textContent = docStats.tutorialFiles || '-';
                document.getElementById('stat-rag-status').textContent = docStats.ragStatus === 'initialized' ? '✅' : '❌';
            }
        }
        
        // Update last updated timestamp
        function updateLastUpdated() {
            document.getElementById('lastUpdated').textContent = \`Last updated: \${new Date().toLocaleTimeString()}\`;
        }
        
        // Show notification
        function showNotification(message, type) {
            const notification = document.getElementById('notification');
            notification.textContent = message;
            notification.className = \`notification \${type} show\`;
            
            setTimeout(() => {
                notification.classList.remove('show');
            }, 3000);
        }
        
        // Log activity
        function logActivity(message) {
            const timestamp = new Date().toLocaleTimeString();
            const logEntry = document.createElement('div');
            logEntry.textContent = \`[\${timestamp}] \${message}\`;
            activityLog.appendChild(logEntry);
            activityLog.scrollTop = activityLog.scrollHeight;
            
            // Keep only last 50 entries
            while (activityLog.children.length > 50) {
                activityLog.removeChild(activityLog.firstChild);
            }
        }
    </script>
</body>
</html>
    `
  }

  start() {
    this.app.listen(this.port, () => {
      console.log(`🎛️  App Control Panel started at http://localhost:${this.port}`)
      console.log(`   Project root: ${this.projectRoot}`)
      console.log(`   App control script: ${this.appControlScript}`)
    })
  }
}

export default AppControlPanel