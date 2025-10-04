# AutoBotZ PM

A lightweight, business analyst-first project management platform designed for self-hosting. AutoBotZ PM prioritizes data ownership, simplicity, and optional AI features that don't require tokens in production.

## 🚀 Quick Start

### Using Docker (Recommended)

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd autobotz-pm
   ```

2. **Start with Docker Compose**
   ```bash
   # Development environment with hot reloading
   docker-compose up -d
   
   # Or for production
   docker-compose -f docker-compose.prod.yml up -d
   ```

3. **Access the application**
   - Frontend: http://localhost:5173 (dev) or http://localhost (prod)
   - API: http://localhost:3000
   - Demo credentials: `admin@demo.com` / `admin123`

### Manual Setup

#### Prerequisites

- Node.js 18+
- pnpm 8+ (recommended) or npm 9+
- PostgreSQL (optional, SQLite used by default)

#### Installation

1. **Install dependencies**
   ```bash
   pnpm install
   ```

2. **Set up environment**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Initialize database**
   ```bash
   pnpm db:generate
   pnpm db:push
   pnpm db:seed
   ```

4. **Start development servers**
   ```bash
   pnpm dev
   ```

   This starts:
   - Frontend at http://localhost:5179 (with proxy to API)
   - API at http://localhost:3002

#### Development Setup Helper

For a guided setup experience:
```bash
pnpm setup
```

This will check your environment and provide helpful suggestions.

#### Troubleshooting Development Issues

If you encounter proxy or connection issues:
```bash
# Test proxy health
pnpm test:proxy

# Enable demo mode for frontend-only development
echo 'VITE_DEMO_MODE="true"' >> .env
```

For detailed troubleshooting, see [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## 📁 Project Structure

```
autobotz-pm/
├── apps/
│   ├── web/                 # React frontend (Vite + TypeScript)
│   │   ├── src/
│   │   ├── Dockerfile       # Production build with nginx
│   │   └── Dockerfile.dev   # Development with hot reload
│   └── api/                 # Express backend (Node.js + TypeScript)
│       ├── src/
│       ├── Dockerfile       # Production build
│       └── Dockerfile.dev   # Development with hot reload
├── packages/
│   ├── db/                  # Database layer (Prisma)
│   ├── ui/                  # Shared UI components (React + Storybook)
│   └── types/               # Shared TypeScript types
├── data/
│   └── storage/             # File uploads storage
├── scripts/                 # Deployment and maintenance scripts
├── docker-compose.yml       # Development environment
├── docker-compose.prod.yml  # Production environment
└── .dockerignore           # Docker build optimization
```

## 🛠️ Development

### Available Scripts

```bash
# Development
pnpm dev                 # Start both frontend and backend
pnpm dev:web             # Start only frontend
pnpm dev:api             # Start only backend
pnpm setup               # Check development environment
pnpm test:proxy          # Test API proxy health

# Building
npm run build            # Build all packages
npm run build:web        # Build frontend only
npm run build:api        # Build backend only

# Testing
npm run test             # Run all tests
npm run test:watch       # Run tests in watch mode

# Database
npm run db:generate      # Generate Prisma client
npm run db:push          # Push schema to database
npm run db:migrate       # Run migrations
npm run db:seed          # Seed with demo data

# Code Quality
npm run lint             # Lint all code
npm run lint:fix         # Fix linting issues
npm run format           # Format with Prettier
npm run typecheck        # Type checking
```

### Environment Configuration

#### Development (.env)
```bash
# Database
DATABASE_URL="file:./dev.db"

# Authentication
JWT_SECRET="your-dev-jwt-secret"

# Features
ENABLE_AI="0"

# File uploads
UPLOAD_DIR="./data/storage"
```

#### Production (.env.production)
```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/autobotz_pm"

# Authentication (REQUIRED - generate secure values)
JWT_SECRET="your-very-secure-jwt-secret-minimum-32-characters"

# Features
ENABLE_AI="0"

# File uploads
UPLOAD_DIR="/app/data/storage"
```

### Database Setup

#### SQLite (Default)
No additional setup required. Database file is created automatically.

#### PostgreSQL (Production)
1. Install PostgreSQL
2. Create database and user
3. Update `DATABASE_URL` in environment
4. Run migrations: `npm run db:migrate`

### Testing

```bash
# Run all tests
npm run test

# Run specific package tests
npm run test --workspace=apps/api
npm run test --workspace=apps/web
npm run test --workspace=packages/ui

# Run with coverage
npm run test -- --coverage
```

## Features

- Multi-tenant organization management
- Project and board management (Kanban/List views)
- Task management with rich features
- Comments and collaboration
- File attachments
- Filtering and saved views
- Data import/export
- Administrative features
- Optional AI integration
- Audit logging

## Technology Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS
- **Backend**: Node.js, Express, TypeScript
- **Database**: SQLite (development) / PostgreSQL (production)
- **ORM**: Prisma
- **Authentication**: JWT
- **File Storage**: Local filesystem
- **Deployment**: Docker

## License

Commercial License - See LICENSE.md for details.
## 🐳 D
ocker Deployment

### Development Environment

```bash
# Start all services with hot reloading
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

Services:
- **postgres**: PostgreSQL database
- **api**: Node.js API with hot reloading
- **web**: React frontend with hot reloading

### Production Environment

```bash
# Copy and configure environment
cp .env.production.example .env.production
# Edit .env.production with secure values

# Start production services
docker-compose -f docker-compose.prod.yml up -d

# View logs
docker-compose -f docker-compose.prod.yml logs -f

# Stop services
docker-compose -f docker-compose.prod.yml down
```

Production services include:
- **postgres**: PostgreSQL with persistent volumes
- **api**: Optimized Node.js API
- **web**: nginx serving static React build
- **nginx-proxy**: Optional SSL termination (use `--profile proxy`)
- **backup**: Automated database backups (use `--profile backup`)

### Health Checks

All services include health checks:
- **API**: `GET /health`
- **Web**: `GET /health`
- **Database**: PostgreSQL connection test

### Volumes and Data Persistence

- `postgres_data`: Database files
- `api_uploads`: File attachments
- `./backups`: Database backups (mounted from host)

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default | Required |
|----------|-------------|---------|----------|
| `NODE_ENV` | Environment mode | `development` | No |
| `PORT` | API server port | `3000` | No |
| `DATABASE_URL` | Database connection string | SQLite file | No |
| `JWT_SECRET` | JWT signing secret | - | **Yes** |
| `ENABLE_AI` | Enable AI features | `0` | No |
| `UPLOAD_DIR` | File upload directory | `./data/storage` | No |
| `MAX_FILE_SIZE` | Max upload size in bytes | `10485760` | No |
| `WEB_PORT` | Web server port | `80` | No |

### AI Features (Optional)

AI features are disabled by default. To enable:

1. Set `ENABLE_AI=1` in environment
2. Configure AI provider (OpenAI, etc.)
3. Restart services

When disabled, AI endpoints return `501 Not Implemented`.

### File Storage

Files are stored locally in the configured `UPLOAD_DIR`. For production:

1. Ensure directory has proper permissions
2. Consider mounting external storage
3. Set up backup for uploaded files

### Security Considerations

- **JWT Secret**: Use a strong, random secret (minimum 32 characters)
- **Database**: Use strong passwords and restrict network access
- **File Uploads**: Configure appropriate size limits and file type restrictions
- **HTTPS**: Use reverse proxy with SSL certificates for production
- **Firewall**: Restrict access to database and internal services

## 📊 Monitoring and Maintenance

### Health Monitoring

```bash
# Check service health
curl http://localhost:3000/health
curl http://localhost/health

# Docker health status
docker-compose ps
```

### Logs

```bash
# View all logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f api
docker-compose logs -f web
docker-compose logs -f postgres
```

### Database Maintenance

```bash
# Manual backup
docker-compose exec postgres pg_dump -U autobotz_pm autobotz_pm > backup.sql

# Restore from backup
docker-compose exec -T postgres psql -U autobotz_pm autobotz_pm < backup.sql

# Run automated backup
docker-compose --profile backup up backup
```

### Updates and Migrations

```bash
# Pull latest changes
git pull

# Rebuild containers
docker-compose build

# Run database migrations
docker-compose exec api npm run db:migrate

# Restart services
docker-compose up -d
```

## 🔍 Troubleshooting

### Common Issues

#### Database Connection Failed
```bash
# Check database status
docker-compose exec postgres pg_isready -U autobotz_pm

# View database logs
docker-compose logs postgres
```

#### File Upload Issues
```bash
# Check upload directory permissions
docker-compose exec api ls -la /app/data/storage

# Check disk space
docker-compose exec api df -h
```

#### Build Failures
```bash
# Clean build cache
docker-compose build --no-cache

# Check build logs
docker-compose build api 2>&1 | tee build.log
```

### Performance Tuning

#### Database
- Monitor query performance with `EXPLAIN ANALYZE`
- Consider connection pooling for high load
- Regular `VACUUM` and `ANALYZE` for PostgreSQL

#### File Storage
- Monitor disk usage
- Implement file cleanup for deleted attachments
- Consider CDN for static assets

#### Memory Usage
- Monitor container memory usage
- Adjust Node.js heap size if needed
- Use production builds to reduce memory footprint

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

### Development Workflow

```bash
# Create feature branch
git checkout -b feature/your-feature

# Make changes and test
npm run test
npm run lint
npm run typecheck

# Commit changes
git commit -m "feat: add your feature"

# Push and create PR
git push origin feature/your-feature
```

## 📄 License

This project is licensed under a Commercial License. See [LICENSE.md](LICENSE.md) for details.

## 🆘 Support

For support and questions:

1. Check the [troubleshooting section](#troubleshooting)
2. Review [deployment documentation](DEPLOYMENT.md)
3. Search existing issues
4. Create a new issue with detailed information

---

**AutoBotZ PM** - Own your data, manage your projects. 🚀