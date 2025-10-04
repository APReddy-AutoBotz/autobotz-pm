// Simple database client setup
import { PrismaClient } from '@prisma/client';

// Create a single instance of PrismaClient
let db: PrismaClient;

if (process.env.NODE_ENV === 'production') {
  db = new PrismaClient({
    log: ['error'],
  });
} else {
  // In development, avoid creating multiple instances due to hot reloading
  const globalForPrisma = globalThis as unknown as {
    prisma: PrismaClient | undefined;
  };

  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      log: ['query', 'error', 'warn'],
    });
  }
  db = globalForPrisma.prisma;
}

// Graceful shutdown
process.on('beforeExit', async () => {
  await db.$disconnect();
});

export { db };
