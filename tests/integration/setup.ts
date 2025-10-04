import { beforeAll, afterAll } from 'vitest'
import { execSync } from 'child_process'
import { PrismaClient } from '@autobotz-pm/db'
import path from 'path'

let prisma: PrismaClient

beforeAll(async () => {
  // Set test environment variables
  process.env.NODE_ENV = 'test'
  process.env.DATABASE_URL = 'file:./test-integration.db'
  process.env.JWT_SECRET = 'test-secret-key-for-integration-testing'
  process.env.ENABLE_AI = '1'
  process.env.PORT = '3002'
  
  // Initialize Prisma client
  prisma = new PrismaClient()
  
  try {
    // Ensure database schema is up to date
    const dbPath = path.resolve(__dirname, '../../packages/db')
    execSync('npx prisma migrate deploy', { 
      cwd: dbPath,
      stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL }
    })
    
    console.log('✅ Integration test database initialized')
  } catch (error) {
    console.error('❌ Failed to initialize test database:', error)
    throw error
  }
})

afterAll(async () => {
  if (prisma) {
    await prisma.$disconnect()
  }
})