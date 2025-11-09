import express from 'express'
import multer from 'multer'
import fs from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'
import { getRAGStats, reindexDocuments, validateDocumentFile, getCategoryFromPath } from './file-manager-helpers.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

/**
 * RAG File Manager - Web UI for managing RAG documentation
 * Provides upload, move, organize, and re-index functionality
 */
class RAGFileManager {
  constructor() {
    this.app = express()
    this.port = process.env.RAG_FILE_MANAGER_PORT || 3002
    this.docsPath = path.join(__dirname, '..', '..', 'docs-reference')
    this.uploadsPath = path.join(__dirname, '..', 'uploads')
    
    this.setupMulter()
    this.setupMiddleware()
    this.setupRoutes()
  }
  
  setupMulter() {
    // File upload configuration
    const upload = multer({
      storage: multer.memoryStorage(),
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
      },
      fileFilter: (req, file, cb) => {
        // Accept common documentation formats
        const allowedTypes = [
          'text/markdown',
          'text/plain',
          'text/html',
          'application/javascript',
          'application/json',
          'application/pdf'
        ]
        
        const allowedExtensions = ['.md', '.txt', '.html', '.js', '.ts', '.json', '.pdf', '.yml', '.yaml']
        const ext = path.extname(file.originalname).toLowerCase()
        
        if (allowedTypes.includes(file.mimetype) || allowedExtensions.includes(ext)) {
          cb(null, true)
        } else {
          cb(new Error(`File type not allowed: ${file.originalname}`), false)
        }
      }
    })
    
    this.upload = upload.array('files', 10)
  }

  async setupMiddleware() {
    // Ensure directories exist
    await this.ensureDirectories()
    
    // Static files
    this.app.use('/static', express.static(path.join(__dirname, 'public')))
    
    // JSON parsing
    this.app.use(express.json())
    this.app.use(express.urlencoded({ extended: true }))
  }

  async ensureDirectories() {
    const dirs = [
      this.docsPath,
      this.uploadsPath,
      path.join(this.docsPath, 'jointjs'),
      path.join(this.docsPath, 'azure'),
      path.join(this.docsPath, 'bicep'),
      path.join(this.docsPath, 'general')
    ]
    
    for (const dir of dirs) {
      try {
        await fs.access(dir)
      } catch {
        await fs.mkdir(dir, { recursive: true })
      }
    }
  }

  setupRoutes() {
    // Main UI
    this.app.get('/', (req, res) => {
      res.send(this.getMainHTML())
    })

    // Get directory structure
    this.app.get('/api/structure', async (req, res) => {
      try {
        const structure = await this.getDirectoryStructure()
        res.json(structure)
      } catch (error) {
        res.status(500).json({ error: error.message })
      }
    })

    // Upload files
    this.app.post('/api/upload', this.upload, async (req, res) => {
      try {
        const { category = 'general' } = req.body
        const results = []

        for (const file of req.files) {
          const targetDir = path.join(this.docsPath, category)
          const targetPath = path.join(targetDir, file.originalname)
          
          // Write file from memory buffer to target directory
          await fs.mkdir(targetDir, { recursive: true })
          await fs.writeFile(targetPath, file.buffer)
          
          results.push({
            originalName: file.originalname,
            category,
            path: targetPath,
            size: file.size
          })
        }

        res.json({ success: true, files: results })
      } catch (error) {
        res.status(500).json({ error: error.message })
      }
    })

    // Move files between categories
    this.app.post('/api/move', async (req, res) => {
      try {
        const { fromPath, toCategory, fileName } = req.body
        
        const targetDir = path.join(this.docsPath, toCategory)
        const targetPath = path.join(targetDir, fileName)
        
        await fs.rename(fromPath, targetPath)
        
        res.json({ 
          success: true, 
          newPath: targetPath,
          message: `Moved ${fileName} to ${toCategory}` 
        })
      } catch (error) {
        res.status(500).json({ error: error.message })
      }
    })

    // Delete files
    this.app.delete('/api/files', async (req, res) => {
      try {
        const { filePath } = req.body
        
        // Security check - ensure file is within docs directory
        const resolvedPath = path.resolve(filePath)
        const resolvedDocsPath = path.resolve(this.docsPath)
        
        if (!resolvedPath.startsWith(resolvedDocsPath)) {
          return res.status(403).json({ error: 'Access denied' })
        }
        
        await fs.unlink(filePath)
        res.json({ success: true, message: 'File deleted' })
      } catch (error) {
        res.status(500).json({ error: error.message })
      }
    })

    // Create new directory
    this.app.post('/api/directories', async (req, res) => {
      try {
        const { name, parentCategory = '' } = req.body
        
        const dirPath = path.join(this.docsPath, parentCategory, name)
        await fs.mkdir(dirPath, { recursive: true })
        
        res.json({ 
          success: true, 
          path: dirPath,
          message: `Directory ${name} created` 
        })
      } catch (error) {
        res.status(500).json({ error: error.message })
      }
    })

    // Trigger re-indexing
    this.app.post('/api/reindex', async (req, res) => {
      try {        
        res.json({ 
          success: true, 
          message: 'Re-indexing started...',
          timestamp: new Date().toISOString()
        })
        
        // Run re-indexing in background
        await reindexDocuments()
          .then(() => console.log('✅ Re-indexing completed'))
          .catch(err => console.error('❌ Re-indexing failed:', err))
        
      } catch (error) {
        res.status(500).json({ error: error.message })
      }
    })

    // Get RAG statistics
    this.app.get('/api/stats', async (req, res) => {
      try {
        const stats = await getRAGStats()
        res.json(stats)
      } catch (error) {
        res.status(500).json({ error: error.message })
      }
    })
  }

  async getDirectoryStructure() {
    const structure = {
      name: 'docs-reference',
      type: 'directory',
      children: []
    }

    const categories = await fs.readdir(this.docsPath)
    
    for (const category of categories) {
      const categoryPath = path.join(this.docsPath, category)
      const stat = await fs.stat(categoryPath)
      
      if (stat.isDirectory()) {
        const categoryNode = {
          name: category,
          type: 'directory',
          path: categoryPath,
          children: []
        }
        
        const files = await fs.readdir(categoryPath)
        for (const file of files) {
          const filePath = path.join(categoryPath, file)
          const fileStat = await fs.stat(filePath)
          
          categoryNode.children.push({
            name: file,
            type: fileStat.isDirectory() ? 'directory' : 'file',
            path: filePath,
            size: fileStat.size,
            modified: fileStat.mtime
          })
        }
        
        structure.children.push(categoryNode)
      }
    }
    
    return structure
  }

  getMainHTML() {
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>RAG File Manager</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #f5f5f5;
            color: #333;
        }
        .header {
            background: #0078d4;
            color: white;
            padding: 1rem;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .container { max-width: 1200px; margin: 0 auto; padding: 2rem; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; }
        .card {
            background: white;
            border-radius: 8px;
            padding: 1.5rem;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        .card h2 { margin-bottom: 1rem; color: #0078d4; }
        .upload-zone {
            border: 2px dashed #ccc;
            border-radius: 8px;
            padding: 2rem;
            text-align: center;
            cursor: pointer;
            transition: all 0.3s ease;
        }
        .upload-zone:hover { border-color: #0078d4; background: #f8f9fa; }
        .upload-zone.dragover { border-color: #0078d4; background: #e3f2fd; }
        .file-tree { 
            max-height: 400px; 
            overflow-y: auto; 
            border: 1px solid #e1e1e1; 
            border-radius: 4px; 
            padding: 1rem; 
        }
        .file-item, .dir-item {
            padding: 0.5rem;
            margin: 0.25rem 0;
            border-radius: 4px;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .file-item:hover, .dir-item:hover { background: #f8f9fa; }
        .dir-item { font-weight: 600; color: #0078d4; }
        .file-item { padding-left: 2rem; }
        .btn {
            background: #0078d4;
            color: white;
            border: none;
            padding: 0.5rem 1rem;
            border-radius: 4px;
            cursor: pointer;
            font-size: 0.9rem;
        }
        .btn:hover { background: #106ebe; }
        .btn-danger { background: #dc3545; }
        .btn-danger:hover { background: #c82333; }
        .btn-success { background: #28a745; }
        .btn-success:hover { background: #218838; }
        .stats {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 1rem;
            margin-bottom: 2rem;
        }
        .stat-card {
            background: white;
            padding: 1rem;
            border-radius: 8px;
            text-align: center;
            box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }
        .stat-number { font-size: 2rem; font-weight: bold; color: #0078d4; }
        .stat-label { color: #666; font-size: 0.9rem; }
        .category-select {
            padding: 0.5rem;
            border: 1px solid #ccc;
            border-radius: 4px;
            margin-bottom: 1rem;
            width: 100%;
        }
        .progress {
            width: 100%;
            height: 4px;
            background: #e1e1e1;
            border-radius: 2px;
            overflow: hidden;
            margin: 1rem 0;
        }
        .progress-bar {
            height: 100%;
            background: #0078d4;
            width: 0%;
            transition: width 0.3s ease;
        }
        .hidden { display: none; }
    </style>
</head>
<body>
    <div class="header">
        <div class="container">
            <h1>🔍 RAG File Manager</h1>
            <p>Manage your knowledge base documentation</p>
        </div>
    </div>
    
    <div class="container">
        <div class="stats" id="stats">
            <!-- Stats will be loaded here -->
        </div>
        
        <div class="grid">
            <div class="card">
                <h2>📤 Upload Files</h2>
                
                <select class="category-select" id="uploadCategory">
                    <option value="general">General</option>
                    <option value="jointjs">JointJS</option>
                    <option value="azure">Azure</option>
                    <option value="bicep">Bicep</option>
                </select>
                
                <div class="upload-zone" id="uploadZone">
                    <p>📁 Drag & drop files here or click to browse</p>
                    <p style="color: #666; margin-top: 0.5rem;">
                        Supported: .md, .html, .js, .ts, .json, .pdf, .txt, .yml
                    </p>
                </div>
                
                <input type="file" id="fileInput" multiple accept=".md,.html,.js,.ts,.json,.pdf,.txt,.yml,.yaml" class="hidden">
                
                <div class="progress hidden" id="uploadProgress">
                    <div class="progress-bar" id="uploadProgressBar"></div>
                </div>
                
                <div style="margin-top: 1rem;">
                    <button class="btn btn-success" onclick="reindexDocs()">
                        🔄 Re-index Documentation
                    </button>
                </div>
            </div>
            
            <div class="card">
                <h2>📂 File Structure</h2>
                <div class="file-tree" id="fileTree">
                    Loading...
                </div>
            </div>
        </div>
    </div>

    <script>
        // Global state
        let fileStructure = null;

        // Initialize
        document.addEventListener('DOMContentLoaded', function() {
            setupUploadZone();
            loadStats();
            loadFileStructure();
        });

        function setupUploadZone() {
            const uploadZone = document.getElementById('uploadZone');
            const fileInput = document.getElementById('fileInput');

            uploadZone.addEventListener('click', () => fileInput.click());

            uploadZone.addEventListener('dragover', (e) => {
                e.preventDefault();
                uploadZone.classList.add('dragover');
            });

            uploadZone.addEventListener('dragleave', () => {
                uploadZone.classList.remove('dragover');
            });

            uploadZone.addEventListener('drop', (e) => {
                e.preventDefault();
                uploadZone.classList.remove('dragover');
                handleFiles(e.dataTransfer.files);
            });

            fileInput.addEventListener('change', (e) => {
                handleFiles(e.target.files);
            });
        }

        async function handleFiles(files) {
            const category = document.getElementById('uploadCategory').value;
            const formData = new FormData();
            
            for (let file of files) {
                formData.append('files', file);
            }
            formData.append('category', category);

            showProgress();

            try {
                const response = await fetch('/api/upload', {
                    method: 'POST',
                    body: formData
                });

                const result = await response.json();
                
                if (result.success) {
                    alert(\`Successfully uploaded \${result.files.length} files!\`);
                    loadFileStructure();
                    loadStats();
                } else {
                    alert('Upload failed: ' + result.error);
                }
            } catch (error) {
                alert('Upload error: ' + error.message);
            }

            hideProgress();
        }

        async function loadStats() {
            try {
                const response = await fetch('/api/stats');
                const stats = await response.json();
                
                document.getElementById('stats').innerHTML = \`
                    <div class="stat-card">
                        <div class="stat-number">\${stats.documents || 0}</div>
                        <div class="stat-label">Documents</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-number">\${stats.files || 0}</div>
                        <div class="stat-label">Files</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-number">\${stats.categories?.length || 0}</div>
                        <div class="stat-label">Categories</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-number">\${Math.round((stats.fileTypes?.md || 0) / (stats.files || 1) * 100)}%</div>
                        <div class="stat-label">Markdown</div>
                    </div>
                \`;
            } catch (error) {
                console.error('Failed to load stats:', error);
            }
        }

        async function loadFileStructure() {
            try {
                const response = await fetch('/api/structure');
                fileStructure = await response.json();
                renderFileTree();
            } catch (error) {
                console.error('Failed to load file structure:', error);
            }
        }

        function renderFileTree() {
            const container = document.getElementById('fileTree');
            container.innerHTML = '';

            function renderNode(node, level = 0) {
                const div = document.createElement('div');
                
                if (node.type === 'directory') {
                    div.className = 'dir-item';
                    div.innerHTML = \`
                        <span>📁 \${node.name}</span>
                        <span>\${node.children?.length || 0} items</span>
                    \`;
                    container.appendChild(div);
                    
                    if (node.children) {
                        node.children.forEach(child => renderNode(child, level + 1));
                    }
                } else {
                    div.className = 'file-item';
                    div.innerHTML = \`
                        <span>📄 \${node.name}</span>
                        <button class="btn btn-danger" onclick="deleteFile('\${node.path}', '\${node.name}')">
                            Delete
                        </button>
                    \`;
                    container.appendChild(div);
                }
            }

            if (fileStructure.children) {
                fileStructure.children.forEach(child => renderNode(child));
            }
        }

        async function deleteFile(filePath, fileName) {
            if (!confirm(\`Delete \${fileName}?\`)) return;

            try {
                const response = await fetch('/api/files', {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ filePath })
                });

                const result = await response.json();
                
                if (result.success) {
                    loadFileStructure();
                    loadStats();
                } else {
                    alert('Delete failed: ' + result.error);
                }
            } catch (error) {
                alert('Delete error: ' + error.message);
            }
        }

        async function reindexDocs() {
            if (!confirm('Re-index all documentation? This may take a few moments.')) return;

            try {
                const response = await fetch('/api/reindex', { method: 'POST' });
                const result = await response.json();
                
                if (result.success) {
                    alert('Re-indexing started! Check console for progress.');
                    setTimeout(loadStats, 5000); // Refresh stats after delay
                } else {
                    alert('Re-index failed: ' + result.error);
                }
            } catch (error) {
                alert('Re-index error: ' + error.message);
            }
        }

        function showProgress() {
            document.getElementById('uploadProgress').classList.remove('hidden');
            document.getElementById('uploadProgressBar').style.width = '50%';
        }

        function hideProgress() {
            setTimeout(() => {
                document.getElementById('uploadProgress').classList.add('hidden');
                document.getElementById('uploadProgressBar').style.width = '0%';
            }, 1000);
        }
    </script>
</body>
</html>
    `
  }

  start() {
    this.app.listen(this.port, () => {
      console.log(`🔍 RAG File Manager running on http://localhost:${this.port}`)
      console.log(`📁 Managing docs at: ${this.docsPath}`)
    })
  }
}

export default RAGFileManager