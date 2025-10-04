#!/usr/bin/env tsx
import { config } from 'dotenv';
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { getDatabaseType } from '../src/utils';
// Load environment variables
config();
function configureSchema() {
    const schemaPath = join(process.cwd(), 'prisma', 'schema.prisma');
    const dbType = getDatabaseType();
    console.log(`🔧 Configuring Prisma schema for ${dbType}...`);
    let schema = readFileSync(schemaPath, 'utf-8');
    // Update the provider based on database type
    if (dbType === 'postgresql') {
        schema = schema.replace(/provider = "sqlite"/, 'provider = "postgresql"');
    }
    else {
        schema = schema.replace(/provider = "postgresql"/, 'provider = "sqlite"');
    }
    writeFileSync(schemaPath, schema);
    console.log(`✅ Schema configured for ${dbType}`);
}
// Run configuration if this script is executed directly
if (process.argv[1]?.includes('configure-schema.ts')) {
    configureSchema();
}
export { configureSchema };
//# sourceMappingURL=configure-schema.js.map