#!/usr/bin/env pwsh

# AutoBotZ PM - Simple Windows Development Setup Script

param(
    [switch]$SkipNodeCheck,
    [switch]$SkipDependencies,
    [switch]$Verbose
)

$ErrorActionPreference = "Stop"

Write-Host "AutoBotZ PM - Windows Development Setup" -ForegroundColor Cyan
Write-Host "=======================================" -ForegroundColor Cyan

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

# Check Node.js installation
if (-not $SkipNodeCheck) {
    Write-Host "Checking Node.js installation..." -ForegroundColor Green
    
    if (-not (Test-Command "node")) {
        Write-Host "ERROR: Node.js is not installed or not in PATH" -ForegroundColor Red
        Write-Host "Please install Node.js 18.18.0 or later from https://nodejs.org/" -ForegroundColor Yellow
        exit 1
    }
    
    $nodeVersion = node --version
    Write-Host "Node.js version: $nodeVersion" -ForegroundColor Green
}

# Check pnpm installation
Write-Host "Checking pnpm installation..." -ForegroundColor Green

if (-not (Test-Command "pnpm")) {
    Write-Host "pnpm is not installed. Installing via npm..." -ForegroundColor Yellow
    
    try {
        npm install -g pnpm
        Write-Host "pnpm installed successfully" -ForegroundColor Green
    }
    catch {
        Write-Host "Failed to install pnpm: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host "Please install pnpm manually: npm install -g pnpm" -ForegroundColor Yellow
        exit 1
    }
}

$pnpmVersion = pnpm --version
Write-Host "pnpm version: $pnpmVersion" -ForegroundColor Green

# Install dependencies
if (-not $SkipDependencies) {
    Write-Host "Installing dependencies..." -ForegroundColor Green
    
    try {
        pnpm install --frozen-lockfile --prefer-offline
        Write-Host "Dependencies installed successfully" -ForegroundColor Green
    }
    catch {
        Write-Host "Failed to install dependencies: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host "Try running: pnpm install --no-frozen-lockfile" -ForegroundColor Yellow
        exit 1
    }
}

# Set up environment files
Write-Host "Setting up environment files..." -ForegroundColor Green

# Copy .env.example to .env if it doesn't exist
if (-not (Test-Path ".env")) {
    if (Test-Path ".env.example") {
        Copy-Item ".env.example" ".env"
        Write-Host "Created .env from .env.example" -ForegroundColor Green
    }
    else {
        Write-Host ".env.example not found, creating basic .env" -ForegroundColor Yellow
        $basicEnv = @"
# AutoBotZ PM Environment Configuration
NODE_ENV=development
DEMO_MODE=true
VITE_API_BASE=/api
VITE_DEMO_MODE=true
DISABLE_SHORTCUTS=false
"@
        $basicEnv | Out-File -FilePath ".env" -Encoding UTF8
        Write-Host "Created basic .env file" -ForegroundColor Green
    }
}
else {
    Write-Host ".env file already exists" -ForegroundColor Green
}

# Create data directories
Write-Host "Creating data directories..." -ForegroundColor Green

$dataDirs = @("data", "data/storage", "data/uploads", "data/exports")

foreach ($dir in $dataDirs) {
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
        Write-Host "Created directory: $dir" -ForegroundColor Green
    }
    else {
        Write-Host "Directory exists: $dir" -ForegroundColor Green
    }
}

# Create Windows batch files for common commands
Write-Host "Setting up Windows development scripts..." -ForegroundColor Green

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

Write-Host "Created Windows batch files (dev.bat, build.bat, test.bat)" -ForegroundColor Green

# Validate setup
Write-Host "Validating setup..." -ForegroundColor Green

# Test pnpm commands
try {
    Write-Host "Testing pnpm workspace..." -ForegroundColor Gray
    pnpm list --depth=0 | Out-Null
    Write-Host "pnpm workspace is working" -ForegroundColor Green
}
catch {
    Write-Host "pnpm workspace validation failed" -ForegroundColor Yellow
}

# Display setup summary
Write-Host "Windows Development Setup Complete!" -ForegroundColor Green
Write-Host "====================================" -ForegroundColor Green

Write-Host "Next Steps:" -ForegroundColor Cyan
Write-Host "1. Review and customize .env file for your needs" -ForegroundColor White
Write-Host "2. Start development servers: pnpm run dev" -ForegroundColor White
Write-Host "3. Or use the batch file: dev.bat" -ForegroundColor White
Write-Host "4. Open http://localhost:5179 in your browser" -ForegroundColor White

Write-Host "Available Commands:" -ForegroundColor Cyan
Write-Host "pnpm run dev          - Start development servers" -ForegroundColor White
Write-Host "pnpm run build        - Build for production" -ForegroundColor White
Write-Host "pnpm run test         - Run tests" -ForegroundColor White
Write-Host "pnpm run typecheck    - Check TypeScript" -ForegroundColor White
Write-Host "pnpm test:windows-paths - Test Windows compatibility" -ForegroundColor White

Write-Host "Happy coding on Windows!" -ForegroundColor Magenta