# @autobotz-pm/db

Database package for AutoBotZ PM with Prisma ORM, supporting both SQLite and PostgreSQL.

## Features

- **Multi-database support**: SQLite (development) and PostgreSQL (production)
- **Environment-based configuration**: Automatic database type detection
- **Complete schema**: All entities for project management functionality
- **Migration scripts**: Automated database setup and migrations
- **Seed data**: Demo organization, users, and projects for development

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Set up database**:
   ```bash
   # Copy environment template
   cp .env.example .env
   
   # Run complete setup (configures schema, runs migrations, tests connection)
   npm run setup
   ```

3. **Seed with demo data**:
   ```bash
   npm run seed
   ```

4. **Open Prisma Studio** (optional):
   ```bash
   npm run studio
   ```

## Database Configuration

### SQLite (Default)
```env
DATABASE_URL="file:./data/autobotz-pm.db"
```

### PostgreSQL
```env
DATABASE_URL="postgresql://username:password@localhost:5432/autobotz_pm"
```

## Available Scripts

- `npm run setup` - Complete database setup (configure + migrate + test)
- `npm run configure` - Configure Prisma schema for current DATABASE_URL
- `npm run generate` - Generate Prisma client
- `npm run migrate` - Run development migrations
- `npm run migrate:deploy` - Deploy migrations (production)
- `npm run migrate:reset` - Reset database and run all migrations
- `npm run seed` - Populate database with demo data
- `npm run studio` - Open Prisma Studio
- `npm run build` - Build TypeScript files

## Schema Overview

The database includes the following entities:

- **Organization**: Multi-tenant organization management
- **User**: User accounts with role-based access
- **Project**: Project containers for boards
- **Board**: Kanban or list view boards
- **List**: Columns within boards
- **Task**: Tasks with rich metadata and relationships
- **Comment**: Task comments with @mention support
- **Attachment**: File attachments for tasks
- **CustomField/CustomValue**: Flexible custom fields
- **AuditLog**: Complete audit trail
- **ApiToken**: API access tokens

## Usage in Applications

```typescript
import { db, initializeDatabase, testConnection } from '@autobotz-pm/db';

// Initialize database connection
await initializeDatabase();

// Use Prisma client
const users = await db.user.findMany({
  where: { orgId: 'your-org-id' }
});

// Test connection
const isHealthy = await testConnection();
```

## Environment Variables

- `DATABASE_URL` - Database connection string
- `NODE_ENV` - Environment (affects logging and client caching)

## Migration Strategy

### Development (SQLite)
- Uses `prisma db push` for schema changes
- Automatic schema synchronization
- No migration files needed

### Production (PostgreSQL)
- Uses `prisma migrate` for versioned migrations
- Migration files tracked in version control
- Requires explicit migration deployment

## Demo Data

The seed script creates:
- Demo organization
- Admin user (admin@demo.com / admin123)
- Member user (member@demo.com / member123)
- Sample project with Kanban board
- Example tasks, comments, and custom fields

## Troubleshooting

### Connection Issues
```bash
# Test database connection
npm run setup
```

### Schema Sync Issues
```bash
# Reset and regenerate everything
npm run migrate:reset
npm run seed
```

### PostgreSQL Setup
```bash
# Create database
createdb autobotz_pm

# Set environment variable
export DATABASE_URL="postgresql://username:password@localhost:5432/autobotz_pm"

# Run setup
npm run setup
```