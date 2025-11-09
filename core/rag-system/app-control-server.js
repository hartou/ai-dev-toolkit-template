#!/usr/bin/env node

import AppControlPanel from './src/app-control-panel.js'

console.log('🚀 Starting App Control Panel...')
console.log('   Managing Azure Architecture Designer services')
console.log('')

const controlPanel = new AppControlPanel()
controlPanel.start()

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down App Control Panel...')
  process.exit(0)
})

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down App Control Panel...')
  process.exit(0)
})