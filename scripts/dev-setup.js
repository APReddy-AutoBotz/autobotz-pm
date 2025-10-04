#!/usr/bin/env node

const { existsSync, mkdirSync } = require('fs');
const path = require('path');
const { execWithPathHandling, quotePath } = require('./utils/windows-path-helper');

console.log('🚀 Setting up development environment...');

// Ensure data directories exist
const dataDir = path.join(__dirname, '../data');
const uploadsDir = path.join(dataDir, 'uploads');

if (!existsSync(dataDir)) {
  mkdirSync(dataDir, { recursive: true });
  console.log(`✅ Created data directory: ${quotePath(dataDir)}`);
}

if (!existsSync(uploadsDir)) {
  mkdirSync(uploadsDir, { recursive: true });
  console.log(`✅ Created uploads directory: ${quotePath(uploadsDir)}`);
}

// Generate Prisma client
try {
  console.log('📦 Generating Prisma client...');
  execWithPathHandling('npm run db:generate', { 
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  });
  console.log('✅ Prisma client generated');
} catch (error) {
  console.error('❌ Failed to generate Prisma client:', error.message);
  process.exit(1);
}

// Push database schema
try {
  console.log('🗄️ Setting up database...');
  execWithPathHandling('npm run db:push', { 
    stdio: 'inherit',
    cwd: path.join(__dirname, '..')
  });
  console.log('✅ Database schema updated');
} catch (error) {
  console.error('❌ Failed to setup database:', error.message);
  process.exit(1);
}

console.log('🎉 Development environment ready!');
console.log('');
console.log('You can now run:');
console.log('  npm run dev     # Start both API and web servers');
console.log('  npm run dev:api # Start only API server');
console.log('  npm run dev:web # Start only web server');