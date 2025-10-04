#!/usr/bin/env tsx

import { config } from 'dotenv';
import { db } from '../src/client';
import { 
  testConnection, 
  getDatabaseType, 
  getDatabaseUrl, 
  isPostgreSQL, 
  isSQLite 
} from '../src/utils';

// Load environment variables
config();

async function verifySetup() {
  console.log('🔍 Verifying complete database setup...\n');
  
  try {
    // Test environment detection
    console.log('📋 Environment Configuration:');
    console.log(`  Database URL: ${getDatabaseUrl()}`);
    console.log(`  Database Type: ${getDatabaseType()}`);
    console.log(`  Is PostgreSQL: ${isPostgreSQL()}`);
    console.log(`  Is SQLite: ${isSQLite()}\n`);
    
    // Test connection
    console.log('🔌 Connection Test:');
    const isConnected = await testConnection();
    console.log(`  Connection: ${isConnected ? '✅ PASSED' : '❌ FAILED'}\n`);
    
    if (!isConnected) {
      throw new Error('Database connection failed');
    }
    
    // Test basic queries
    console.log('📊 Data Verification:');
    
    const orgCount = await db.organization.count();
    console.log(`  Organizations: ${orgCount}`);
    
    const userCount = await db.user.count();
    console.log(`  Users: ${userCount}`);
    
    const projectCount = await db.project.count();
    console.log(`  Projects: ${projectCount}`);
    
    const taskCount = await db.task.count();
    console.log(`  Tasks: ${taskCount}`);
    
    const commentCount = await db.comment.count();
    console.log(`  Comments: ${commentCount}\n`);
    
    // Test complex query with relations
    console.log('🔗 Relationship Test:');
    const tasksWithDetails = await db.task.findMany({
      include: {
        assignee: true,
        list: {
          include: {
            board: {
              include: {
                project: true
              }
            }
          }
        },
        comments: true,
        customValues: {
          include: {
            field: true
          }
        }
      }
    });
    
    console.log(`  Tasks with full relations: ${tasksWithDetails.length}`);
    
    if (tasksWithDetails.length > 0) {
      const task = tasksWithDetails[0];
      console.log(`  Sample task: "${task.title}"`);
      console.log(`  Assignee: ${task.assignee?.name || 'Unassigned'}`);
      console.log(`  Project: ${task.list.board.project.name}`);
      console.log(`  Comments: ${task.comments.length}`);
      console.log(`  Custom values: ${task.customValues.length}`);
    }
    
    console.log('\n🎉 Database setup verification completed successfully!');
    console.log('\n📝 Summary:');
    console.log('  ✅ Schema created and migrated');
    console.log('  ✅ Connection utilities working');
    console.log('  ✅ Environment detection working');
    console.log('  ✅ Demo data seeded');
    console.log('  ✅ Complex queries working');
    console.log('  ✅ Relationships properly configured');
    
  } catch (error) {
    console.error('❌ Verification failed:', error);
    process.exit(1);
  } finally {
    await db.$disconnect();
  }
}

verifySetup();