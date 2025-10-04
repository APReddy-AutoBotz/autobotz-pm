import { db } from './client';

/**
 * Test database connection
 */
export async function testConnection(): Promise<boolean> {
  try {
    await db.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    console.error('Database connection failed:', error);
    return false;
  }
}

/**
 * Initialize database connection and run migrations if needed
 */
export async function initializeDatabase(): Promise<void> {
  try {
    // Test the connection
    const isConnected = await testConnection();
    if (!isConnected) {
      throw new Error('Failed to connect to database');
    }

    console.log('Database connection established successfully');
    
    // In production, migrations should be run separately
    // This is mainly for development convenience
    if (process.env.NODE_ENV !== 'production') {
      console.log('Database initialized for development');
    }
  } catch (error) {
    console.error('Failed to initialize database:', error);
    throw error;
  }
}

/**
 * Get database URL based on environment
 */
export function getDatabaseUrl(): string {
  const databaseUrl = process.env.DATABASE_URL;
  
  if (!databaseUrl) {
    // Default to SQLite for development
    return 'file:./data/autobotz-pm.db';
  }
  
  return databaseUrl;
}

/**
 * Check if using PostgreSQL
 */
export function isPostgreSQL(): boolean {
  const databaseUrl = getDatabaseUrl();
  return databaseUrl.startsWith('postgresql://') || databaseUrl.startsWith('postgres://');
}

/**
 * Check if using SQLite
 */
export function isSQLite(): boolean {
  const databaseUrl = getDatabaseUrl();
  return databaseUrl.startsWith('file:') || databaseUrl.includes('.db');
}

/**
 * Get database type as string
 */
export function getDatabaseType(): 'postgresql' | 'sqlite' {
  return isPostgreSQL() ? 'postgresql' : 'sqlite';
}

/**
 * Gracefully disconnect from database
 */
export async function disconnectDatabase(): Promise<void> {
  try {
    await db.$disconnect();
    console.log('Database disconnected successfully');
  } catch (error) {
    console.error('Error disconnecting from database:', error);
  }
}