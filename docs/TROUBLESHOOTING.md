# Troubleshooting Guide

This guide helps resolve common development issues with AutoBotZ PM.

## Proxy and API Connection Issues

### Issue: "Proxy error (falling back to demo mode)"

**Symptoms:**
- Console shows proxy error messages
- API requests fail or timeout
- Application shows empty states

**Root Causes:**
1. API server not running
2. API server running on wrong port
3. Network connectivity issues
4. Firewall blocking connections

**Solutions:**

#### 1. Check API Server Status
```bash
# Check if API server is running
curl http://localhost:3002/health

# Expected response:
# {"status":"ok","timestamp":"...","services":{"database":"connected"}}
```

#### 2. Start API Server
```bash
# Start both servers
pnpm dev

# Or start API server only
pnpm dev:api

# Check server logs for errors
```

#### 3. Verify Port Configuration
```bash
# Check .env file
cat .env | grep PORT

# Should show: PORT=3002

# Check if port is in use
netstat -an | grep :3002  # Unix/Mac
netstat -an | findstr :3002  # Windows
```

#### 4. Enable Demo Mode (Temporary Fix)
```bash
# Add to .env file
echo 'VITE_DEMO_MODE="true"' >> .env

# Restart web server
pnpm dev:web
```

### Issue: CORS Policy Errors

**Symptoms:**
- "Access-Control-Allow-Origin" errors in browser console
- Requests blocked by CORS policy
- Network tab shows CORS preflight failures

**Solutions:**

#### 1. Update CORS Configuration
```bash
# Edit .env file to include your development URL
CORS_ORIGIN="http://localhost:5179,http://192.168.1.100:5179"

# Restart API server
pnpm dev:api
```

#### 2. Check Network Configuration
```bash
# Find your local IP address
ipconfig  # Windows
ifconfig  # Unix/Mac

# Add your IP to CORS_ORIGIN in .env
```

#### 3. Verify Vite Proxy Configuration
The proxy should be configured in `apps/web/vite.config.ts`:
```typescript
server: {
  port: 5179,
  host: true, // Allow external connections
  proxy: {
    '/api': {
      target: 'http://localhost:3002',
      changeOrigin: true,
      secure: false
    }
  }
}
```

## Database Connection Issues

### Issue: "Database connection failed"

**Symptoms:**
- API server fails to start
- Prisma client errors
- "Cannot connect to database" messages

**Solutions:**

#### 1. Generate Prisma Client
```bash
pnpm db:generate
```

#### 2. Initialize Database
```bash
# Push schema to database
pnpm db:push

# Seed with test data
pnpm db:seed
```

#### 3. Check Database File
```bash
# Verify database file exists
ls -la dev.db  # Unix/Mac
dir dev.db     # Windows

# If missing, run:
pnpm db:push
```

#### 4. Reset Database (Last Resort)
```bash
# Delete database file
rm dev.db  # Unix/Mac
del dev.db # Windows

# Recreate database
pnpm db:push
pnpm db:seed
```

## Build and TypeScript Issues

### Issue: TypeScript Compilation Errors

**Symptoms:**
- Build failures
- Type errors in IDE
- "Cannot find module" errors

**Solutions:**

#### 1. Regenerate Types
```bash
# Generate Prisma types
pnpm db:generate

# Generate OpenAPI types
pnpm --filter @autobotz-pm/types run generate
```

#### 2. Clear TypeScript Cache
```bash
# Clear all caches
rm -rf node_modules/.cache
rm -rf apps/web/node_modules/.cache
rm -rf apps/api/node_modules/.cache

# Reinstall dependencies
pnpm install
```

#### 3. Check TypeScript Configuration
```bash
# Run type checking
pnpm typecheck

# Check specific package
pnpm --filter @autobotz-pm/web typecheck
```

### Issue: Build Optimization Warnings

**Symptoms:**
- Large bundle size warnings
- Slow build times
- Memory issues during build

**Solutions:**

#### 1. Analyze Bundle Size
```bash
# Build with analysis
pnpm --filter @autobotz-pm/web build:analyze

# Check bundle composition
```

#### 2. Optimize Dependencies
```bash
# Update dependencies
pnpm update

# Remove unused dependencies
pnpm --filter @autobotz-pm/web run optimize:bundle
```

## Performance Issues

### Issue: Slow Development Server

**Symptoms:**
- Slow hot reload
- High CPU usage
- Memory leaks

**Solutions:**

#### 1. Optimize Vite Configuration
```bash
# Check current configuration
cat apps/web/vite.config.ts

# Ensure proper dependency optimization
```

#### 2. Clear Development Caches
```bash
# Clear Vite cache
rm -rf apps/web/node_modules/.vite

# Clear all caches
pnpm clean
pnpm install
```

#### 3. Monitor Resource Usage
```bash
# Check memory usage
node --max-old-space-size=4096 # Increase Node.js memory limit

# Monitor processes
top  # Unix/Mac
tasklist  # Windows
```

## Network and Connectivity Issues

### Issue: Cannot Access from Mobile/Other Devices

**Symptoms:**
- Works on localhost but not on LAN
- Mobile devices cannot connect
- "Connection refused" errors

**Solutions:**

#### 1. Enable Host Access
Ensure Vite is configured for external access:
```typescript
// apps/web/vite.config.ts
server: {
  host: true, // This should be present
  port: 5179
}
```

#### 2. Check Firewall Settings
```bash
# Windows: Allow Node.js through firewall
# Mac: System Preferences > Security & Privacy > Firewall
# Linux: Configure iptables or ufw
```

#### 3. Find and Use Correct IP
```bash
# Find your local IP
ipconfig getifaddr en0  # Mac
hostname -I  # Linux
ipconfig  # Windows

# Access via: http://YOUR_IP:5179
```

### Issue: SSL/HTTPS Errors in Development

**Symptoms:**
- Mixed content warnings
- HTTPS required errors
- Certificate issues

**Solutions:**

#### 1. Use HTTP in Development
Ensure all URLs use HTTP in development:
```bash
# Check .env configuration
VITE_API_BASE="/api"  # Relative URL (recommended)
# NOT: VITE_API_BASE="https://localhost:3002/api"
```

#### 2. Configure HTTPS (If Required)
```bash
# Generate self-signed certificate
openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 365 -nodes

# Update Vite config for HTTPS
```

## Environment and Configuration Issues

### Issue: Environment Variables Not Loading

**Symptoms:**
- Default values used instead of .env values
- Features not working as configured
- "undefined" values in console

**Solutions:**

#### 1. Check .env File Location
```bash
# .env should be in project root
ls -la .env

# Check file contents
cat .env
```

#### 2. Verify Variable Names
```bash
# Web app variables must start with VITE_
VITE_API_BASE="/api"
VITE_DEMO_MODE="false"

# API variables don't need prefix
PORT=3002
NODE_ENV=development
```

#### 3. Restart Development Servers
```bash
# Environment changes require restart
pnpm dev
```

## Testing Issues

### Issue: Tests Failing

**Symptoms:**
- Unit tests fail
- E2E tests timeout
- Mock data not working

**Solutions:**

#### 1. Run Specific Test Suites
```bash
# Run unit tests only
pnpm test:unit

# Run E2E tests only
pnpm test:e2e

# Run specific test file
pnpm test -- --run apps/web/src/test/focus-behavior.test.tsx
```

#### 2. Check Test Environment
```bash
# Verify test setup
pnpm test:validate

# Check Playwright installation
pnpm test:e2e:playwright:validate
```

#### 3. Update Test Dependencies
```bash
# Update testing libraries
pnpm update @testing-library/react @testing-library/jest-dom

# Reinstall Playwright browsers
npx playwright install
```

## Getting Additional Help

### Diagnostic Commands

```bash
# Run comprehensive system check
pnpm test:all

# Validate development setup
pnpm ci:validate

# Check Windows compatibility
pnpm test:windows-paths

# Validate accessibility
pnpm accessibility:validate
```

### Log Analysis

#### 1. Enable Debug Logging
```bash
# Add to .env
LOG_LEVEL="debug"

# Restart servers and check logs
```

#### 2. Check Browser Console
- Open Developer Tools (F12)
- Look for error messages with 🔧 prefix (development hints)
- Check Network tab for failed requests

#### 3. Check Server Logs
```bash
# API server logs show:
# - Incoming requests
# - Database queries
# - Error details
# - CORS information
```

### Common Error Patterns

| Error Message | Likely Cause | Solution |
|---------------|--------------|----------|
| "Proxy error" | API server down | Start API server |
| "CORS policy" | Origin not allowed | Update CORS_ORIGIN |
| "Cannot find module" | Missing dependencies | Run pnpm install |
| "Database connection failed" | Database not initialized | Run pnpm db:push |
| "Port already in use" | Port conflict | Kill process or change port |
| "Network error" | Connectivity issue | Check firewall/network |

### When to Use Demo Mode

Enable demo mode (`VITE_DEMO_MODE="true"`) when:
- API server cannot be started
- Working on frontend-only features
- Demonstrating the application
- Isolating frontend issues
- Working offline

Demo mode provides:
- Mock data for all API endpoints
- No database requirements
- Offline functionality
- Consistent test data