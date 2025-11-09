#!/usr/bin/env node

import { Command } from 'commander'
import chalk from 'chalk'
import ora from 'ora'
import inquirer from 'inquirer'
import fs from 'fs-extra'
import path from 'path'
import { fileURLToPath } from 'url'
import { dirname } from 'path'
import { execSync } from 'child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const packageRoot = dirname(__dirname)

const program = new Command()

// CLI configuration
program
  .name('ai-dev-toolkit')
  .description('🚀 Complete AI development ecosystem for any project')
  .version('1.0.0')

// Initialize command
program
  .command('init')
  .description('Initialize AI development toolkit in current project')
  .option('-p, --path <path>', 'Target project path', process.cwd())
  .option('-y, --yes', 'Skip interactive prompts')
  .option('--rag-port <port>', 'RAG system port', '3001')
  .option('--mcp-port <port>', 'MCP server port', '3002')
  .option('--file-manager-port <port>', 'File manager port', '3003')
  .option('--control-panel-port <port>', 'Control panel port', '3004')
  .action(async (options) => {
    const spinner = ora('Initializing AI Development Toolkit').start()
    
    try {
      // Get project configuration
      let config = {
        projectPath: options.path,
        ragPort: options.ragPort,
        mcpPort: options.mcpPort,
        fileManagerPort: options.fileManagerPort,
        controlPanelPort: options.controlPanelPort,
        components: ['rag-system', 'mcp-server', 'file-manager', 'control-panel']
      }

      if (!options.yes) {
        spinner.stop()
        config = await promptForConfig(config)
        spinner.start('Deploying AI toolkit')
      }

      // Deploy toolkit
      await deployToolkit(config, spinner)
      
      spinner.succeed('🎉 AI Development Toolkit initialized successfully!')
      
      console.log('\n' + chalk.green('🚀 Quick Start:'))
      console.log('   ./ai-control.sh start')
      console.log('\n' + chalk.blue('🌐 Access Points:'))
      console.log(`   • RAG Search:     http://localhost:${config.ragPort}`)
      console.log(`   • File Manager:   http://localhost:${config.fileManagerPort}`)
      console.log(`   • Control Panel:  http://localhost:${config.controlPanelPort}`)
      console.log(`   • MCP Server:     http://localhost:${config.mcpPort}`)
      console.log('\n' + chalk.yellow('📖 Usage Guide: ai-dev-toolkit/USAGE.md'))
      
    } catch (error) {
      spinner.fail('Failed to initialize toolkit')
      console.error(chalk.red(error.message))
      process.exit(1)
    }
  })

// Start command
program
  .command('start')
  .description('Start all AI toolkit services')
  .option('-p, --path <path>', 'Project path', process.cwd())
  .action(async (options) => {
    const spinner = ora('Starting AI Development Toolkit services').start()
    
    try {
      const controlScript = path.join(options.path, 'ai-control.sh')
      if (!fs.existsSync(controlScript)) {
        throw new Error('AI toolkit not initialized. Run: ai-dev-toolkit init')
      }
      
      execSync(`${controlScript} start`, { cwd: options.path, stdio: 'pipe' })
      spinner.succeed('All services started successfully!')
      
      console.log('\n' + chalk.green('🌐 Services running:'))
      console.log('   • RAG System: http://localhost:3001')
      console.log('   • File Manager: http://localhost:3003')
      console.log('   • Control Panel: http://localhost:3004')
      
    } catch (error) {
      spinner.fail('Failed to start services')
      console.error(chalk.red(error.message))
      process.exit(1)
    }
  })

// Stop command
program
  .command('stop')
  .description('Stop all AI toolkit services')
  .option('-p, --path <path>', 'Project path', process.cwd())
  .action(async (options) => {
    const spinner = ora('Stopping AI Development Toolkit services').start()
    
    try {
      const controlScript = path.join(options.path, 'ai-control.sh')
      if (!fs.existsSync(controlScript)) {
        throw new Error('AI toolkit not initialized')
      }
      
      execSync(`${controlScript} stop`, { cwd: options.path, stdio: 'pipe' })
      spinner.succeed('All services stopped successfully!')
      
    } catch (error) {
      spinner.fail('Failed to stop services')
      console.error(chalk.red(error.message))
    }
  })

// Status command
program
  .command('status')
  .description('Check AI toolkit service status')
  .option('-p, --path <path>', 'Project path', process.cwd())
  .action(async (options) => {
    try {
      const controlScript = path.join(options.path, 'ai-control.sh')
      if (!fs.existsSync(controlScript)) {
        console.log(chalk.red('❌ AI toolkit not initialized'))
        console.log(chalk.yellow('Run: ai-dev-toolkit init'))
        return
      }
      
      console.log(chalk.blue('🔍 Checking service status...'))
      const output = execSync(`${controlScript} status`, { cwd: options.path, encoding: 'utf8' })
      console.log(output)
      
    } catch (error) {
      console.error(chalk.red('Failed to check status'))
      console.error(error.message)
    }
  })

// Update command
program
  .command('update')
  .description('Update AI toolkit to latest version')
  .option('-p, --path <path>', 'Project path', process.cwd())
  .action(async (options) => {
    const spinner = ora('Updating AI Development Toolkit').start()
    
    try {
      // Re-deploy latest version (preserving configs)
      spinner.text = 'Backing up configuration...'
      await backupConfig(options.path)
      
      spinner.text = 'Downloading latest version...'
      await deployToolkit({ projectPath: options.path }, spinner, true)
      
      spinner.text = 'Restoring configuration...'
      await restoreConfig(options.path)
      
      spinner.succeed('AI toolkit updated successfully!')
      
    } catch (error) {
      spinner.fail('Failed to update toolkit')
      console.error(chalk.red(error.message))
    }
  })

// Helper functions
async function promptForConfig(defaultConfig) {
  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'projectPath',
      message: 'Project path:',
      default: defaultConfig.projectPath
    },
    {
      type: 'checkbox',
      name: 'components',
      message: 'Select components to install:',
      choices: [
        { name: '🧠 RAG System (Semantic Search)', value: 'rag-system', checked: true },
        { name: '🤖 MCP Server (AI Agent Integration)', value: 'mcp-server', checked: true },
        { name: '📁 File Manager (Documentation Upload)', value: 'file-manager', checked: true },
        { name: '🎛️ Control Panel (Service Management)', value: 'control-panel', checked: true }
      ]
    },
    {
      type: 'input',
      name: 'ragPort',
      message: 'RAG system port:',
      default: defaultConfig.ragPort,
      when: (answers) => answers.components.includes('rag-system')
    },
    {
      type: 'input', 
      name: 'mcpPort',
      message: 'MCP server port:',
      default: defaultConfig.mcpPort,
      when: (answers) => answers.components.includes('mcp-server')
    }
  ])
  
  return { ...defaultConfig, ...answers }
}

async function deployToolkit(config, spinner, isUpdate = false) {
  const templatePath = path.join(packageRoot, 'templates')
  const deployScript = path.join(templatePath, 'scripts', 'deploy.sh')
  
  if (!fs.existsSync(deployScript)) {
    throw new Error('Template files not found. Please reinstall the package.')
  }
  
  // Set environment variables for deployment
  process.env.RAG_PORT = config.ragPort
  process.env.MCP_PORT = config.mcpPort
  process.env.FILE_MANAGER_PORT = config.fileManagerPort
  process.env.CONTROL_PANEL_PORT = config.controlPanelPort
  
  // Execute deployment script
  execSync(`bash "${deployScript}" "${config.projectPath}"`, {
    cwd: templatePath,
    stdio: 'pipe'
  })
}

async function backupConfig(projectPath) {
  const toolkitPath = path.join(projectPath, 'ai-dev-toolkit')
  const backupPath = path.join(projectPath, '.ai-toolkit-backup')
  
  if (fs.existsSync(toolkitPath)) {
    await fs.copy(path.join(toolkitPath, '.env'), path.join(backupPath, '.env'))
    await fs.copy(path.join(toolkitPath, 'configs'), path.join(backupPath, 'configs'))
  }
}

async function restoreConfig(projectPath) {
  const toolkitPath = path.join(projectPath, 'ai-dev-toolkit')
  const backupPath = path.join(projectPath, '.ai-toolkit-backup')
  
  if (fs.existsSync(backupPath)) {
    await fs.copy(path.join(backupPath, '.env'), path.join(toolkitPath, '.env'))
    await fs.copy(path.join(backupPath, 'configs'), path.join(toolkitPath, 'configs'))
    await fs.remove(backupPath)
  }
}

// Parse command line arguments
program.parse()

// Show help if no command provided
if (!process.argv.slice(2).length) {
  console.log(chalk.blue('🚀 AI Development Toolkit'))
  console.log(chalk.gray('Complete AI development ecosystem for any project\n'))
  program.outputHelp()
  console.log('\n' + chalk.green('Quick Start:'))
  console.log('  ai-dev-toolkit init     # Initialize in current project')
  console.log('  ai-dev-toolkit start    # Start all services')
  console.log('  ai-dev-toolkit status   # Check service status')
}