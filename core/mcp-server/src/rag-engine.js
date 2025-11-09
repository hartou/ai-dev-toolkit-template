import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'

/**
 * RAG Engine - Core semantic search and knowledge retrieval functionality
 * Provides unified interface for AI agent interactions
 */
export class RAGEngine {
  constructor() {
    this.dbPath = path.join(process.cwd(), '..', 'rag-system', 'db', 'rag.db')
    this.db = null
    this.init()
  }

  init() {
    try {
      this.db = new Database(this.dbPath)
      this.db.pragma('journal_mode = WAL')
      
      // Test database connection
      const result = this.db.prepare('SELECT COUNT(*) as count FROM documents').get()
      console.error(`📊 Connected to RAG database with ${result.count} documents`)
    } catch (error) {
      console.error('❌ Failed to connect to RAG database:', error.message)
      throw error
    }
  }

  /**
   * Semantic search across all documentation
   */
  async search(query, options = {}) {
    const {
      categories = null,
      includeCode = true,
      limit = 5,
      threshold = 0.1
    } = options

    try {
      // First try similarity search with embeddings
      const results = await this.similaritySearch(query, {
        categories,
        includeCode,
        limit: limit * 2, // Get more for filtering
        threshold
      })

      // Fallback to text search if no good results
      if (results.length === 0 || results[0]?.score < threshold) {
        console.error('🔄 Falling back to text search')
        return await this.textSearch(query, { categories, includeCode, limit })
      }

      return results.slice(0, limit)
    } catch (error) {
      console.error('❌ Search error:', error.message)
      return await this.textSearch(query, { categories, includeCode, limit })
    }
  }

  /**
   * Vector similarity search using embeddings
   */
  async similaritySearch(query, options = {}) {
    const { categories, includeCode, limit, threshold } = options
    
    try {
      // Check schema capabilities
      const tableInfo = this.db.prepare('PRAGMA table_info(documents)').all()
      const hasIsCode = tableInfo.some(col => col.name === 'is_code')
      const hasCategory = tableInfo.some(col => col.name === 'category')
      const hasLanguage = tableInfo.some(col => col.name === 'language')
      const hasMetadata = tableInfo.some(col => col.name === 'metadata')
      
      // Get query embedding (simplified - in practice would use same embedding model)
      const queryTokens = this.tokenizeQuery(query)
      
      let sql = `
        SELECT 
          d.id, d.title, d.content, d.file_path as filePath`
      
      // Add optional columns if they exist
      if (hasMetadata) sql += `, d.metadata`
      if (hasIsCode) sql += `, d.is_code as isCode`
      if (hasLanguage) sql += `, d.language`
      if (hasCategory) sql += `, d.category`
      
      sql += `, d.chunk_index as chunkIndex,
          COALESCE(e.similarity_score, 0) as score
        FROM documents d
        LEFT JOIN (
          SELECT document_id, 
                 ${this.calculateSimilarity(queryTokens)} as similarity_score
          FROM embeddings
        ) e ON d.id = e.document_id
      `

      const params = []
      const conditions = []

      if (categories && categories.length > 0 && hasCategory) {
        conditions.push(`d.category IN (${categories.map(() => '?').join(',')})`)
        params.push(...categories)
      }

      if (!includeCode && hasIsCode) {
        conditions.push('d.is_code = 0')
      }

      if (conditions.length > 0) {
        sql += ` WHERE ${conditions.join(' AND ')}`
      }

      sql += ` 
        ORDER BY score DESC, d.title ASC
        LIMIT ?
      `
      params.push(limit)

      const results = this.db.prepare(sql).all(...params)
      
      return results
        .filter(r => r.score >= threshold)
        .map(this.processResult.bind(this))
    } catch (error) {
      console.error('❌ Similarity search failed:', error.message)
      throw error
    }
  }

  /**
   * Text-based search fallback
   */
  async textSearch(query, options = {}) {
    const { categories, includeCode, limit } = options
    
    const searchTerms = query.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(term => term.length > 2)
    
    if (searchTerms.length === 0) {
      return []
    }

    // Check schema capabilities
    const tableInfo = this.db.prepare('PRAGMA table_info(documents)').all()
    const hasIsCode = tableInfo.some(col => col.name === 'is_code')
    const hasCategory = tableInfo.some(col => col.name === 'category')
    const hasLanguage = tableInfo.some(col => col.name === 'language')
    const hasMetadata = tableInfo.some(col => col.name === 'metadata')

    let sql = `
      SELECT 
        d.id, d.title, d.content, d.file_path as filePath`
        
    // Add optional columns if they exist
    if (hasMetadata) sql += `, d.metadata`
    if (hasIsCode) sql += `, d.is_code as isCode`
    if (hasLanguage) sql += `, d.language`
    if (hasCategory) sql += `, d.category`
    
    sql += `, d.chunk_index as chunkIndex,
        (${this.buildTextSearchScore(searchTerms)}) as score
      FROM documents d
    `

    const params = []
    const conditions = []

    // Add text search condition
    const searchConditions = searchTerms.map(() => 
      '(LOWER(d.title) LIKE ? OR LOWER(d.content) LIKE ?)'
    ).join(' OR ')
    
    if (searchConditions) {
      conditions.push(`(${searchConditions})`)
      searchTerms.forEach(term => {
        params.push(`%${term}%`, `%${term}%`)
      })
    }

    if (categories && categories.length > 0 && hasCategory) {
      conditions.push(`d.category IN (${categories.map(() => '?').join(',')})`)
      params.push(...categories)
    }

    if (!includeCode && hasIsCode) {
      conditions.push('d.is_code = 0')
    }

    if (conditions.length > 0) {
      sql += ` WHERE ${conditions.join(' AND ')}`
    }

    sql += ` 
      HAVING score > 0
      ORDER BY score DESC, d.title ASC 
      LIMIT ?
    `
    params.push(limit)

    try {
      const results = this.db.prepare(sql).all(...params)
      return results.map(this.processResult.bind(this))
    } catch (error) {
      console.error('❌ Text search failed:', error.message)
      return []
    }
  }

  /**
   * Search for code examples specifically
   */
  async searchExamples(topic, options = {}) {
    const { language, complexity } = options
    
    let sql = `
      SELECT 
        d.id, d.title, d.content, d.file_path as filePath,
        d.metadata, d.language, d.category,
        ${this.buildExampleSearchScore(topic)} as score
      FROM documents d
      WHERE d.is_code = 1
    `

    const params = []
    const conditions = []

    if (language) {
      conditions.push('d.language = ?')
      params.push(language)
    }

    if (complexity && complexity !== 'all') {
      conditions.push("JSON_EXTRACT(d.metadata, '$.complexity') = ?")
      params.push(complexity)
    }

    if (conditions.length > 0) {
      sql += ` AND ${conditions.join(' AND ')}`
    }

    sql += `
      HAVING score > 0
      ORDER BY score DESC
      LIMIT 10
    `

    try {
      const results = this.db.prepare(sql).all(...params)
      return results.map(result => ({
        title: result.title,
        content: result.content,
        language: result.language,
        filePath: result.filePath,
        description: this.extractDescription(result.metadata),
        score: result.score
      }))
    } catch (error) {
      console.error('❌ Example search failed:', error.message)
      return []
    }
  }

  /**
   * Suggest architectural patterns
   */
  async suggestPatterns(context, options = {}) {
    const { domain, serviceType } = options
    
    let sql = `
      SELECT 
        d.title, d.content, d.file_path as filePath,
        d.metadata, d.category, d.language,
        ${this.buildPatternSearchScore(context, domain, serviceType)} as score
      FROM documents d
    `

    const conditions = ['d.is_code = 0'] // Focus on documentation
    const params = []

    if (domain) {
      conditions.push('d.category = ?')
      params.push(domain)
    }

    // Look for pattern-related content
    conditions.push(`(
      LOWER(d.title) LIKE '%pattern%' OR 
      LOWER(d.title) LIKE '%best practice%' OR
      LOWER(d.title) LIKE '%architecture%' OR
      LOWER(d.content) LIKE '%pattern%'
    )`)

    sql += ` WHERE ${conditions.join(' AND ')}`
    sql += ` HAVING score > 0 ORDER BY score DESC LIMIT 5`

    try {
      const results = this.db.prepare(sql).all(...params)
      
      return results.map(result => {
        const metadata = this.parseMetadata(result.metadata)
        return {
          title: result.title,
          domain: result.category,
          description: this.extractPatternDescription(result.content),
          example: this.extractCodeExample(result.content),
          language: result.language,
          complexity: metadata?.complexity,
          benefits: this.extractBenefits(result.content),
          score: result.score
        }
      })
    } catch (error) {
      console.error('❌ Pattern search failed:', error.message)
      return []
    }
  }

  /**
   * Validate implementation approach against best practices
   */
  async validateApproach(approach, domain, context) {
    try {
      // Find relevant best practices
      const practices = await this.search(`${domain} best practices`, {
        categories: [domain],
        includeCode: true,
        limit: 5
      })

      // Find similar implementations
      const examples = await this.search(`${approach} ${domain}`, {
        categories: [domain],
        includeCode: true,
        limit: 3
      })

      // Analyze approach
      const analysis = this.analyzeApproach(approach, practices, examples)

      return {
        isValid: analysis.score > 0.6,
        confidence: analysis.score,
        issues: analysis.issues,
        suggestions: analysis.suggestions,
        references: practices.slice(0, 2).map(p => ({
          title: p.title,
          source: path.basename(p.filePath)
        }))
      }
    } catch (error) {
      console.error('❌ Validation failed:', error.message)
      return {
        isValid: false,
        confidence: 0,
        issues: ['Unable to validate approach - database error'],
        suggestions: ['Manually review implementation against documentation'],
        references: []
      }
    }
  }

  /**
   * Get knowledge base statistics
   */
  async getStats() {
    try {
      // Check if we have the new schema or legacy schema
      const tableInfo = this.db.prepare('PRAGMA table_info(documents)').all()
      const hasIsCode = tableInfo.some(col => col.name === 'is_code')
      const hasCategory = tableInfo.some(col => col.name === 'category')
      const hasLanguage = tableInfo.some(col => col.name === 'language')

      let statsQuery = `
        SELECT 
          COUNT(*) as documents,
          COUNT(DISTINCT file_path) as files
      `
      
      if (hasIsCode) {
        statsQuery += `,
          SUM(CASE WHEN is_code = 1 THEN 1 ELSE 0 END) as codeExamples,
          SUM(CASE WHEN is_code = 0 THEN 1 ELSE 0 END) as textDocuments`
      } else {
        // Legacy schema - detect code files by extension
        statsQuery += `,
          SUM(CASE WHEN file_path LIKE '%.js' OR file_path LIKE '%.ts' OR file_path LIKE '%.html' THEN 1 ELSE 0 END) as codeExamples,
          SUM(CASE WHEN file_path LIKE '%.md' OR file_path LIKE '%.txt' THEN 1 ELSE 0 END) as textDocuments`
      }
      
      statsQuery += ` FROM documents`

      const stats = this.db.prepare(statsQuery).get()

      let categories = []
      if (hasCategory) {
        categories = this.db.prepare(`
          SELECT DISTINCT category 
          FROM documents 
          WHERE category IS NOT NULL
          ORDER BY category
        `).all().map(r => r.category)
      } else {
        // Infer categories from file paths
        categories = ['jointjs', 'azure', 'bicep'] // Default categories
      }

      const fileTypes = this.db.prepare(`
        SELECT 
          CASE 
            WHEN INSTR(file_path, '.') > 0 
            THEN SUBSTR(file_path, INSTR(file_path, '.') + 1) 
            ELSE 'unknown' 
          END as extension,
          COUNT(*) as count
        FROM documents
        WHERE INSTR(file_path, '.') > 0
        GROUP BY extension
        ORDER BY count DESC
      `).all().reduce((acc, row) => {
        acc[row.extension] = row.count
        return acc
      }, {})

      const embeddings = this.db.prepare(`
        SELECT COUNT(*) as count FROM embeddings
      `).get()

      return {
        documents: stats.documents,
        embeddings: embeddings.count,
        files: stats.files,
        categories,
        codeExamples: stats.codeExamples || 0,
        textDocuments: stats.textDocuments || 0,
        fileTypes,
        lastIndexed: this.getLastIndexed()
      }
    } catch (error) {
      console.error('❌ Stats query failed:', error.message)
      return {
        documents: 0,
        embeddings: 0,
        files: 0,
        categories: [],
        codeExamples: 0,
        textDocuments: 0,
        fileTypes: {},
        lastIndexed: null
      }
    }
  }

  /**
   * Helper methods for search scoring
   */
  tokenizeQuery(query) {
    return query.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(term => term.length > 2)
  }

  calculateSimilarity(queryTokens) {
    // Simplified similarity calculation
    const tokenChecks = queryTokens.map(token => 
      `CASE WHEN LOWER(embedding_text) LIKE '%${token}%' THEN 1 ELSE 0 END`
    ).join(' + ')
    
    return `(${tokenChecks}) / ${Math.max(queryTokens.length, 1)}.0`
  }

  buildTextSearchScore(searchTerms) {
    const titleBoost = 2.0
    const contentBoost = 1.0
    
    const scoreElements = searchTerms.map(term => `
      (CASE WHEN LOWER(d.title) LIKE '%${term}%' THEN ${titleBoost} ELSE 0 END +
       CASE WHEN LOWER(d.content) LIKE '%${term}%' THEN ${contentBoost} ELSE 0 END)
    `).join(' + ')
    
    return scoreElements || '0'
  }

  buildExampleSearchScore(topic) {
    const topicTerms = this.tokenizeQuery(topic)
    const scoreElements = topicTerms.map(term => `
      (CASE WHEN LOWER(d.title) LIKE '%${term}%' THEN 2 ELSE 0 END +
       CASE WHEN LOWER(d.content) LIKE '%${term}%' THEN 1 ELSE 0 END)
    `).join(' + ')
    
    return scoreElements || '0'
  }

  buildPatternSearchScore(context, domain, serviceType) {
    const contextTerms = this.tokenizeQuery(context)
    let score = contextTerms.map(term => `
      (CASE WHEN LOWER(d.content) LIKE '%${term}%' THEN 1 ELSE 0 END)
    `).join(' + ')

    if (serviceType) {
      score += ` + (CASE WHEN LOWER(d.content) LIKE '%${serviceType.toLowerCase()}%' THEN 2 ELSE 0 END)`
    }

    return score || '0'
  }

  /**
   * Result processing helpers
   */
  processResult(result) {
    // Detect if it's a code file by extension if is_code column doesn't exist
    const isCodeFile = result.isCode !== undefined 
      ? Boolean(result.isCode)
      : /\.(js|ts|html|css|json|yaml|yml)$/i.test(result.filePath)
    
    return {
      id: result.id,
      title: result.title || 'Untitled',
      content: result.content,
      filePath: result.filePath,
      score: result.score || 0,
      isCode: isCodeFile,
      language: result.language || this.detectLanguageFromPath(result.filePath),
      category: result.category || this.detectCategoryFromPath(result.filePath),
      chunkIndex: result.chunkIndex,
      metadata: this.parseMetadata(result.metadata)
    }
  }

  detectLanguageFromPath(filePath) {
    if (!filePath) return null
    
    const ext = filePath.toLowerCase().split('.').pop()
    const languageMap = {
      'js': 'javascript',
      'ts': 'typescript', 
      'html': 'html',
      'css': 'css',
      'json': 'json',
      'md': 'markdown',
      'yml': 'yaml',
      'yaml': 'yaml'
    }
    return languageMap[ext] || null
  }

  detectCategoryFromPath(filePath) {
    if (!filePath) return 'other'
    
    const path = filePath.toLowerCase()
    if (path.includes('jointjs')) return 'jointjs'
    if (path.includes('azure')) return 'azure'
    if (path.includes('bicep')) return 'bicep'
    return 'other'
  }

  parseMetadata(metadataStr) {
    try {
      return metadataStr ? JSON.parse(metadataStr) : {}
    } catch {
      return {}
    }
  }

  extractDescription(metadataStr) {
    const metadata = this.parseMetadata(metadataStr)
    return metadata.description || ''
  }

  extractPatternDescription(content) {
    // Extract first paragraph or up to 200 chars
    const lines = content.split('\n').filter(line => line.trim())
    const firstParagraph = lines.find(line => 
      line.length > 50 && !line.startsWith('#') && !line.startsWith('```')
    )
    return firstParagraph?.substring(0, 200) || content.substring(0, 200)
  }

  extractCodeExample(content) {
    // Extract first code block
    const codeBlockMatch = content.match(/```[\w]*\n([\s\S]*?)```/)
    return codeBlockMatch ? codeBlockMatch[1].trim() : null
  }

  extractBenefits(content) {
    // Look for bullet points or numbered benefits
    const benefitLines = content.split('\n')
      .filter(line => line.match(/^[\s]*[-*+]\s+/) || line.match(/^\s*\d+\.\s+/))
      .map(line => line.replace(/^[\s]*[-*+]\s+/, '').replace(/^\s*\d+\.\s+/, ''))
      .slice(0, 3)
    
    return benefitLines.length > 0 ? benefitLines : []
  }

  analyzeApproach(approach, practices, examples) {
    // Simple heuristic analysis
    let score = 0.5 // Base score
    const issues = []
    const suggestions = []

    // Check if approach mentions best practices
    const practiceKeywords = ['best practice', 'pattern', 'recommended', 'should']
    const hasGoodPractices = practiceKeywords.some(keyword => 
      approach.toLowerCase().includes(keyword)
    )
    
    if (hasGoodPractices) {
      score += 0.2
    }

    // Check if similar to examples
    if (examples.length > 0) {
      score += 0.2
    } else {
      issues.push('No similar implementation examples found')
      suggestions.push('Consider following documented patterns')
    }

    // Check for common anti-patterns
    const antiPatterns = ['any type', 'force push', 'direct commit', 'hardcoded']
    const hasAntiPatterns = antiPatterns.some(pattern =>
      approach.toLowerCase().includes(pattern)
    )

    if (hasAntiPatterns) {
      score -= 0.3
      issues.push('Contains potential anti-patterns')
      suggestions.push('Review approach against best practices')
    }

    return { score: Math.max(0, Math.min(1, score)), issues, suggestions }
  }

  getLastIndexed() {
    try {
      const stat = fs.statSync(this.dbPath)
      return stat.mtime.toISOString()
    } catch {
      return null
    }
  }

  /**
   * Cleanup
   */
  async close() {
    if (this.db) {
      this.db.close()
      console.error('🔌 RAG database connection closed')
    }
  }
}