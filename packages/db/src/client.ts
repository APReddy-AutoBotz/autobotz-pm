import { PrismaClient } from '@prisma/client';

// Global variable to store the Prisma client instance
declare global {
  var __db: PrismaClient | undefined;
}

// Extended Prisma client with tenant context support
class TenantAwarePrismaClient extends PrismaClient {
  private currentTenantId: string | null = null;
  private currentUserId: string | null = null;

  /**
   * Set tenant context for RLS policies
   */
  async setTenantContext(tenantId: string, userId?: string): Promise<void> {
    this.currentTenantId = tenantId;
    this.currentUserId = userId || null;
    
    // Set PostgreSQL session variables for RLS
    await this.$executeRaw`SELECT set_tenant_context(${tenantId}, ${userId || null})`;
  }

  /**
   * Clear tenant context
   */
  async clearTenantContext(): Promise<void> {
    this.currentTenantId = null;
    this.currentUserId = null;
    
    await this.$executeRaw`SELECT clear_tenant_context()`;
  }

  /**
   * Get current tenant ID
   */
  getCurrentTenantId(): string | null {
    return this.currentTenantId;
  }

  /**
   * Execute query with automatic tenant scoping
   */
  async withTenant<T>(tenantId: string, operation: () => Promise<T>, userId?: string): Promise<T> {
    const previousTenantId = this.currentTenantId;
    const previousUserId = this.currentUserId;
    
    try {
      await this.setTenantContext(tenantId, userId);
      return await operation();
    } finally {
      if (previousTenantId) {
        await this.setTenantContext(previousTenantId, previousUserId || undefined);
      } else {
        await this.clearTenantContext();
      }
    }
  }

  /**
   * Validate organization access for current user
   */
  async validateOrgAccess(orgId: string, userId: string): Promise<boolean> {
    const user = await this.user.findFirst({
      where: {
        id: userId,
        orgId: orgId,
        // Add any additional access checks here
      }
    });
    
    return !!user;
  }

  /**
   * Get organization with region information
   */
  async getOrganizationContext(orgId: string) {
    return this.organization.findUnique({
      where: { id: orgId, isDeleted: false },
      select: {
        id: true,
        name: true,
        region: true,
        dataRegion: true,
        encryptionKeyId: true,
        retentionPolicy: true,
        settings: true
      }
    });
  }
}

// Create a single instance of TenantAwarePrismaClient
let db: TenantAwarePrismaClient;

if (process.env.NODE_ENV === 'production') {
  db = new TenantAwarePrismaClient({
    log: ['error'],
    datasources: {
      db: {
        url: process.env.DATABASE_URL
      }
    }
  });
} else {
  if (!global.__db) {
    global.__db = new TenantAwarePrismaClient({
      log: ['query', 'error', 'warn'],
      datasources: {
        db: {
          url: process.env.DATABASE_URL
        }
      }
    });
  }
  db = global.__db as TenantAwarePrismaClient;
}

// Graceful shutdown
process.on('beforeExit', async () => {
  await db.$disconnect();
});

export { db, TenantAwarePrismaClient };