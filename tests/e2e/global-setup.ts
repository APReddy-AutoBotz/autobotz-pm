import { execSync } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import path from 'path';

export async function setup() {
  console.log('🚀 Setting up E2E test environment...');
  
  // Ensure test results directory exists
  const testResultsDir = path.join(__dirname, 'test-results');
  if (!existsSync(testResultsDir)) {
    mkdirSync(testResultsDir, { recursive: true });
  }
  
  // Set test environment variables
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = 'file:./test-e2e.db';
  process.env.JWT_SECRET = 'test-secret-key-for-e2e-testing-very-long-and-secure';
  process.env.PORT = '3001';
  process.env.UPLOAD_DIR = './data/test-uploads';
  process.env.ENABLE_AI = 'false'; // Default to disabled for consistent testing
  
  // Ensure upload directory exists
  const uploadDir = path.join(__dirname, '../../data/test-uploads');
  if (!existsSync(uploadDir)) {
    mkdirSync(uploadDir, { recursive: true });
  }
  
  try {
    // Generate Prisma client for test database
    console.log('📦 Generating Prisma client...');
    execSync('npm run db:generate', { 
      cwd: path.join(__dirname, '../..'),
      stdio: 'inherit' 
    });
    
    // Push database schema
    console.log('🗄️  Setting up test database...');
    execSync('npm run db:push', { 
      cwd: path.join(__dirname, '../..'),
      stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: 'file:./test-e2e.db' }
    });
    
    console.log('✅ E2E test environment setup complete');
  } catch (error) {
    console.error('❌ Failed to setup E2E test environment:', error);
    throw error;
  }
}

export async function teardown() {
  console.log('🧹 Cleaning up E2E test environment...');
  
  // Clean up test database and uploads
  try {
    const fs = await import('fs/promises');
    const testDbPath = path.join(__dirname, '../../packages/db/test-e2e.db');
    const uploadDir = path.join(__dirname, '../../data/test-uploads');
    
    if (existsSync(testDbPath)) {
      await fs.unlink(testDbPath);
    }
    
    if (existsSync(uploadDir)) {
      await fs.rm(uploadDir, { recursive: true, force: true });
    }
    
    console.log('✅ E2E test environment cleanup complete');
  } catch (error) {
    console.warn('⚠️  Warning: Could not clean up all test files:', error);
  }
}