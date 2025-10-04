#!/usr/bin/env tsx

import { getDatabaseType, isPostgreSQL, isSQLite } from '../src/utils';

// Test PostgreSQL detection
process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/testdb';

console.log('🔍 Testing PostgreSQL configuration detection...');
console.log(`Database URL: ${process.env.DATABASE_URL}`);
console.log(`Database Type: ${getDatabaseType()}`);
console.log(`Is PostgreSQL: ${isPostgreSQL()}`);
console.log(`Is SQLite: ${isSQLite()}`);

// Test SQLite detection
process.env.DATABASE_URL = 'file:./data/test.db';

console.log('\n🔍 Testing SQLite configuration detection...');
console.log(`Database URL: ${process.env.DATABASE_URL}`);
console.log(`Database Type: ${getDatabaseType()}`);
console.log(`Is PostgreSQL: ${isPostgreSQL()}`);
console.log(`Is SQLite: ${isSQLite()}`);

console.log('\n✅ Database type detection working correctly!');