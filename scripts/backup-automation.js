#!/usr/bin/env node

/**
 * Automated backup script for AutoBotZ PM
 * Can be run as a cron job or scheduled task
 */

const { exec } = require('child_process');
const fs = require('fs').promises;
const path = require('path');

// Configuration
const API_URL = process.env.API_URL || 'http://localhost:3001';
const API_TOKEN = process.env.BACKUP_API_TOKEN;
const BACKUP_SCHEDULE = process.env.BACKUP_SCHEDULE || 'daily'; // daily, weekly, monthly
const RETENTION_DAYS = parseInt(process.env.BACKUP_RETENTION_DAYS || '30');
const LOG_FILE = process.env.BACKUP_LOG_FILE || './data/backup.log';

/**
 * Log message with timestamp
 */
async function log(message, level = 'INFO') {
  const timestamp = new Date().toISOString();
  const logEntry = `[${timestamp}] [${level}] ${message}\n`;
  
  console.log(logEntry.trim());
  
  try {
    await fs.appendFile(LOG_FILE, logEntry);
  } catch (error) {
    console.error('Failed to write to log file:', error.message);
  }
}

/**
 * Make API request to trigger backup
 */
async function triggerBackup() {
  return new Promise((resolve, reject) => {
    const curl = `curl -X POST "${API_URL}/monitoring/backup" \
      -H "Content-Type: application/json" \
      -H "Authorization: Bearer ${API_TOKEN}" \
      -d '{"type": "scheduled", "description": "Automated ${BACKUP_SCHEDULE} backup"}'`;
    
    exec(curl, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Backup request failed: ${error.message}`));
        return;
      }
      
      if (stderr) {
        reject(new Error(`Backup request error: ${stderr}`));
        return;
      }
      
      try {
        const response = JSON.parse(stdout);
        resolve(response);
      } catch (parseError) {
        reject(new Error(`Failed to parse backup response: ${parseError.message}`));
      }
    });
  });
}

/**
 * Check backup status
 */
async function checkBackupStatus(backupId) {
  return new Promise((resolve, reject) => {
    const curl = `curl -X GET "${API_URL}/monitoring/backups" \
      -H "Authorization: Bearer ${API_TOKEN}"`;
    
    exec(curl, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Status check failed: ${error.message}`));
        return;
      }
      
      try {
        const response = JSON.parse(stdout);
        const backup = response.backups.find(b => b.id === backupId);
        resolve(backup);
      } catch (parseError) {
        reject(new Error(`Failed to parse status response: ${parseError.message}`));
      }
    });
  });
}

/**
 * Clean old backups
 */
async function cleanOldBackups() {
  return new Promise((resolve, reject) => {
    const curl = `curl -X DELETE "${API_URL}/monitoring/backups/cleanup?days=${RETENTION_DAYS}" \
      -H "Authorization: Bearer ${API_TOKEN}"`;
    
    exec(curl, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Cleanup failed: ${error.message}`));
        return;
      }
      
      try {
        const response = JSON.parse(stdout);
        resolve(response);
      } catch (parseError) {
        reject(new Error(`Failed to parse cleanup response: ${parseError.message}`));
      }
    });
  });
}

/**
 * Wait for backup completion
 */
async function waitForBackupCompletion(backupId, maxWaitTime = 300000) { // 5 minutes
  const startTime = Date.now();
  
  while (Date.now() - startTime < maxWaitTime) {
    try {
      const backup = await checkBackupStatus(backupId);
      
      if (!backup) {
        throw new Error(`Backup ${backupId} not found`);
      }
      
      if (backup.status === 'completed') {
        return backup;
      } else if (backup.status === 'failed') {
        throw new Error(`Backup failed: ${backup.error || 'Unknown error'}`);
      }
      
      // Wait 10 seconds before checking again
      await new Promise(resolve => setTimeout(resolve, 10000));
    } catch (error) {
      throw new Error(`Failed to check backup status: ${error.message}`);
    }
  }
  
  throw new Error(`Backup ${backupId} did not complete within ${maxWaitTime / 1000} seconds`);
}

/**
 * Main backup process
 */
async function runBackup() {
  try {
    await log(`Starting ${BACKUP_SCHEDULE} backup process`);
    
    // Check if API token is provided
    if (!API_TOKEN) {
      throw new Error('BACKUP_API_TOKEN environment variable is required');
    }
    
    // Trigger backup
    await log('Triggering backup...');
    const backupResponse = await triggerBackup();
    
    if (!backupResponse.backup || !backupResponse.backup.id) {
      throw new Error('Invalid backup response: missing backup ID');
    }
    
    const backupId = backupResponse.backup.id;
    await log(`Backup initiated with ID: ${backupId}`);
    
    // Wait for completion
    await log('Waiting for backup completion...');
    const completedBackup = await waitForBackupCompletion(backupId);
    
    await log(`Backup completed successfully: ${completedBackup.location}`);
    if (completedBackup.size) {
      await log(`Backup size: ${Math.round(completedBackup.size / 1024 / 1024 * 100) / 100} MB`);
    }
    
    // Clean old backups
    await log('Cleaning old backups...');
    const cleanupResponse = await cleanOldBackups();
    await log(`Cleanup completed: ${cleanupResponse.message}`);
    
    await log('Backup process completed successfully');
    process.exit(0);
    
  } catch (error) {
    await log(`Backup process failed: ${error.message}`, 'ERROR');
    process.exit(1);
  }
}

/**
 * Health check before backup
 */
async function healthCheck() {
  return new Promise((resolve, reject) => {
    const curl = `curl -X GET "${API_URL}/monitoring/health"`;
    
    exec(curl, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(`Health check failed: ${error.message}`));
        return;
      }
      
      try {
        const response = JSON.parse(stdout);
        if (response.status === 'unhealthy') {
          reject(new Error(`System is unhealthy: ${response.alerts?.map(a => a.message).join(', ') || 'Unknown issues'}`));
        } else {
          resolve(response);
        }
      } catch (parseError) {
        reject(new Error(`Failed to parse health response: ${parseError.message}`));
      }
    });
  });
}

/**
 * Main entry point
 */
async function main() {
  try {
    // Perform health check first
    await log('Performing system health check...');
    const health = await healthCheck();
    
    if (health.status === 'degraded') {
      await log('System is degraded but proceeding with backup', 'WARN');
    } else {
      await log('System is healthy, proceeding with backup');
    }
    
    // Run backup
    await runBackup();
    
  } catch (error) {
    await log(`Pre-backup checks failed: ${error.message}`, 'ERROR');
    process.exit(1);
  }
}

// Handle command line arguments
const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`
AutoBotZ PM Backup Automation Script

Usage: node backup-automation.js [options]

Environment Variables:
  API_URL                 - API base URL (default: http://localhost:3001)
  BACKUP_API_TOKEN       - API token for authentication (required)
  BACKUP_SCHEDULE        - Backup schedule type (default: daily)
  BACKUP_RETENTION_DAYS  - Days to retain backups (default: 30)
  BACKUP_LOG_FILE        - Log file path (default: ./data/backup.log)

Options:
  --help, -h             - Show this help message
  --dry-run              - Perform health check only, don't backup
  --cleanup-only         - Only clean old backups, don't create new ones

Examples:
  # Regular backup
  node backup-automation.js
  
  # Dry run
  node backup-automation.js --dry-run
  
  # Cleanup only
  node backup-automation.js --cleanup-only
  
  # With custom settings
  API_URL=https://api.example.com BACKUP_API_TOKEN=token123 node backup-automation.js
`);
  process.exit(0);
}

if (args.includes('--dry-run')) {
  healthCheck()
    .then(health => {
      console.log('Health check passed:', health.status);
      process.exit(0);
    })
    .catch(error => {
      console.error('Health check failed:', error.message);
      process.exit(1);
    });
} else if (args.includes('--cleanup-only')) {
  cleanOldBackups()
    .then(response => {
      console.log('Cleanup completed:', response.message);
      process.exit(0);
    })
    .catch(error => {
      console.error('Cleanup failed:', error.message);
      process.exit(1);
    });
} else {
  main();
}