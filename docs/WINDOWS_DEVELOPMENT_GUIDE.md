# Windows Development Guide

## Overview

This guide provides comprehensive instructions for setting up and developing AutoBotZ PM on Windows systems. It includes Windows-specific optimizations, troubleshooting steps, and best practices for a smooth development experience.

## Quick Start

### Prerequisites

- **Windows 10/11** or **Windows Server 2019+**
- **Node.js 18.18.0+** - [Download from nodejs.org](https://nodejs.org/)
- **Git** - [Download from git-scm.com](https://git-scm.com/download/win)
- **PowerShell 5.1+** (included with Windows) or **PowerShell 7+**

### Automated Setup

Run the Windows setup script to automatically configure your development environment:

```powershell
# Clone the repository
git clone https://github.com/your-org/autobotz-pm.git
cd autobotz-pm

# Run Windows setup script
powershell -ExecutionPolicy Bypass -File scripts/windows-dev-setup.ps1
```

### Manual Setup

If you prefer manual setup or the automated script fails:

```powershell
# Install pnpm globally
npm install -g pnpm

# Install dependencies
pnpm install

# Copy environment file
copy .env.example .env

# Start development servers
pnpm run dev
```

## Windows-Specific Features

### 1. Path Handling

AutoBotZ PM includes comprehensive Windows path handling for directories with spaces:

```javascript
// Automatic path quoting for Windows
quotePath('C:\\Program Files\\AutoBotZ PM') // Returns: "C:\\Program Files\\AutoBotZ PM"

// Package manager detection
getPackageManagerCommand('npm')  // Windows: 'npm.cmd', Unix: 'npm'
```

### 2. PowerShell Scripts

Optimized PowerShell scripts for Windows development:

- **`scripts/windows-dev-setup.ps1`** - Complete development environment setup
- **`scripts/windows-build.ps1`** - Production build with Windows optimizations
- **`scripts/windows-troubleshoot.ps1`** - Diagnose and fix common issues

### 3. Batch Files

Quick-access batch files for common commands:

- **`dev.bat`** - Start development servers
- **`build.bat`** - Build for production
- **`test.bat`** - Run tests

### 4. Docker Support

Windows-optimized Docker configuration:

```powershell
# Use Windows-specific Docker Compose
docker-compose -f docker-compose.yml -f docker-compose.windows.yml up
```

## Development Commands

### Core Commands

```powershell
# Start development servers
pnpm run dev

# Start individual services
pnpm run dev:web    # Web application only
pnpm run dev:api    # API server only

# Build for production
pnpm run build
pnpm run build:windows  # Windows-optimized build

# Run tests
pnpm run test
pnpm test:windows-paths  # Test Windows path compatibility
```

### Windows-Specific Commands

```powershell
# Windows setup and troubleshooting
pnpm run setup:windows
powershell -File scripts/windows-troubleshoot.ps1

# Windows build with optimizations
pnpm run build:windows

# Test Windows compatibility
pnpm test:windows-paths
```

## Environment Configuration

### Environment Files

Create and customize these environment files:

1. **`.env`** - Main environment configuration
2. **`.env.windows`** - Windows-specific settings
3. **`.env.local`** - Local overrides (not committed)

### Key Windows Settings

```bash
# Windows-specific optimizations
NODE_OPTIONS=--max-old-space-size=4096
FORCE_COLOR=1
TERM=xterm-256color

# Vite optimizations
CHOKIDAR_USEPOLLING=false
WATCHPACK_POLLING=false
VITE_FORCE_COLOR=1

# Development server
VITE_API_TARGET=http://localhost:3002
VITE_DEBUG_PROXY=false
```

## Vite Configuration

The Vite configuration includes Windows-specific optimizations:

```typescript
// Windows-specific watch optimizations
watch: {
  usePolling: process.platform === 'win32' ? false : undefined,
  interval: process.platform === 'win32' ? 1000 : undefined,
},

// Enhanced CORS for Windows localhost variants
cors: {
  origin: [
    'http://localhost:5179', 
    'http://127.0.0.1:5179', 
    'http://0.0.0.0:5179',
    /^http:\/\/192\.168\.\d+\.\d+:5179$/
  ],
  credentials: true
}
```

## Docker on Windows

### Docker Desktop Setup

1. Install [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop)
2. Enable WSL2 backend for better performance
3. Configure resource limits (recommended: 4GB RAM, 2 CPUs)

### Windows-Specific Docker Compose

```yaml
# docker-compose.windows.yml
services:
  web:
    volumes:
      # Windows-compatible bind mounts
      - type: bind
        source: .
        target: /app
        consistency: cached
    environment:
      # Windows-specific optimizations
      CHOKIDAR_USEPOLLING: "false"
      WATCHPACK_POLLING: "false"
```

### Usage

```powershell
# Start with Windows optimizations
docker-compose -f docker-compose.yml -f docker-compose.windows.yml up

# Development with tools (Adminer, Redis Commander)
docker-compose --profile tools up
```

## Troubleshooting

### Common Issues

#### 1. Port Conflicts

**Problem**: Port 5179 or 3002 already in use

**Solution**:
```powershell
# Check what's using the port
netstat -ano | findstr :5179

# Kill the process (replace PID with actual process ID)
taskkill /PID <PID> /F

# Or use the troubleshooting script
powershell -File scripts/windows-troubleshoot.ps1 -Fix
```

#### 2. Path Issues

**Problem**: Errors with spaces in directory paths

**Solution**:
- Use the built-in path handling utilities
- Avoid spaces in project directory names if possible
- Use PowerShell instead of Command Prompt

#### 3. Permission Issues

**Problem**: Access denied or permission errors

**Solution**:
```powershell
# Run as Administrator (if necessary)
# Or check file permissions
icacls . /grant Everyone:F /T

# Use the troubleshooting script
powershell -File scripts/windows-troubleshoot.ps1 -CheckPermissions
```

#### 4. Windows Defender Issues

**Problem**: Slow performance or blocked operations

**Solution**:
1. Add project folder to Windows Defender exclusions
2. Add Node.js to exclusions
3. Temporarily disable real-time protection during development

#### 5. Firewall Issues

**Problem**: Cannot access development servers

**Solution**:
1. Allow Node.js through Windows Firewall
2. Add exceptions for ports 5179 and 3002
3. Use `localhost` instead of `127.0.0.1`

### Diagnostic Tools

#### Windows Troubleshooting Script

```powershell
# Run comprehensive diagnostics
powershell -File scripts/windows-troubleshoot.ps1

# Apply common fixes automatically
powershell -File scripts/windows-troubleshoot.ps1 -Fix

# Check specific issues
powershell -File scripts/windows-troubleshoot.ps1 -CheckPorts -CheckFirewall
```

#### Manual Diagnostics

```powershell
# Check Node.js and pnpm
node --version
pnpm --version

# Check port availability
Test-NetConnection -ComputerName localhost -Port 5179
Test-NetConnection -ComputerName localhost -Port 3002

# Check Windows version
Get-ComputerInfo | Select-Object WindowsProductName, WindowsVersion

# Check available memory
Get-CimInstance Win32_OperatingSystem | Select-Object TotalVisibleMemorySize, FreePhysicalMemory
```

## Performance Optimization

### Windows-Specific Optimizations

1. **Disable Windows Search Indexing** for the project directory
2. **Add project to antivirus exclusions**
3. **Use SSD storage** for better I/O performance
4. **Increase Node.js memory limit**: `NODE_OPTIONS=--max-old-space-size=4096`
5. **Use WSL2** for Docker if experiencing performance issues

### Development Server Optimization

```bash
# In .env.windows
NODE_OPTIONS=--max-old-space-size=4096
UV_THREADPOOL_SIZE=4
FORCE_COLOR=1

# Vite optimizations
CHOKIDAR_USEPOLLING=false
WATCHPACK_POLLING=false
```

### Build Optimization

```powershell
# Use Windows-optimized build
pnpm run build:windows

# Parallel builds (if you have multiple cores)
$env:NODE_OPTIONS="--max-old-space-size=4096"
pnpm run build
```

## IDE Configuration

### Visual Studio Code

Recommended extensions for Windows development:

```json
{
  "recommendations": [
    "ms-vscode.vscode-typescript-next",
    "bradlc.vscode-tailwindcss",
    "esbenp.prettier-vscode",
    "ms-vscode.powershell",
    "ms-vscode-remote.remote-wsl"
  ]
}
```

Settings for Windows:

```json
{
  "terminal.integrated.defaultProfile.windows": "PowerShell",
  "typescript.preferences.includePackageJsonAutoImports": "auto",
  "files.watcherExclude": {
    "**/node_modules/**": true,
    "**/dist/**": true
  }
}
```

### WebStorm/IntelliJ

1. Set Node.js interpreter to your installed version
2. Configure TypeScript service to use project version
3. Set terminal to PowerShell
4. Enable WSL2 integration if using Docker

## Deployment on Windows

### Production Build

```powershell
# Create optimized Windows production build
pnpm run build:windows

# The build creates a complete deployment package in ./dist/
```

### Windows Server Deployment

1. **Install Node.js** on the target server
2. **Copy the build output** to the server
3. **Install production dependencies**:
   ```powershell
   cd dist
   pnpm install --prod
   ```
4. **Configure environment variables**
5. **Start the application**:
   ```powershell
   # Using the provided batch file
   start.bat
   
   # Or using PowerShell
   .\start.ps1 -Port 3000
   
   # Or manually
   node api/index.js
   ```

### Windows Service

To run as a Windows service, use tools like:
- **PM2** with pm2-windows-service
- **NSSM** (Non-Sucking Service Manager)
- **Windows Service Wrapper** (WinSW)

Example with PM2:
```powershell
# Install PM2 globally
npm install -g pm2
npm install -g pm2-windows-service

# Install as Windows service
pm2-service-install
pm2 start api/index.js --name "autobotz-pm"
pm2 save
```

## Best Practices

### 1. Directory Structure

- Avoid spaces in project directory names
- Use short paths when possible
- Keep project close to drive root (e.g., `C:\dev\autobotz-pm`)

### 2. Environment Management

- Use `.env.windows` for Windows-specific settings
- Keep sensitive data in `.env.local` (not committed)
- Use environment-specific configurations

### 3. Development Workflow

- Use PowerShell for better Unicode and color support
- Run `pnpm test:windows-paths` regularly to ensure compatibility
- Use the troubleshooting script when issues arise

### 4. Performance

- Close unnecessary applications during development
- Use Windows Terminal for better performance
- Consider WSL2 for Docker workloads

### 5. Security

- Don't run as Administrator unless necessary
- Keep Windows and Node.js updated
- Use Windows Defender exclusions judiciously

## Support and Resources

### Documentation

- **General Setup**: `docs/DEVELOPMENT_SETUP.md`
- **Path Compatibility**: `WINDOWS_PATH_COMPATIBILITY.md`
- **Troubleshooting**: `docs/TROUBLESHOOTING.md`

### Scripts

- **Setup**: `scripts/windows-dev-setup.ps1`
- **Build**: `scripts/windows-build.ps1`
- **Troubleshoot**: `scripts/windows-troubleshoot.ps1`
- **Test Paths**: `scripts/test-windows-paths.js`

### Community

- Check GitHub Issues for Windows-specific problems
- Use the `windows` label when creating issues
- Share Windows-specific tips and solutions

## Conclusion

AutoBotZ PM is fully optimized for Windows development with comprehensive path handling, PowerShell scripts, and Windows-specific configurations. Follow this guide for the best development experience on Windows systems.

For additional help, run the troubleshooting script or check the documentation files mentioned above.