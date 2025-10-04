#!/usr/bin/env tsx
import { config } from 'dotenv';
import { execSync } from 'child_process';
import { getDatabaseType, getDatabaseUrl } from '../src/utils';
// Load environment variables
config();
async function runMigrations() {
    console.log('🔄 Running database migrations...');
    const dbType = getDatabaseType();
    const dbUrl = getDatabaseUrl();
    console.log(`Database type: ${dbType}`);
    console.log(`Database URL: ${dbUrl}`);
    try {
        // Set the DATABASE_URL environment variable for Prisma
        process.env.DATABASE_URL = dbUrl;
        // Generate Prisma client
        console.log('📦 Generating Prisma client...');
        execSync('npx prisma generate', {
            stdio: 'inherit',
            cwd: process.cwd()
        });
        // Run migrations based on database type
        if (dbType === 'postgresql') {
            console.log('🐘 Running PostgreSQL migrations...');
            execSync('npx prisma migrate deploy', {
                stdio: 'inherit',
                cwd: process.cwd()
            });
        }
        else {
            console.log('📁 Running SQLite migrations (db push)...');
            // For SQLite, we use db push instead of migrate in development
            execSync('npx prisma db push', {
                stdio: 'inherit',
                cwd: process.cwd()
            });
        }
        console.log('✅ Migrations completed successfully!');
    }
    catch (error) {
        console.error('❌ Migration failed:', error);
        process.exit(1);
    }
}
// Run migrations if this script is executed directly
if (process.argv[1]?.includes('migrate.ts')) {
    runMigrations();
}
export { runMigrations };
//# sourceMappingURL=migrate.js.map