# Development Setup Guide

This guide provides comprehensive instructions for setting up the AutoBotZ PM development environment with proper proxy configuration and troubleshooting.

## Quick Start

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Start development servers:**
   ```bash
   pnpm dev
   ```
   This starts both the web app (port 5179) and API server (port 3002).

3. **Access the application:**
   - Web app: http://localhost:5179
   - API server: http://localhost:3002
   - Health check: http://localhost:3002/health

## Environment Configuration

### Required Environment Variables

Create a `.env` file in the project root with these settings:

```bash
# Database
DATABASE_URL="file:./dev.db"

# JWT Secret
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"

# API Configuration
PORT=3002
NODE_ENV=development

# CORS Configuration - Enhanced for development and LAN access
CORS_ORIGIN="http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:5176,http://localhost:5177,http://localhost:5179"

# Development UX Configuration
VITE_API_BASE="/api"
VITE_DEMO_MODE="false"

# AI Configuration (optional)
ENABLE_AI=0

# File Upload Configuration
MAX_FILE_SIZE=10485760
UPLOAD_PATH="./data/uploads"
```

### Development vs Demo Mode

**Development Mode (Default):**
- Web app proxies `/api` requests to `localhost:3002`
- Requires API server to be running
- Full functionality with real database

**Demo Mode:**
- Set `VITE_DEMO_MODE="true"` in `.env`
- Returns mock data for all API calls
- Works without API server running
- Useful for frontend development and demos

## Proxy Configuration

The web application uses Vite's proxy feature to route API requests:

- **Frontend:** http://localhost:5179
- **API Proxy:** `/api` → `http://localhost:3002`
- **Direct API:** http://localhost:3002

### LAN Access Support

The development server supports LAN access for testing on mobile devices or other machines:

- **Local network access:** http://192.168.x.x:5179
- **CORS whitelist includes:** Common private network ranges (192.168.x.x, 10.x.x.x, 172.16-31.x.x)

## Troubleshooting

### Common Issues and Solutions

#### 1. Proxy Connection Failed

**Symptoms:**
- Console errors about proxy failures
- API requests timing out
- "502 Bad Gateway" errors

**Solutions:**
```bash
# Check if API server is running
curl http://localhost:3002/health

# Start API server separately
pnpm dev:api

# Or enable demo mode
echo 'VITE_DEMO_MODE="true"' >> .env
```

#### 2. CORS Errors

**Symptoms:**
- "Access-Control-Allow-Origin" errors in browser console
- Requests blocked by CORS policy

**Solutions:**
```bash
# Add your development URL to CORS_ORIGIN in .env
CORS_ORIGIN="http://localhost:5179,http://your-ip:5179"

# For LAN access, the server automatically allows common private ranges
```

#### 3. Port Conflicts

**Symptoms:**
- "Port already in use" errors
- Cannot start development servers

**Solutions:**
```bash
# Check what's using the ports
netstat -an | grep :5179
netstat -an | grep :3002

# Kill processes using the ports (Windows)
taskkill /F /PID <process-id>

# Kill processes using the ports (Unix)
kill -9 <process-id>
```

#### 4. Database Connection Issues

**Symptoms:**
- "Database connection failed" errors
- Prisma client errors

**Solutions:**
```bash
# Generate Prisma client
pnpm db:generate

# Push database schema
pnpm db:push

# Seed database with test data
pnpm db:seed
```

#### 5. TypeScript Errors

**Symptoms:**
- Build failures due to type errors
- IDE showing type errors

**Solutions:**
```bash
# Run type checking
pnpm typecheck

# Generate types from database
pnpm db:generate

# Clear TypeScript cache
rm -rf node_modules/.cache
```

### Development Scripts

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start both web and API servers |
| `pnpm dev:web` | Start only web server |
| `pnpm dev:api` | Start only API server |
| `pnpm build` | Build both applications |
| `pnpm test` | Run all tests |
| `pnpm typecheck` | Check TypeScript types |
| `pnpm lint` | Run ESLint |
| `pnpm format` | Format code with Prettier |

### Debugging Tips

#### 1. Enable Verbose Logging

Add to your `.env`:
```bash
LOG_LEVEL="debug"
```

#### 2. Check Proxy Status

The web app automatically checks proxy health and provides helpful error messages in the console.

#### 3. Network Debugging

```bash
# Test API connectivity
curl -v http://localhost:3002/health

# Test proxy through web server
curl -v http://localhost:5179/api/health
```

#### 4. Browser Developer Tools

- **Network tab:** Check if requests are being proxied correctly
- **Console tab:** Look for proxy error messages and helpful suggestions
- **Application tab:** Check if service workers are interfering

## Windows-Specific Setup

### Prerequisites

1. **Node.js 18+:** Download from [nodejs.org](https://nodejs.org/)
2. **pnpm:** Install via npm: `npm install -g pnpm`
3. **Git:** Download from [git-scm.com](https://git-scm.com/)

### Windows Path Issues

If you encounter path-related errors:

```bash
# Test Windows path compatibility
pnpm test:windows-paths

# Use PowerShell instead of Command Prompt for better Unicode support
```

### Windows Firewall

If you can't access the development server from other devices:

1. Open Windows Defender Firewall
2. Click "Allow an app or feature through Windows Defender Firewall"
3. Add Node.js to the allowed apps
4. Ensure both "Private" and "Public" are checked

## Production Build

### Local Production Build

```bash
# Build all packages
pnpm build

# Preview production build
pnpm preview
```

### Docker Development

```bash
# Build and run with Docker Compose
docker-compose up --build

# Development with hot reload
docker-compose -f docker-compose.yml -f docker-compose.override.yml up
```

## IDE Configuration

### VS Code

Recommended extensions:
- TypeScript and JavaScript Language Features
- Prettier - Code formatter
- ESLint
- Tailwind CSS IntelliSense
- Prisma

### Settings

Add to `.vscode/settings.json`:
```json
{
  "typescript.preferences.importModuleSpecifier": "relative",
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  }
}
```

## Getting Help

If you encounter issues not covered in this guide:

1. **Check the console:** Look for helpful error messages and suggestions
2. **Enable demo mode:** Set `VITE_DEMO_MODE="true"` to isolate frontend issues
3. **Check GitHub issues:** Search for similar problems
4. **Run diagnostics:** Use `pnpm test:all` to check system health

## Performance Tips

1. **Use demo mode** for pure frontend development
2. **Enable hot reload** by keeping both servers running
3. **Clear caches** if you see stale data: `rm -rf node_modules/.cache`
4. **Use TypeScript strict mode** for better development experience