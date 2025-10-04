#!/usr/bin/env node

const { exec } = require('child_process');
const { platform } = require('os');
const { spawnWithPathHandling, getPackageManagerCommand } = require('./utils/windows-path-helper');

console.log('🔄 Restarting development servers...');

// Kill existing Node processes with Windows-specific handling
const killCommand = platform() === 'win32' 
  ? 'taskkill /f /im node.exe 2>nul || echo No Node.js processes found' 
  : 'pkill -f node || echo No Node.js processes found';

exec(killCommand, { shell: platform() === 'win32' }, (error) => {
  if (error && !error.message.includes('not found') && !error.message.includes('No Node.js processes')) {
    console.log('⚠️  Some processes could not be terminated:', error.message);
  }
  
  console.log('🛑 Stopped existing processes');
  
  // Wait a moment then start servers
  setTimeout(() => {
    console.log('🚀 Starting API server...');
    
    const pnpmCmd = getPackageManagerCommand('pnpm');
    const apiServer = spawnWithPathHandling(pnpmCmd, ['run', 'dev:api'], {
      stdio: 'inherit',
      cwd: process.cwd()
    });
    
    // Start web server after a delay
    setTimeout(() => {
      console.log('🌐 Starting web server...');
      
      const webServer = spawnWithPathHandling(pnpmCmd, ['run', 'dev:web'], {
        stdio: 'inherit',
        cwd: process.cwd()
      });
      
      // Handle process cleanup with Windows-specific handling
      const cleanup = () => {
        console.log('\n🛑 Shutting down servers...');
        
        if (platform() === 'win32') {
          // Windows-specific cleanup
          exec('taskkill /f /im node.exe 2>nul', () => {
            process.exit(0);
          });
        } else {
          apiServer.kill();
          webServer.kill();
          process.exit(0);
        }
      };
      
      process.on('SIGINT', cleanup);
      process.on('SIGTERM', cleanup);
      
      // Windows-specific signal handling
      if (platform() === 'win32') {
        process.on('SIGBREAK', cleanup);
      }
      
    }, 3000);
    
  }, 2000);
});