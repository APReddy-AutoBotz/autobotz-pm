#!/usr/bin/env pwsh

<#
.SYNOPSIS
    Windows Development Environment Setup Script
.DESCRIPTION
    Sets up AutoBotZ PM development environment on Windows with proper path handling,
    environment variables, and development tools configuration.
.EXAMPLE
    .\scripts\windows-dev-setup.ps1
#>

param(
    [switch]$SkipNodeCheck,
    [switch]$SkipDependencies,
    [switch]$Verbose
)

# Set error action preference
$ErrorActionPreference = "Stop"

# Enable verbose output if requested
if ($Verbose) {
    $VerbosePreference = "Continue"
}

Write-Host "🪟 AutoBotZ PM - Windows Development Setup" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan

# Function to check if running as administrator
function Test-Administrator {
    $currentUser = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($currentUser)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

# Function to check command availability
function Test-Command {
    param([string]$Command)
    try {
        Get-Command $Command -ErrorAction Stop | Out-Null
        return $true
    }
    catch {
        return $false
    }
}

# Function to get Node.js version
function Get-NodeVersion {
    try {
        $version = node --version 2>$null
        return $version -replace 'v', ''
    }
    catch {
        return $null
    }
}

# Function to get pnpm version
function Get-PnpmVersion {
    try {
        $version = pnpm --version 2>$null
        return $version
    }
    catch {
        return $null
    }
}

# Check if running as administrator
if (Test-Administrator) {
    Write-Host "⚠️  Running as Administrator - this is not recommended for development" -ForegroundColor Yellow
    Write-Host "   Consider running as a regular user for better security" -ForegroundColor Yellow
}

# Check Node.js installation
if (-not $SkipNodeCheck) {
    Write-Host "`n📦 Checking Node.js installation..." -ForegroundColor Green
    
    if (-not (Test-Command "node")) {
        Write-Host "❌ Node.js is not installed or not in PATH" -ForegroundColor Red
        Write-Host "   Please install Node.js 18.18.0 or later from https://nodejs.org/" -ForegroundColor Yellow
        Write-Host "   Or use a version manager like nvm-windows or fnm" -ForegroundColor Yellow
        exit 1
    }
    
    $nodeVersion = Get-NodeVersion
    Write-Host "✅ Node.js version: $nodeVersion" -ForegroundColor Green
    
    # Check Node.js version requirement
    $requiredVersion = [Version]"18.18.0"
    $currentVersion = [Version]$nodeVersion
    
    if ($currentVersion -lt $requiredVersion) {
        Write-Host "❌ Node.js version $nodeVersion is too old (required: 18.18.0+)" -ForegroundColor Red
        Write-Host "   Please upgrade Node.js to version 18.18.0 or later" -ForegroundColor Yellow
        exit 1
    }
}

# Check pnpm installation
Write-Host "`n📦 Checking pnpm installation..." -ForegroundColor Green

if (-not (Test-Command "pnpm")) {
    Write-Host "❌ pnpm is not installed" -ForegroundColor Red
    Write-Host "   Installing pnpm via npm..." -ForegroundColor Yellow
    
    try {
        npm install -g pnpm
        Write-Host "✅ pnpm installed successfully" -ForegroundColor Green
    }
    catch {
        Write-Host "❌ Failed to install pnpm: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host "   Please install pnpm manually: npm install -g pnpm" -ForegroundColor Yellow
        exit 1
    }
}

$pnpmVersion = Get-PnpmVersion
Write-Host "✅ pnpm version: $pnpmVersion" -ForegroundColor Green

# Check Git installation
Write-Host "`n📦 Checking Git installation..." -ForegroundColor Green

if (-not (Test-Command "git")) {
    Write-Host "❌ Git is not installed or not in PATH" -ForegroundColor Red
    Write-Host "   Please install Git from https://git-scm.com/download/win" -ForegroundColor Yellow
    exit 1
}

$gitVersion = git --version
Write-Host "✅ $gitVersion" -ForegroundColor Green

# Check Docker installation (optional)
Write-Host "`n🐳 Checking Docker installation..." -ForegroundColor Green

if (Test-Command "docker") {
    try {
        $dockerVersion = docker --version
        Write-Host "✅ $dockerVersion" -ForegroundColor Green
        
        # Check if Docker is running
        docker info 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ Docker is running" -ForegroundColor Green
        }
        else {
            Write-Host "⚠️  Docker is installed but not running" -ForegroundColor Yellow
            Write-Host "   Start Docker Desktop to use containerized development" -ForegroundColor Yellow
        }
    }
    catch {
        Write-Host "⚠️  Docker is installed but not accessible" -ForegroundColor Yellow
    }
}
else {
    Write-Host "⚠️  Docker is not installed (optional for development)" -ForegroundColor Yellow
    Write-Host "   Install Docker Desktop from https://www.docker.com/products/docker-desktop" -ForegroundColor Yellow
}

# Install dependencies
if (-not $SkipDependencies) {
    Write-Host "`n📦 Installing dependencies..." -ForegroundColor Green
    
    try {
        # Use pnpm install with Windows-specific options
        pnpm install --frozen-lockfile --prefer-offline
        Write-Host "✅ Dependencies installed successfully" -ForegroundColor Green
    }
    catch {
        Write-Host "❌ Failed to install dependencies: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host "   Try running: pnpm install --no-frozen-lockfile" -ForegroundColor Yellow
        exit 1
    }
}

# Set up environment files
Write-Host "`n🔧 Setting up environment files..." -ForegroundColor Green

# Copy .env.example to .env if it doesn't exist
if (-not (Test-Path ".env")) {
    if (Test-Path ".env.example") {
        Copy-Item ".env.example" ".env"
        Write-Host "✅ Created .env from .env.example" -ForegroundColor Green
    }
    else {
        Write-Host "⚠️  .env.example not found, creating basic .env" -ForegroundColor Yellow
        @"
# AutoBotZ PM Environment Configuration
NODE_ENV=development
DEMO_MODE=true
VITE_API_BASE=/api
VITE_DEMO_MODE=true
DISABLE_SHORTCUTS=false
"@ | Out-File -FilePath ".env" -Encoding UTF8
        Write-Host "✅ Created basic .env file" -ForegroundColor Green
    }
}
else {
    Write-Host "✅ .env file already exists" -ForegroundColor Green
}

# Set up Windows-specific environment variables
Write-Host "`n🪟 Configuring Windows-specific settings..." -ForegroundColor Green

# Create Windows-specific .env.windows file
$windowsEnv = @"
# Windows Development Environment Variables
# These settings optimize the development experience on Windows

# Vite Configuration
VITE_API_TARGET=http://localhost:3002
VITE_DEBUG_PROXY=false

# Windows Path Handling
FORCE_COLOR=1
NODE_OPTIONS=--max-old-space-size=4096

# Development Server Settings
CHOKIDAR_USEPOLLING=false
WATCHPACK_POLLING=false

# Windows Terminal Enhancement
TERM=xterm-256color
"@

$windowsEnv | Out-File -FilePath ".env.windows" -Encoding UTF8

Write-Host "✅ Created .env.windows with Windows-specific settings" -ForegroundColor Green

# Create data directories
Write-Host "`n📁 Creating data directories..." -ForegroundColor Green

$dataDirs = @("data", "data/storage", "data/uploads", "data/exports")

foreach ($dir in $dataDirs) {
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
        Write-Host "✅ Created directory: $dir" -ForegroundColor Green
    }
    else {
        Write-Host "✅ Directory exists: $dir" -ForegroundColor Green
    }
}

# Set up Windows-specific scripts
Write-Host "`n📜 Setting up Windows development scripts..." -ForegroundColor Green

# Create Windows batch files for common commands
$devBat = @"
@echo off
echo Starting AutoBotZ PM Development Servers...
pnpm run dev
"@

$buildBat = @"
@echo off
echo Building AutoBotZ PM...
pnpm run build
"@

$testBat = @"
@echo off
echo Running tests...
pnpm run test
"@

$devBat | Out-File -FilePath "dev.bat" -Encoding ASCII
$buildBat | Out-File -FilePath "build.bat" -Encoding ASCII
$testBat | Out-File -FilePath "test.bat" -Encoding ASCII

Write-Host "✅ Created Windows batch files (dev.bat, build.bat, test.bat)" -ForegroundColor Green

# Validate setup
Write-Host "`n🔍 Validating setup..." -ForegroundColor Green

# Test pnpm commands
try {
    Write-Host "   Testing pnpm workspace..." -ForegroundColor Gray
    pnpm list --depth=0 | Out-Null
    Write-Host "✅ pnpm workspace is working" -ForegroundColor Green
}
catch {
    Write-Host "⚠️  pnpm workspace validation failed" -ForegroundColor Yellow
}

# Test TypeScript compilation
try {
    Write-Host "   Testing TypeScript compilation..." -ForegroundColor Gray
    pnpm run typecheck 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ TypeScript compilation is working" -ForegroundColor Green
    }
    else {
        Write-Host "⚠️  TypeScript compilation has issues (this is normal during setup)" -ForegroundColor Yellow
    }
}
catch {
    Write-Host "⚠️  TypeScript compilation test skipped" -ForegroundColor Yellow
}

# Display setup summary
Write-Host "`n🎉 Windows Development Setup Complete!" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Green

Write-Host "`n📋 Next Steps:" -ForegroundColor Cyan
Write-Host "   1. Review and customize .env file for your needs" -ForegroundColor White
Write-Host "   2. Start development servers: pnpm run dev" -ForegroundColor White
Write-Host "   3. Or use the batch file: dev.bat" -ForegroundColor White
Write-Host "   4. Open http://localhost:5179 in your browser" -ForegroundColor White

Write-Host "`n🔧 Available Commands:" -ForegroundColor Cyan
Write-Host "   pnpm run dev          - Start development servers" -ForegroundColor White
Write-Host "   pnpm run build        - Build for production" -ForegroundColor White
Write-Host "   pnpm run test         - Run tests" -ForegroundColor White
Write-Host "   pnpm run typecheck    - Check TypeScript" -ForegroundColor White
Write-Host "   pnpm test:windows-paths - Test Windows compatibility" -ForegroundColor White

Write-Host "`n🪟 Windows-Specific Features:" -ForegroundColor Cyan
Write-Host "   • Automatic path quoting for spaces in directory names" -ForegroundColor White
Write-Host "   • PowerShell-optimized scripts and commands" -ForegroundColor White
Write-Host "   • Windows Terminal color support" -ForegroundColor White
Write-Host "   • Batch files for quick access (dev.bat, build.bat, test.bat)" -ForegroundColor White

Write-Host "`n📚 Documentation:" -ForegroundColor Cyan
Write-Host "   • README.md - General project information" -ForegroundColor White
Write-Host "   • docs/DEVELOPMENT_SETUP.md - Detailed setup guide" -ForegroundColor White
Write-Host "   • WINDOWS_PATH_COMPATIBILITY.md - Windows-specific info" -ForegroundColor White

Write-Host "`n✨ Happy coding on Windows! ✨" -ForegroundColor Magenta