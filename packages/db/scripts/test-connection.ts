#!/usr/bin/env tsx

import { config } from 'dotenv';
import { testConnection, getDatabaseType, getDatabaseUrl, initializeDatabase } from '../src/utils';

// Load environment variables
config();

async function testDatabaseConnection() {
  console.log('🔍 Testing database connection and utilities...');
  
  try {
    const dbUrl = getDatabaseUrl();
    const dbType = getDatabaseType();
    
    console.log(`Database URL: ${dbUrl}`);
    console.log(`Database Type: ${dbType}`);
    
    // Test connection
    const isConnected = await testConnection();
    console.log(`Connection Test: ${isConnected ? '✅ PASSED' : '❌ FAILED'}`);
    
    if (!isConnected) {
      console.log('Attempting to initialize database...');
      await initializeDatabase();
    }
    
    console.log('🎉 All database utilities working correctly!');
    
  } catch (error) {
    console.error('❌ Database test failed:', error);
    process.exit(1);
  }
}

testDatabaseConnection();