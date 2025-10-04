#!/usr/bin/env pwsh

<#
.SYNOPSIS
    Windows Development Troubleshooting Script
.DESCRIPTION
    Diagnoses and fixes common Windows development issues for AutoBotZ PM
.EXAMPLE
    .\scripts\windows-troubleshoot.ps1
.EXAMPLE
    .\scripts\windows-troubleshoot.ps1 -Fix -Verbose
#>

param(
    [switch]$Fix,
    [switch]$Verbose,
    [switch]$CheckPorts,
    [switch]$CheckPermissions,
    [switch]$CheckFirewall
)

# Set error action preference
$ErrorActionPreference = "Continue"

# Enable verbose output if requested
if ($Verbose) {
    $VerbosePreference = "Continue"
}

Write-Host "🔧 AutoBotZ PM - Windows Troubleshooting" -ForegroundColor Cyan
Write-Host "=======================================" -ForegroundColor Cyan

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

# Function to test port availability
function Test-Port {
    param(
        [int]$Port,
        [string]$Description = "Port"
    )
    
    try {
        $connection = Test-NetConnection -ComputerName "localhost" -Port $Port -InformationLevel Quiet -WarningAction SilentlyContinue
        return $connection
    }
    catch {
        return $false
    }
}

# Function to get process using port
function Get-PortProcess {
    param([int]$Port)
    
    try {
        $process = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue | 
                   Select-Object -First 1 | 
                   ForEach-Object { Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue }
        return $process
    }
    catch {
        return $null
    }
}

# System Information
Write-Host "`n💻 System Information" -ForegroundColor Green
Write-Host "OS: $((Get-CimInstance Win32_OperatingSystem).Caption)" -ForegroundColor White
Write-Host "Version: $((Get-CimInstance Win32_OperatingSystem).Version)" -ForegroundColor White
Write-Host "Architecture: $env:PROCESSOR_ARCHITECTURE" -ForegroundColor White
Write-Host "PowerShell: $($PSVersionTable.PSVersion)" -ForegroundColor White
Write-Host "Administrator: $(if (Test-Administrator) { 'Yes' } else { 'No' })" -ForegroundColor White

# Check Node.js and pnpm
Write-Host "`n📦 Development Tools" -ForegroundColor Green

$nodeInstalled = Test-Command "node"
$pnpmInstalled = Test-Command "pnpm"
$gitInstalled = Test-Command "git"

Write-Host "Node.js: $(if ($nodeInstalled) { 'Installed (' + (node --version) + ')' } else { 'Not Found' })" -ForegroundColor $(if ($nodeInstalled) { 'Green' } else { 'Red' })
Write-Host "pnpm: $(if ($pnpmInstalled) { 'Installed (' + (pnpm --version) + ')' } else { 'Not Found' })" -ForegroundColor $(if ($pnpmInstalled) { 'Green' } else { 'Red' })
Write-Host "Git: $(if ($gitInstalled) { 'Installed (' + (git --version) + ')' } else { 'Not Found' })" -ForegroundColor $(if ($gitInstalled) { 'Green' } else { 'Red' })

# Check ports
if ($CheckPorts -or $true) {
    Write-Host "`n🔌 Port Status" -ForegroundColor Green
    
    $ports = @(
        @{ Port = 5179; Description = "Vite Dev Server" },
        @{ Port = 3002; Description = "API Server" },
        @{ Port = 5432; Description = "PostgreSQL" },
        @{ Port = 6379; Description = "Redis" }
    )
    
    foreach ($portInfo in $ports) {
        $port = $portInfo.Port
        $desc = $portInfo.Description
        $inUse = Test-Port -Port $port
        
        if ($inUse) {
            $process = Get-PortProcess -Port $port
            $processName = if ($process) { $process.ProcessName } else { "Unknown" }
            Write-Host "$desc (Port $port): In Use by $processName" -ForegroundColor Yellow
            
            if ($Fix -and $processName -eq "node") {
                Write-Host "   Attempting to stop Node.js process..." -ForegroundColor Gray
                try {
                    Stop-Process -Name "node" -Force -ErrorAction SilentlyContinue
                    Write-Host "   ✅ Stopped Node.js processes" -ForegroundColor Green
                }
                catch {
                    Write-Host "   ❌ Failed to stop processes" -ForegroundColor Red
                }
            }
        }
        else {
            Write-Host "$desc (Port $port): Available" -ForegroundColor Green
        }
    }
}

# Check file permissions
if ($CheckPermissions -or $true) {
    Write-Host "`n📁 File Permissions" -ForegroundColor Green
    
    $directories = @(".", "apps", "packages", "data", "node_modules")
    
    foreach ($dir in $directories) {
        if (Test-Path $dir) {
            try {
                $acl = Get-Acl $dir -ErrorAction Stop
                $hasWriteAccess = $acl.Access | Where-Object { 
                    $_.IdentityReference -eq [System.Security.Principal.WindowsIdentity]::GetCurrent().Name -and 
                    $_.FileSystemRights -match "Write|FullControl" 
                }
                
                Write-Host "$dir: $(if ($hasWriteAccess) { 'Writable' } else { 'Read-Only' })" -ForegroundColor $(if ($hasWriteAccess) { 'Green' } else { 'Yellow' })
            }
            catch {
                Write-Host "$dir: Permission Check Failed" -ForegroundColor Red
            }
        }
        else {
            Write-Host "$dir: Not Found" -ForegroundColor Gray
        }
    }
}

# Check Windows Defender and Firewall
if ($CheckFirewall -or $true) {
    Write-Host "`n🛡️  Security Settings" -ForegroundColor Green
    
    # Check Windows Defender
    try {
        $defenderStatus = Get-MpComputerStatus -ErrorAction SilentlyContinue
        if ($defenderStatus) {
            Write-Host "Windows Defender: $(if ($defenderStatus.RealTimeProtectionEnabled) { 'Enabled' } else { 'Disabled' })" -ForegroundColor $(if ($defenderStatus.RealTimeProtectionEnabled) { 'Yellow' } else { 'Green' })
            
            if ($defenderStatus.RealTimeProtectionEnabled) {
                Write-Host "   💡 Consider adding project folder to Defender exclusions for better performance" -ForegroundColor Gray
            }
        }
    }
    catch {
        Write-Host "Windows Defender: Status Unknown" -ForegroundColor Gray
    }
    
    # Check Firewall
    try {
        $firewallProfiles = Get-NetFirewallProfile -ErrorAction SilentlyContinue
        if ($firewallProfiles) {
            $enabledProfiles = $firewallProfiles | Where-Object { $_.Enabled -eq $true }
            Write-Host "Windows Firewall: $($enabledProfiles.Count) profiles enabled" -ForegroundColor $(if ($enabledProfiles.Count -gt 0) { 'Yellow' } else { 'Green' })
            
            if ($enabledProfiles.Count -gt 0) {
                Write-Host "   💡 May need to allow Node.js through firewall for development" -ForegroundColor Gray
            }
        }
    }
    catch {
        Write-Host "Windows Firewall: Status Unknown" -ForegroundColor Gray
    }
}

# Check environment variables
Write-Host "`n🌍 Environment Variables" -ForegroundColor Green

$envVars = @(
    "NODE_ENV",
    "VITE_API_BASE",
    "DEMO_MODE",
    "PATH"
)

foreach ($var in $envVars) {
    $value = [Environment]::GetEnvironmentVariable($var)
    if ($value) {
        $displayValue = if ($var -eq "PATH") { "Set ($(($value -split ';').Count) entries)" } else { $value }
        Write-Host "$var: $displayValue" -ForegroundColor Green
    }
    else {
        Write-Host "$var: Not Set" -ForegroundColor Gray
    }
}

# Check project structure
Write-Host "`n📂 Project Structure" -ForegroundColor Green

$requiredFiles = @(
    "package.json",
    "pnpm-lock.yaml",
    "apps/web/package.json",
    "apps/api/package.json",
    ".env.example"
)

foreach ($file in $requiredFiles) {
    $exists = Test-Path $file
    Write-Host "$file: $(if ($exists) { 'Found' } else { 'Missing' })" -ForegroundColor $(if ($exists) { 'Green' } else { 'Red' })
}

# Check dependencies
Write-Host "`n📦 Dependencies" -ForegroundColor Green

if (Test-Path "node_modules") {
    $nodeModulesSize = (Get-ChildItem -Recurse "node_modules" | Measure-Object -Property Length -Sum).Sum
    $nodeModulesSizeMB = [math]::Round($nodeModulesSize / 1MB, 2)
    Write-Host "node_modules: $nodeModulesSizeMB MB" -ForegroundColor Green
}
else {
    Write-Host "node_modules: Not Found" -ForegroundColor Red
    
    if ($Fix) {
        Write-Host "   Installing dependencies..." -ForegroundColor Gray
        try {
            pnpm install --frozen-lockfile
            Write-Host "   ✅ Dependencies installed" -ForegroundColor Green
        }
        catch {
            Write-Host "   ❌ Failed to install dependencies" -ForegroundColor Red
        }
    }
}

# Performance checks
Write-Host "`n⚡ Performance" -ForegroundColor Green

# Check available memory
$memory = Get-CimInstance Win32_OperatingSystem
$freeMemoryGB = [math]::Round($memory.FreePhysicalMemory / 1MB, 2)
$totalMemoryGB = [math]::Round($memory.TotalVisibleMemorySize / 1MB, 2)
Write-Host "Available Memory: $freeMemoryGB GB / $totalMemoryGB GB" -ForegroundColor $(if ($freeMemoryGB -gt 2) { 'Green' } else { 'Yellow' })

# Check disk space
$disk = Get-CimInstance Win32_LogicalDisk | Where-Object { $_.DeviceID -eq "C:" }
if ($disk) {
    $freeDiskGB = [math]::Round($disk.FreeSpace / 1GB, 2)
    $totalDiskGB = [math]::Round($disk.Size / 1GB, 2)
    Write-Host "Available Disk Space: $freeDiskGB GB / $totalDiskGB GB" -ForegroundColor $(if ($freeDiskGB -gt 5) { 'Green' } else { 'Yellow' })
}

# Common fixes
if ($Fix) {
    Write-Host "`n🔧 Applying Common Fixes" -ForegroundColor Green
    
    # Create data directories
    $dataDirs = @("data", "data/storage", "data/uploads", "data/exports", "logs")
    foreach ($dir in $dataDirs) {
        if (-not (Test-Path $dir)) {
            New-Item -ItemType Directory -Path $dir -Force | Out-Null
            Write-Host "   Created directory: $dir" -ForegroundColor Green
        }
    }
    
    # Copy environment file
    if (-not (Test-Path ".env") -and (Test-Path ".env.example")) {
        Copy-Item ".env.example" ".env"
        Write-Host "   Created .env from .env.example" -ForegroundColor Green
    }
    
    # Set Windows-specific environment variables
    if (-not (Test-Path ".env.windows") -and (Test-Path ".env.windows.example")) {
        Copy-Item ".env.windows.example" ".env.windows"
        Write-Host "   Created .env.windows from example" -ForegroundColor Green
    }
}

# Recommendations
Write-Host "`n💡 Recommendations" -ForegroundColor Cyan

$recommendations = @()

if (-not $nodeInstalled) {
    $recommendations += "Install Node.js 18.18.0+ from https://nodejs.org/"
}

if (-not $pnpmInstalled) {
    $recommendations += "Install pnpm: npm install -g pnpm"
}

if (-not (Test-Path "node_modules")) {
    $recommendations += "Install dependencies: pnpm install"
}

if (Test-Administrator) {
    $recommendations += "Consider running as regular user for better security"
}

$defenderEnabled = try { (Get-MpComputerStatus).RealTimeProtectionEnabled } catch { $false }
if ($defenderEnabled) {
    $recommendations += "Add project folder to Windows Defender exclusions for better performance"
}

if ($freeMemoryGB -lt 2) {
    $recommendations += "Close other applications to free up memory (recommended: 4GB+ available)"
}

if ($freeDiskGB -lt 5) {
    $recommendations += "Free up disk space (recommended: 10GB+ available)"
}

if ($recommendations.Count -eq 0) {
    Write-Host "✅ No issues found! Your Windows development environment looks good." -ForegroundColor Green
}
else {
    foreach ($rec in $recommendations) {
        Write-Host "• $rec" -ForegroundColor Yellow
    }
}

# Summary
Write-Host "`n📋 Troubleshooting Summary" -ForegroundColor Cyan
Write-Host "=========================" -ForegroundColor Cyan

Write-Host "`n🔧 Quick Commands:" -ForegroundColor White
Write-Host "   pnpm run setup:windows     - Run Windows setup script" -ForegroundColor Gray
Write-Host "   pnpm run dev               - Start development servers" -ForegroundColor Gray
Write-Host "   pnpm test:windows-paths    - Test Windows path compatibility" -ForegroundColor Gray
Write-Host "   pnpm run build:windows     - Build for Windows production" -ForegroundColor Gray

Write-Host "`n📚 Documentation:" -ForegroundColor White
Write-Host "   docs/DEVELOPMENT_SETUP.md        - Setup guide" -ForegroundColor Gray
Write-Host "   WINDOWS_PATH_COMPATIBILITY.md    - Windows-specific info" -ForegroundColor Gray
Write-Host "   docs/TROUBLESHOOTING.md          - General troubleshooting" -ForegroundColor Gray

Write-Host "`n🆘 Need Help?" -ForegroundColor White
Write-Host "   1. Check the documentation files above" -ForegroundColor Gray
Write-Host "   2. Run this script with -Fix to apply common fixes" -ForegroundColor Gray
Write-Host "   3. Check GitHub issues for known problems" -ForegroundColor Gray
Write-Host "   4. Create a new issue with the output of this script" -ForegroundColor Gray

Write-Host "`n✨ Happy coding on Windows! ✨" -ForegroundColor Magenta