#!/usr/bin/env tsx
import { config } from 'dotenv';
import { existsSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { getDatabaseUrl, getDatabaseType, testConnection } from '../src/utils';
import { runMigrations } from './migrate';
import { configureSchema } from './configure-schema';
// Load environment variables
config();
async function setupDatabase() {
    console.log('🚀 Setting up AutoBotZ PM database...');
    const dbUrl = getDatabaseUrl();
    const dbType = getDatabaseType();
    console.log(`Database type: ${dbType}`);
    console.log(`Database URL: ${dbUrl}`);
    try {
        // For SQLite, ensure the directory exists
        if (dbType === 'sqlite') {
            const dbPath = dbUrl.replace('file:', '');
            const dbDir = dirname(dbPath);
            if (!existsSync(dbDir)) {
                console.log(`📁 Creating database directory: ${dbDir}`);
                mkdirSync(dbDir, { recursive: true });
            }
        }
        // Configure schema for the target database
        configureSchema();
        // Run migrations
        await runMigrations();
        // Test connection
        console.log('🔍 Testing database connection...');
        const isConnected = await testConnection();
        if (!isConnected) {
            throw new Error('Database connection test failed');
        }
        console.log('✅ Database connection test passed!');
        console.log('');
        console.log('🎉 Database setup completed successfully!');
        console.log('');
        console.log('Next steps:');
        console.log('1. Run `npm run seed` to populate with demo data');
        console.log('2. Run `npm run studio` to open Prisma Studio');
    }
    catch (error) {
        console.error('❌ Database setup failed:', error);
        process.exit(1);
    }
}
// Run setup if this script is executed directly
setupDatabase();
export { setupDatabase };
//# sourceMappingURL=setup.js.map