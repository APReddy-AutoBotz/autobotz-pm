# AutoBotZ PM - Windows Setup Guide

## 🪟 Quick Start for Windows

Welcome to AutoBotZ PM! This guide will get you up and running on Windows in just a few minutes.

### Option 1: Automated Setup (Recommended)

```batch
# Double-click setup.bat or run in Command Prompt:
setup.bat
```

### Option 2: PowerShell Setup

```powershell
# Run in PowerShell:
powershell -ExecutionPolicy Bypass -File scripts/windows-dev-setup.ps1
```

### Option 3: Manual Setup

```batch
# Install dependencies
npm install -g pnpm
pnpm install

# Copy environment file
copy .env.example .env

# Start development
dev.bat
```

## 🚀 Quick Commands

### Batch Files (Double-click or run in Command Prompt)
- **`setup.bat`** - Complete Windows setup
- **`dev.bat`** - Start development servers
- **`build.bat`** - Build for production
- **`test.bat`** - Run tests

### PowerShell Commands
```powershell
pnpm run setup:windows          # Windows setup script
pnpm run dev                     # Start development
pnpm run build:windows          # Windows-optimized build
pnpm run troubleshoot:windows    # Fix common issues
pnpm test:windows-paths          # Test Windows compatibility
```

## 🔧 Troubleshooting

### Common Issues & Quick Fixes

#### Issue: Port already in use
```powershell
# Check what's using the port
netstat -ano | findstr :5179

# Kill the process (replace 1234 with actual PID)
taskkill /PID 1234 /F

# Or run the troubleshooter
pnpm run troubleshoot:windows
```

#### Issue: Permission denied
```batch
# Run Command Prompt as Administrator, then:
setup.bat
```

#### Issue: Slow performance
1. Add project folder to Windows Defender exclusions
2. Close unnecessary applications
3. Use SSD storage if available

#### Issue: Can't access development server
1. Check Windows Firewall settings
2. Try `http://localhost:5179` instead of `127.0.0.1`
3. Allow Node.js through firewall

### Automated Troubleshooting

```powershell
# Run comprehensive diagnostics
pnpm run troubleshoot:windows

# Apply common fixes automatically
powershell -File scripts/windows-troubleshoot.ps1 -Fix
```

## 📁 Project Structure

```
autobotz-pm/
├── setup.bat              # Windows setup script
├── dev.bat                # Start development
├── build.bat              # Build for production
├── test.bat               # Run tests
├── .env.windows.example   # Windows environment template
├── docker-compose.windows.yml  # Windows Docker config
├── scripts/
│   ├── windows-dev-setup.ps1      # PowerShell setup
│   ├── windows-build.ps1          # PowerShell build
│   ├── windows-troubleshoot.ps1   # Diagnostics
│   └── utils/
│       └── windows-path-helper.js  # Path utilities
└── docs/
    └── WINDOWS_DEVELOPMENT_GUIDE.md  # Detailed guide
```

## 🌐 Development Servers

After running `dev.bat` or `pnpm run dev`:

- **Web Application**: http://localhost:5179
- **API Server**: http://localhost:3002
- **API Documentation**: http://localhost:3002/docs

## 🐳 Docker on Windows

### Prerequisites
1. Install [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop)
2. Enable WSL2 backend (recommended)

### Usage
```powershell
# Start with Windows optimizations
docker-compose -f docker-compose.yml -f docker-compose.windows.yml up

# Or use the npm script
pnpm run dev:docker:windows
```

## 📊 System Requirements

### Minimum Requirements
- **OS**: Windows 10 (1903+) or Windows 11
- **RAM**: 4GB available
- **Storage**: 2GB free space
- **Node.js**: 18.18.0 or later

### Recommended Requirements
- **OS**: Windows 11 or Windows Server 2022
- **RAM**: 8GB+ available
- **Storage**: 10GB+ free space (SSD preferred)
- **Node.js**: Latest LTS version

## 🎯 Windows-Specific Features

### 1. Automatic Path Handling
- Handles spaces in directory names automatically
- Works with paths like `C:\Program Files\AutoBotZ PM`
- No manual path escaping required

### 2. PowerShell Integration
- Native PowerShell scripts for setup and build
- Colored output and progress indicators
- Windows Terminal optimization

### 3. Performance Optimizations
- Windows-specific Vite configuration
- Optimized file watching (no polling)
- Memory management for large projects

### 4. Docker Optimizations
- Windows-compatible volume mounting
- Optimized networking for Windows containers
- WSL2 integration support

## 🆘 Getting Help

### Self-Help Resources
1. **Run diagnostics**: `pnpm run troubleshoot:windows`
2. **Check documentation**: `docs/WINDOWS_DEVELOPMENT_GUIDE.md`
3. **Test compatibility**: `pnpm test:windows-paths`

### Documentation Files
- **`WINDOWS_DEVELOPMENT_GUIDE.md`** - Comprehensive Windows guide
- **`WINDOWS_PATH_COMPATIBILITY.md`** - Path handling details
- **`docs/TROUBLESHOOTING.md`** - General troubleshooting

### Community Support
- Check GitHub Issues with `windows` label
- Create new issue with troubleshooting script output
- Join community discussions

## ✅ Verification Checklist

After setup, verify everything works:

- [ ] `node --version` shows 18.18.0+
- [ ] `pnpm --version` shows 8.0.0+
- [ ] `pnpm test:windows-paths` passes all tests
- [ ] `dev.bat` starts both servers without errors
- [ ] http://localhost:5179 loads the application
- [ ] http://localhost:3002/health returns OK

## 🎉 Success!

If all checks pass, you're ready to develop AutoBotZ PM on Windows!

### Next Steps
1. **Explore the application** at http://localhost:5179
2. **Read the documentation** in the `docs/` folder
3. **Start coding** - the development servers auto-reload on changes
4. **Run tests** with `test.bat` to ensure everything works

### Development Workflow
```batch
# Daily development routine
dev.bat                    # Start servers
# ... make changes ...
test.bat                   # Run tests
build.bat                  # Build for production (when ready)
```

---

**Happy coding on Windows! 🪟✨**

For detailed information, see `docs/WINDOWS_DEVELOPMENT_GUIDE.md`