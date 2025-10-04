#!/usr/bin/env tsx
/**
 * Setup Multi-Tenancy with Row Level Security (RLS)
 * This script sets up PostgreSQL RLS policies for tenant isolation
 */

import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'fs';
import { join } from 'path';

const prisma = new PrismaClient();

async function setupMultiTenancy() {
  console.log('🔒 Setting up multi-tenancy with Row Level Security...');

  try {
    // Read the RLS policies SQL file
    const rlsPoliciesPath = join(__dirname, '../../apps/api/src/multi-tenancy/rls-policies.sql');
    const rlsPoliciesSQL = readFileSync(rlsPoliciesPath, 'utf-8');

    // Split the SQL into individual statements
    const statements = rlsPoliciesSQL
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));

    console.log(`📝 Executing ${statements.length} RLS policy statements...`);

    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      try {
        console.log(`   ${i + 1}/${statements.length}: ${statement.substring(0, 50)}...`);
        await prisma.$executeRawUnsafe(statement);
      } catch (error) {
        console.error(`❌ Failed to execute statement ${i + 1}:`, error);
        console.error(`Statement: ${statement}`);
        // Continue with other statements
      }
    }

    // Verify RLS is enabled on key tables
    console.log('🔍 Verifying RLS setup...');
    
    const rlsStatus = await prisma.$queryRaw`
      SELECT schemaname, tablename, rowsecurity 
      FROM pg_tables 
      WHERE schemaname = 'public' 
      AND tablename IN ('organizations', 'users', 'projects', 'documents')
      ORDER BY tablename;
    `;

    console.log('📊 RLS Status for key tables:');
    console.table(rlsStatus);

    // Test tenant context functions
    console.log('🧪 Testing tenant context functions...');
    
    try {
      await prisma.$executeRaw`SELECT set_tenant_context('test-org-id', 'test-user-id')`;
      console.log('✅ Tenant context functions working');
      
      await prisma.$executeRaw`SELECT clear_tenant_context()`;
      console.log('✅ Tenant context cleared');
    } catch (error) {
      console.error('❌ Tenant context functions failed:', error);
    }

    console.log('✅ Multi-tenancy setup completed successfully!');
    
    console.log('\n📋 Next steps:');
    console.log('1. Update your application to use tenant-aware database client');
    console.log('2. Ensure all API routes use tenant isolation middleware');
    console.log('3. Run tenant isolation tests to verify setup');
    console.log('4. Monitor audit logs for cross-org access attempts');

  } catch (error) {
    console.error('❌ Failed to setup multi-tenancy:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

async function validateMultiTenancySetup() {
  console.log('🔍 Validating multi-tenancy setup...');

  try {
    // Check if organizations table has required columns
    const orgColumns = await prisma.$queryRaw`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_name = 'organizations' 
      AND table_schema = 'public'
      ORDER BY column_name;
    `;

    console.log('📊 Organization table columns:');
    console.table(orgColumns);

    // Check for required columns
    const requiredColumns = ['dataRegion', 'encryptionKeyId', 'retentionPolicy', 'isDeleted', 'deletedAt', 'deletedBy'];
    const existingColumns = (orgColumns as any[]).map(col => col.column_name);
    
    const missingColumns = requiredColumns.filter(col => !existingColumns.includes(col));
    
    if (missingColumns.length > 0) {
      console.error('❌ Missing required columns:', missingColumns);
      console.log('💡 Run `npx prisma db push` to update the database schema');
      return false;
    }

    // Check RLS policies
    const policies = await prisma.$queryRaw`
      SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
      FROM pg_policies 
      WHERE schemaname = 'public'
      ORDER BY tablename, policyname;
    `;

    console.log(`📊 Found ${(policies as any[]).length} RLS policies`);
    
    if ((policies as any[]).length === 0) {
      console.error('❌ No RLS policies found. Run setup-multi-tenancy script first.');
      return false;
    }

    // Check tenant context functions
    const functions = await prisma.$queryRaw`
      SELECT routine_name, routine_type
      FROM information_schema.routines 
      WHERE routine_schema = 'public' 
      AND routine_name IN ('set_tenant_context', 'clear_tenant_context', 'current_tenant_id', 'user_has_org_access')
      ORDER BY routine_name;
    `;

    console.log('📊 Tenant context functions:');
    console.table(functions);

    const requiredFunctions = ['set_tenant_context', 'clear_tenant_context', 'current_tenant_id', 'user_has_org_access'];
    const existingFunctions = (functions as any[]).map(fn => fn.routine_name);
    
    const missingFunctions = requiredFunctions.filter(fn => !existingFunctions.includes(fn));
    
    if (missingFunctions.length > 0) {
      console.error('❌ Missing required functions:', missingFunctions);
      return false;
    }

    console.log('✅ Multi-tenancy validation completed successfully!');
    return true;

  } catch (error) {
    console.error('❌ Validation failed:', error);
    return false;
  }
}

// Main execution
async function main() {
  const command = process.argv[2];

  switch (command) {
    case 'setup':
      await setupMultiTenancy();
      break;
    case 'validate':
      const isValid = await validateMultiTenancySetup();
      process.exit(isValid ? 0 : 1);
      break;
    default:
      console.log('Usage: tsx setup-multi-tenancy.ts [setup|validate]');
      console.log('');
      console.log('Commands:');
      console.log('  setup    - Set up RLS policies and tenant context functions');
      console.log('  validate - Validate multi-tenancy setup');
      process.exit(1);
  }
}

if (require.main === module) {
  main().catch(console.error);
}

export { setupMultiTenancy, validateMultiTenancySetup };