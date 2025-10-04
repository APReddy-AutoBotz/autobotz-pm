#!/usr/bin/env pwsh

<#
.SYNOPSIS
    Windows Production Build Script
.DESCRIPTION
    Builds AutoBotZ PM for production deployment on Windows with proper path handling,
    optimization, and validation.
.EXAMPLE
    .\scripts\windows-build.ps1
.EXAMPLE
    .\scripts\windows-build.ps1 -SkipTests -Verbose
#>

param(
    [switch]$SkipTests,
    [switch]$SkipLinting,
    [switch]$SkipTypeCheck,
    [switch]$Verbose,
    [string]$OutputDir = "dist",
    [string]$Environment = "production"
)

# Set error action preference
$ErrorActionPreference = "Stop"

# Enable verbose output if requested
if ($Verbose) {
    $VerbosePreference = "Continue"
}

Write-Host "🏗️  AutoBotZ PM - Windows Production Build" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan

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

# Function to measure execution time
function Measure-Step {
    param(
        [string]$Name,
        [scriptblock]$ScriptBlock
    )
    
    Write-Host "`n🔄 $Name..." -ForegroundColor Green
    $stopwatch = [System.Diagnostics.Stopwatch]::StartNew()
    
    try {
        & $ScriptBlock
        $stopwatch.Stop()
        Write-Host "✅ $Name completed in $($stopwatch.Elapsed.TotalSeconds.ToString('F2'))s" -ForegroundColor Green
    }
    catch {
        $stopwatch.Stop()
        Write-Host "❌ $Name failed after $($stopwatch.Elapsed.TotalSeconds.ToString('F2'))s" -ForegroundColor Red
        throw
    }
}

# Validate environment
Write-Host "`n🔍 Validating build environment..." -ForegroundColor Green

if (-not (Test-Command "node")) {
    Write-Host "❌ Node.js is not installed or not in PATH" -ForegroundColor Red
    exit 1
}

if (-not (Test-Command "pnpm")) {
    Write-Host "❌ pnpm is not installed or not in PATH" -ForegroundColor Red
    exit 1
}

$nodeVersion = node --version
$pnpmVersion = pnpm --version
Write-Host "✅ Node.js: $nodeVersion" -ForegroundColor Green
Write-Host "✅ pnpm: $pnpmVersion" -ForegroundColor Green

# Set environment variables for production build
$env:NODE_ENV = $Environment
$env:VITE_NODE_ENV = $Environment

Write-Host "✅ Environment: $Environment" -ForegroundColor Green

# Clean previous builds
Measure-Step "Cleaning previous builds" {
    if (Test-Path $OutputDir) {
        Remove-Item -Recurse -Force $OutputDir
        Write-Host "   Removed existing $OutputDir directory" -ForegroundColor Gray
    }
    
    # Clean workspace build artifacts
    $buildDirs = @("apps/web/dist", "apps/api/dist", "packages/*/dist")
    foreach ($pattern in $buildDirs) {
        Get-ChildItem -Path $pattern -ErrorAction SilentlyContinue | ForEach-Object {
            Remove-Item -Recurse -Force $_.FullName
            Write-Host "   Cleaned $($_.FullName)" -ForegroundColor Gray
        }
    }
}

# Install dependencies
Measure-Step "Installing dependencies" {
    pnpm install --frozen-lockfile --prefer-offline
}

# Run linting
if (-not $SkipLinting) {
    Measure-Step "Running ESLint" {
        pnpm run lint:fix
    }
}

# Run type checking
if (-not $SkipTypeCheck) {
    Measure-Step "Type checking" {
        pnpm run typecheck
    }
}

# Run tests
if (-not $SkipTests) {
    Measure-Step "Running tests" {
        pnpm run test
    }
}

# Build packages in dependency order
Measure-Step "Building packages" {
    # Build types package first
    Write-Host "   Building @autobotz-pm/types..." -ForegroundColor Gray
    pnpm --filter @autobotz-pm/types build
    
    # Build database package
    Write-Host "   Building @autobotz-pm/db..." -ForegroundColor Gray
    pnpm --filter @autobotz-pm/db build
    
    # Build UI package
    Write-Host "   Building @autobotz-pm/ui..." -ForegroundColor Gray
    pnpm --filter @autobotz-pm/ui build
    
    # Build templates package
    Write-Host "   Building @autobotz-pm/templates..." -ForegroundColor Gray
    pnpm --filter @autobotz-pm/templates build
}

# Build applications
Measure-Step "Building API application" {
    pnpm --filter @autobotz-pm/api build
}

Measure-Step "Building Web application" {
    pnpm --filter @autobotz-pm/web build
}

# Create production distribution
Measure-Step "Creating production distribution" {
    # Create output directory structure
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
    New-Item -ItemType Directory -Path "$OutputDir/api" -Force | Out-Null
    New-Item -ItemType Directory -Path "$OutputDir/web" -Force | Out-Null
    New-Item -ItemType Directory -Path "$OutputDir/data" -Force | Out-Null
    
    # Copy API build
    if (Test-Path "apps/api/dist") {
        Copy-Item -Recurse "apps/api/dist/*" "$OutputDir/api/"
        Write-Host "   Copied API build to $OutputDir/api/" -ForegroundColor Gray
    }
    
    # Copy Web build
    if (Test-Path "apps/web/dist") {
        Copy-Item -Recurse "apps/web/dist/*" "$OutputDir/web/"
        Write-Host "   Copied Web build to $OutputDir/web/" -ForegroundColor Gray
    }
    
    # Copy package.json files for production dependencies
    Copy-Item "package.json" "$OutputDir/"
    Copy-Item "pnpm-lock.yaml" "$OutputDir/"
    Copy-Item "pnpm-workspace.yaml" "$OutputDir/"
    
    # Copy essential configuration files
    $configFiles = @(
        "docker-compose.prod.yml",
        ".env.production.example",
        "scripts/backup.sh",
        "scripts/restore.sh"
    )
    
    foreach ($file in $configFiles) {
        if (Test-Path $file) {
            Copy-Item $file "$OutputDir/"
            Write-Host "   Copied $file" -ForegroundColor Gray
        }
    }
    
    # Create data directories
    $dataDirs = @("storage", "uploads", "exports", "backups")
    foreach ($dir in $dataDirs) {
        New-Item -ItemType Directory -Path "$OutputDir/data/$dir" -Force | Out-Null
        # Create .gitkeep files
        New-Item -ItemType File -Path "$OutputDir/data/$dir/.gitkeep" -Force | Out-Null
    }
    
    Write-Host "   Created data directories with .gitkeep files" -ForegroundColor Gray
}

# Generate build metadata
Measure-Step "Generating build metadata" {
    $buildInfo = @{
        version = (Get-Content "package.json" | ConvertFrom-Json).version
        buildDate = Get-Date -Format "yyyy-MM-ddTHH:mm:ssZ"
        buildEnvironment = $Environment
        nodeVersion = $nodeVersion
        pnpmVersion = $pnpmVersion
        platform = "win32"
        architecture = $env:PROCESSOR_ARCHITECTURE
        buildMachine = $env:COMPUTERNAME
        gitCommit = if (Test-Command "git") { git rev-parse HEAD 2>$null } else { "unknown" }
        gitBranch = if (Test-Command "git") { git branch --show-current 2>$null } else { "unknown" }
    }
    
    $buildInfo | ConvertTo-Json -Depth 2 | Out-File -FilePath "$OutputDir/build-info.json" -Encoding UTF8
    Write-Host "   Generated build-info.json" -ForegroundColor Gray
}

# Validate build output
Measure-Step "Validating build output" {
    $requiredFiles = @(
        "$OutputDir/web/index.html",
        "$OutputDir/api/index.js",
        "$OutputDir/package.json",
        "$OutputDir/build-info.json"
    )
    
    foreach ($file in $requiredFiles) {
        if (-not (Test-Path $file)) {
            throw "Required build file missing: $file"
        }
        Write-Host "   ✅ $file" -ForegroundColor Gray
    }
    
    # Check web build assets
    $webAssets = Get-ChildItem "$OutputDir/web/assets" -ErrorAction SilentlyContinue
    if ($webAssets.Count -eq 0) {
        throw "No web assets found in build output"
    }
    Write-Host "   ✅ Web assets: $($webAssets.Count) files" -ForegroundColor Gray
    
    # Calculate build size
    $buildSize = (Get-ChildItem -Recurse $OutputDir | Measure-Object -Property Length -Sum).Sum
    $buildSizeMB = [math]::Round($buildSize / 1MB, 2)
    Write-Host "   ✅ Total build size: $buildSizeMB MB" -ForegroundColor Gray
}

# Create Windows deployment scripts
Measure-Step "Creating Windows deployment scripts" {
    # Create start script
    @"
@echo off
echo Starting AutoBotZ PM Production Server...
cd /d "%~dp0"
set NODE_ENV=production
node api/index.js
"@ | Out-File -FilePath "$OutputDir/start.bat" -Encoding ASCII

    # Create install script
    @"
@echo off
echo Installing AutoBotZ PM Production Dependencies...
cd /d "%~dp0"
pnpm install --prod --frozen-lockfile
echo Installation complete!
pause
"@ | Out-File -FilePath "$OutputDir/install.bat" -Encoding ASCII

    # Create PowerShell deployment script
    $startScript = @"
#!/usr/bin/env pwsh

# AutoBotZ PM Windows Deployment Script
param(
    [string]`$Port = "3000",
    [string]`$Environment = "production"
)

Write-Host "🚀 Starting AutoBotZ PM Production Server" -ForegroundColor Green
Write-Host "Port: `$Port" -ForegroundColor Cyan
Write-Host "Environment: `$Environment" -ForegroundColor Cyan

`$env:NODE_ENV = `$Environment
`$env:PORT = `$Port

# Start the server
node api/index.js
"@
    $startScript | Out-File -FilePath "$OutputDir/start.ps1" -Encoding UTF8

    Write-Host "   Created Windows deployment scripts" -ForegroundColor Gray
}

# Generate deployment documentation
Measure-Step "Generating deployment documentation" {
    $version = (Get-Content "package.json" | ConvertFrom-Json).version
    $buildDate = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    
    $deploymentDoc = @"
# AutoBotZ PM - Windows Production Deployment

## Build Information
- Version: $version
- Build Date: $buildDate
- Environment: $Environment
- Platform: Windows

## Quick Start

### Option 1: Batch Files (Recommended)
1. Run install.bat to install production dependencies
2. Configure environment variables in .env file
3. Run start.bat to start the server

### Option 2: PowerShell
1. pnpm install --prod --frozen-lockfile
2. Configure environment variables
3. .\start.ps1 -Port 3000

### Option 3: Manual
1. pnpm install --prod --frozen-lockfile
2. set NODE_ENV=production
3. node api/index.js

## Environment Configuration

Create a .env file with the following variables:

```
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://user:password@localhost:5432/autobotz_pm
JWT_SECRET=your-secure-jwt-secret-here
UPLOAD_DIR=./data/storage
```

## Directory Structure

```
$OutputDir/
├── api/                 # API server build
├── web/                 # Web application build
├── data/                # Data directories
│   ├── storage/         # File uploads
│   ├── uploads/         # Temporary uploads
│   ├── exports/         # Export files
│   └── backups/         # Database backups
├── package.json         # Dependencies
├── pnpm-lock.yaml       # Lock file
├── build-info.json      # Build metadata
├── start.bat            # Windows start script
├── install.bat          # Windows install script
└── start.ps1            # PowerShell start script
```

## System Requirements

- Windows 10/11 or Windows Server 2019+
- Node.js 18.18.0 or later
- pnpm 8.0.0 or later
- PostgreSQL 13+ (for database)

## Troubleshooting

### Common Issues

1. **Port already in use**: Change the PORT environment variable
2. **Database connection failed**: Check DATABASE_URL configuration
3. **Permission denied**: Run as administrator or check file permissions
4. **Module not found**: Run install.bat to install dependencies

### Logs

Application logs are written to:
- Console output (stdout/stderr)
- Windows Event Log (if configured)

### Support

For support and documentation, visit:
- Project README: README.md
- Development Setup: docs/DEVELOPMENT_SETUP.md
- Windows Compatibility: WINDOWS_PATH_COMPATIBILITY.md
"@
    
    $deploymentDoc | Out-File -FilePath "$OutputDir/DEPLOYMENT.md" -Encoding UTF8
    Write-Host "   Generated DEPLOYMENT.md" -ForegroundColor Gray
}

# Display build summary
$totalTime = [System.Diagnostics.Stopwatch]::StartNew()
$totalTime.Stop()

Write-Host "`n🎉 Windows Production Build Complete!" -ForegroundColor Green
Write-Host "====================================" -ForegroundColor Green

Write-Host "`n📊 Build Summary:" -ForegroundColor Cyan
Write-Host "   Output Directory: $OutputDir" -ForegroundColor White
Write-Host "   Environment: $Environment" -ForegroundColor White
Write-Host "   Node.js: $nodeVersion" -ForegroundColor White
Write-Host "   pnpm: $pnpmVersion" -ForegroundColor White

# Calculate and display build size
$buildSize = (Get-ChildItem -Recurse $OutputDir | Measure-Object -Property Length -Sum).Sum
$buildSizeMB = [math]::Round($buildSize / 1MB, 2)
Write-Host "   Build Size: $buildSizeMB MB" -ForegroundColor White

Write-Host "`n📁 Output Structure:" -ForegroundColor Cyan
Get-ChildItem $OutputDir | ForEach-Object {
    if ($_.PSIsContainer) {
        $itemCount = (Get-ChildItem $_.FullName -Recurse).Count
        Write-Host "   📁 $($_.Name)/ ($itemCount items)" -ForegroundColor White
    } else {
        $sizeMB = [math]::Round($_.Length / 1MB, 2)
        Write-Host "   📄 $($_.Name) ($sizeMB MB)" -ForegroundColor White
    }
}

Write-Host "`n🚀 Next Steps:" -ForegroundColor Cyan
Write-Host "   1. Copy the $OutputDir folder to your production server" -ForegroundColor White
Write-Host "   2. Run install.bat to install production dependencies" -ForegroundColor White
Write-Host "   3. Configure environment variables in .env file" -ForegroundColor White
Write-Host "   4. Run start.bat to start the production server" -ForegroundColor White

Write-Host "`n📚 Documentation:" -ForegroundColor Cyan
Write-Host "   • $OutputDir/DEPLOYMENT.md - Deployment instructions" -ForegroundColor White
Write-Host "   • $OutputDir/build-info.json - Build metadata" -ForegroundColor White

Write-Host "`n✨ Build completed successfully! ✨" -ForegroundColor Magenta