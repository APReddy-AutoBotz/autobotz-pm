# AutoBotZ PM Deployment Guide

This guide covers deployment of AutoBotZ PM in various environments, with special focus on Windows-specific setup steps.

## 📋 Prerequisites

### Windows Requirements

1. **Docker Desktop for Windows**
   - Download from [Docker Desktop](https://www.docker.com/products/docker-desktop/)
   - Ensure WSL 2 backend is enabled
   - Minimum 4GB RAM allocated to Docker

2. **Git for Windows**
   - Download from [Git for Windows](https://gitforwindows.org/)
   - Includes Git Bash for Unix-like commands

3. **PowerShell 7+ (Recommended)**
   - Download from [PowerShell GitHub](https://github.com/PowerShell/PowerShell)
   - Better cross-platform compatibility

### Linux/macOS Requirements

1. **Docker and Docker Compose**
   ```bash
   # Ubuntu/Debian
   sudo apt-get update
   sudo apt-get install docker.io docker-compose

   # macOS (with Homebrew)
   brew install docker docker-compose
   ```

2. **Git**
   ```bash
   # Ubuntu/Debian
   sudo apt-get install git

   # macOS
   brew install git
   ```

## 🚀 Quick Deployment

### Windows PowerShell

```powershell
# Clone repository
git clone <repository-url>
cd autobotz-pm

# Copy environment file
Copy-Item .env.production.example .env.production

# Edit environment file (use your preferred editor)
notepad .env.production

# Start production services
docker-compose -f docker-compose.prod.yml up -d

# Check status
docker-compose -f docker-compose.prod.yml ps
```

### Windows Command Prompt

```cmd
REM Clone repository
git clone <repository-url>
cd autobotz-pm

REM Copy environment file
copy .env.production.example .env.production

REM Edit environment file
notepad .env.production

REM Start production services
docker-compose -f docker-compose.prod.yml up -d

REM Check status
docker-compose -f docker-compose.prod.yml ps
```

### Linux/macOS

```bash
# Clone repository
git clone <repository-url>
cd autobotz-pm

# Copy and edit environment file
cp .env.production.example .env.production
nano .env.production  # or vim, code, etc.

# Start production services
docker-compose -f docker-compose.prod.yml up -d

# Check status
docker-compose -f docker-compose.prod.yml ps
```

## ⚙️ Environment Configuration

### Required Environment Variables

Create `.env.production` with the following variables:

```bash
# Database Configuration
POSTGRES_DB=autobotz_pm
POSTGRES_USER=autobotz_pm
POSTGRES_PASSWORD=your_secure_database_password_here

# JWT Configuration (CRITICAL - Generate a secure secret)
JWT_SECRET=your_very_secure_jwt_secret_key_here_minimum_32_characters

# Optional AI Features
ENABLE_AI=0

# Web Server Port
WEB_PORT=80

# File Upload Configuration
UPLOAD_DIR=/app/data/storage
MAX_FILE_SIZE=10485760

# Logging
LOG_LEVEL=info

# Backup Configuration
BACKUP_RETENTION_DAYS=30
BACKUP_SCHEDULE="0 2 * * *"
```

### Generating Secure Secrets

#### Windows PowerShell
```powershell
# Generate JWT secret
[System.Web.Security.Membership]::GeneratePassword(32, 0)

# Or using .NET Core
Add-Type -AssemblyName System.Web
[System.Web.Security.Membership]::GeneratePassword(32, 0)

# Alternative: Use online generator or manual method
$bytes = New-Object byte[] 32
[System.Security.Cryptography.RNGCryptoServiceProvider]::Create().GetBytes($bytes)
[Convert]::ToBase64String($bytes)
```

#### Linux/macOS
```bash
# Generate JWT secret
openssl rand -base64 32

# Alternative
head -c 32 /dev/urandom | base64
```

## 🐳 Docker Deployment Options

### Option 1: Standard Production Deployment

```bash
# Windows PowerShell
docker-compose -f docker-compose.prod.yml up -d

# Check logs
docker-compose -f docker-compose.prod.yml logs -f
```

Services included:
- PostgreSQL database
- Node.js API server
- nginx web server
- Automated health checks

### Option 2: With SSL Proxy

```bash
# Start with nginx proxy for SSL termination
docker-compose -f docker-compose.prod.yml --profile proxy up -d
```

Additional setup required:
1. Configure SSL certificates in `nginx/ssl/`
2. Update `nginx/nginx.conf` with your domain
3. Ensure ports 80 and 443 are available

### Option 3: With Automated Backups

```bash
# Start with backup service
docker-compose -f docker-compose.prod.yml --profile backup up -d
```

Backup features:
- Automated PostgreSQL dumps
- Configurable retention period
- Backup verification
- Email notifications (optional)

### Option 4: Development Environment

```bash
# Start development environment with hot reloading
docker-compose up -d

# Access services
# Frontend: http://localhost:5173
# API: http://localhost:3000
# Database: localhost:5432
```

## 🔧 Windows-Specific Configuration

### Docker Desktop Settings

1. **Resources Configuration**
   - Memory: Minimum 4GB, recommended 8GB
   - CPU: Minimum 2 cores, recommended 4 cores
   - Disk: Ensure sufficient space for images and volumes

2. **WSL 2 Integration**
   - Enable WSL 2 based engine
   - Enable integration with default WSL distro
   - Consider using Ubuntu WSL for better compatibility

3. **File Sharing**
   - Ensure project directory is accessible to Docker
   - Add project path to Docker Desktop file sharing settings

### Windows Firewall Configuration

```powershell
# Allow Docker Desktop through firewall (run as Administrator)
New-NetFirewallRule -DisplayName "Docker Desktop" -Direction Inbound -Protocol TCP -LocalPort 80,443,3000,5173 -Action Allow

# Or use Windows Defender Firewall GUI:
# Control Panel > System and Security > Windows Defender Firewall > Allow an app
```

### Windows Path Considerations

When mounting volumes on Windows, use forward slashes or escape backslashes:

```yaml
# Correct
volumes:
  - ./data:/app/data
  - C:/autobotz-pm/backups:/backups

# Incorrect
volumes:
  - .\data:/app/data
  - C:\autobotz-pm\backups:/backups
```

### PowerShell Execution Policy

If you encounter script execution issues:

```powershell
# Check current policy
Get-ExecutionPolicy

# Set policy for current user (if needed)
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

## 🗄️ Database Setup

### PostgreSQL Configuration

#### Windows with Docker
```powershell
# Start only PostgreSQL for initial setup
docker-compose -f docker-compose.prod.yml up -d postgres

# Wait for database to be ready
docker-compose -f docker-compose.prod.yml exec postgres pg_isready -U autobotz_pm

# Run initial migration
docker-compose -f docker-compose.prod.yml exec api npm run db:migrate

# Seed with demo data (optional)
docker-compose -f docker-compose.prod.yml exec api npm run db:seed
```

#### External PostgreSQL
If using an external PostgreSQL instance:

1. Create database and user:
   ```sql
   CREATE DATABASE autobotz_pm;
   CREATE USER autobotz_pm WITH PASSWORD 'your_password';
   GRANT ALL PRIVILEGES ON DATABASE autobotz_pm TO autobotz_pm;
   ```

2. Update `DATABASE_URL` in `.env.production`:
   ```bash
   DATABASE_URL=postgresql://autobotz_pm:your_password@your_host:5432/autobotz_pm
   ```

3. Remove postgres service from docker-compose:
   ```yaml
   # Comment out or remove postgres service
   # postgres:
   #   image: postgres:15-alpine
   #   ...
   ```

### SQLite (Development Only)

For development or testing on Windows:

```powershell
# Use SQLite (default for development)
$env:DATABASE_URL = "file:./dev.db"

# Start without PostgreSQL
docker-compose up -d web api
```

## 🔒 Security Configuration

### SSL/TLS Setup

#### Option 1: Let's Encrypt with Certbot

```bash
# Install certbot (Linux)
sudo apt-get install certbot

# Generate certificates
sudo certbot certonly --standalone -d your-domain.com

# Copy certificates to nginx directory
sudo cp /etc/letsencrypt/live/your-domain.com/fullchain.pem nginx/ssl/
sudo cp /etc/letsencrypt/live/your-domain.com/privkey.pem nginx/ssl/
```

#### Option 2: Self-Signed Certificates (Development)

```bash
# Generate self-signed certificate
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/server.key \
  -out nginx/ssl/server.crt \
  -subj "/C=US/ST=State/L=City/O=Organization/CN=localhost"
```

#### Windows Certificate Generation
```powershell
# Using OpenSSL for Windows (install from https://slproweb.com/products/Win32OpenSSL.html)
& "C:\Program Files\OpenSSL-Win64\bin\openssl.exe" req -x509 -nodes -days 365 -newkey rsa:2048 -keyout nginx/ssl/server.key -out nginx/ssl/server.crt -subj "/C=US/ST=State/L=City/O=Organization/CN=localhost"
```

### Firewall Configuration

#### Windows Firewall
```powershell
# Allow HTTP and HTTPS
New-NetFirewallRule -DisplayName "AutoBotZ PM HTTP" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow
New-NetFirewallRule -DisplayName "AutoBotZ PM HTTPS" -Direction Inbound -Protocol TCP -LocalPort 443 -Action Allow
```

#### Linux iptables
```bash
# Allow HTTP and HTTPS
sudo iptables -A INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -A INPUT -p tcp --dport 443 -j ACCEPT
sudo iptables-save > /etc/iptables/rules.v4
```

## 📊 Monitoring and Maintenance

### Health Monitoring

#### Windows PowerShell
```powershell
# Check service health
Invoke-RestMethod -Uri "http://localhost:3000/health"
Invoke-RestMethod -Uri "http://localhost/health"

# Check Docker container status
docker-compose -f docker-compose.prod.yml ps

# View logs
docker-compose -f docker-compose.prod.yml logs -f api
```

#### Automated Health Checks
Create a PowerShell script for automated monitoring:

```powershell
# health-check.ps1
$apiHealth = try { 
    Invoke-RestMethod -Uri "http://localhost:3000/health" -TimeoutSec 5
    "OK"
} catch { 
    "FAILED" 
}

$webHealth = try { 
    Invoke-RestMethod -Uri "http://localhost/health" -TimeoutSec 5
    "OK"
} catch { 
    "FAILED" 
}

Write-Host "API Health: $apiHealth"
Write-Host "Web Health: $webHealth"

if ($apiHealth -eq "FAILED" -or $webHealth -eq "FAILED") {
    # Send notification or restart services
    Write-Host "Health check failed - consider restarting services"
    exit 1
}
```

### Backup and Restore

#### Automated Backups (Windows)
```powershell
# backup.ps1
$backupDir = "C:\autobotz-pm\backups"
$timestamp = Get-Date -Format "yyyy-MM-dd-HH-mm-ss"
$backupFile = "$backupDir\backup-$timestamp.sql"

# Create backup directory if it doesn't exist
if (!(Test-Path $backupDir)) {
    New-Item -ItemType Directory -Path $backupDir
}

# Create database backup
docker-compose -f docker-compose.prod.yml exec -T postgres pg_dump -U autobotz_pm autobotz_pm > $backupFile

# Compress backup
Compress-Archive -Path $backupFile -DestinationPath "$backupFile.zip"
Remove-Item $backupFile

Write-Host "Backup created: $backupFile.zip"
```

#### Restore from Backup
```powershell
# restore.ps1
param(
    [Parameter(Mandatory=$true)]
    [string]$BackupFile
)

# Extract if compressed
if ($BackupFile.EndsWith(".zip")) {
    $extractPath = $BackupFile.Replace(".zip", "")
    Expand-Archive -Path $BackupFile -DestinationPath (Split-Path $extractPath)
    $BackupFile = $extractPath
}

# Stop API service
docker-compose -f docker-compose.prod.yml stop api

# Restore database
Get-Content $BackupFile | docker-compose -f docker-compose.prod.yml exec -T postgres psql -U autobotz_pm autobotz_pm

# Start API service
docker-compose -f docker-compose.prod.yml start api

Write-Host "Database restored from: $BackupFile"
```

### Log Management

#### Windows Log Rotation
```powershell
# log-rotate.ps1
$logDir = "C:\autobotz-pm\logs"
$maxSize = 100MB
$maxFiles = 5

Get-ChildItem $logDir -Filter "*.log" | ForEach-Object {
    if ($_.Length -gt $maxSize) {
        # Rotate log file
        for ($i = $maxFiles; $i -gt 1; $i--) {
            $oldFile = "$($_.BaseName).$($i-1).log"
            $newFile = "$($_.BaseName).$i.log"
            if (Test-Path (Join-Path $logDir $oldFile)) {
                Move-Item (Join-Path $logDir $oldFile) (Join-Path $logDir $newFile) -Force
            }
        }
        Move-Item $_.FullName (Join-Path $logDir "$($_.BaseName).1.log") -Force
        New-Item -ItemType File -Path $_.FullName
    }
}
```

## 🔄 Updates and Maintenance

### Updating AutoBotZ PM

#### Windows PowerShell
```powershell
# Stop services
docker-compose -f docker-compose.prod.yml down

# Pull latest changes
git pull origin main

# Rebuild containers
docker-compose -f docker-compose.prod.yml build --no-cache

# Run database migrations
docker-compose -f docker-compose.prod.yml run --rm api npm run db:migrate

# Start services
docker-compose -f docker-compose.prod.yml up -d

# Verify deployment
docker-compose -f docker-compose.prod.yml ps
```

### Scheduled Maintenance

#### Windows Task Scheduler
1. Open Task Scheduler
2. Create Basic Task
3. Set trigger (e.g., daily at 2 AM)
4. Set action to run PowerShell script:
   ```
   Program: powershell.exe
   Arguments: -File "C:\autobotz-pm\scripts\maintenance.ps1"
   ```

#### Sample Maintenance Script
```powershell
# maintenance.ps1
$logFile = "C:\autobotz-pm\logs\maintenance.log"

function Write-Log {
    param($Message)
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    "$timestamp - $Message" | Out-File -FilePath $logFile -Append
}

Write-Log "Starting maintenance tasks"

# Backup database
& "C:\autobotz-pm\scripts\backup.ps1"

# Clean old logs
& "C:\autobotz-pm\scripts\log-rotate.ps1"

# Check disk space
$disk = Get-WmiObject -Class Win32_LogicalDisk -Filter "DeviceID='C:'"
$freeSpaceGB = [math]::Round($disk.FreeSpace / 1GB, 2)
Write-Log "Free disk space: $freeSpaceGB GB"

if ($freeSpaceGB -lt 5) {
    Write-Log "WARNING: Low disk space!"
    # Send notification or alert
}

# Health check
& "C:\autobotz-pm\scripts\health-check.ps1"

Write-Log "Maintenance tasks completed"
```

## 🚨 Troubleshooting

### Common Windows Issues

#### Docker Desktop Not Starting
1. Ensure Hyper-V is enabled
2. Check WSL 2 installation
3. Restart Docker Desktop as Administrator
4. Check Windows Event Viewer for errors

#### Port Conflicts
```powershell
# Check what's using port 80
netstat -ano | findstr :80

# Kill process using port (replace PID)
taskkill /PID <PID> /F
```

#### Permission Issues
```powershell
# Run PowerShell as Administrator
# Ensure Docker Desktop has proper permissions
# Check file/folder permissions in project directory
```

#### WSL 2 Issues
```bash
# Update WSL 2
wsl --update

# Restart WSL
wsl --shutdown
wsl

# Check WSL version
wsl -l -v
```

### Performance Issues

#### Memory Usage
```powershell
# Check Docker memory usage
docker stats

# Increase Docker Desktop memory allocation
# Docker Desktop > Settings > Resources > Memory
```

#### Disk Space
```powershell
# Clean Docker system
docker system prune -a

# Remove unused volumes
docker volume prune

# Check disk usage
docker system df
```

### Network Issues

#### DNS Resolution
```powershell
# Test DNS resolution
nslookup your-domain.com

# Flush DNS cache
ipconfig /flushdns
```

#### Firewall Blocking
```powershell
# Temporarily disable Windows Firewall (for testing)
Set-NetFirewallProfile -Profile Domain,Public,Private -Enabled False

# Re-enable after testing
Set-NetFirewallProfile -Profile Domain,Public,Private -Enabled True
```

## 📞 Support

### Getting Help

1. **Check logs first**:
   ```powershell
   docker-compose -f docker-compose.prod.yml logs -f
   ```

2. **Verify configuration**:
   ```powershell
   docker-compose -f docker-compose.prod.yml config
   ```

3. **Test connectivity**:
   ```powershell
   Test-NetConnection -ComputerName localhost -Port 3000
   Test-NetConnection -ComputerName localhost -Port 80
   ```

4. **Check system resources**:
   ```powershell
   Get-Counter "\Memory\Available MBytes"
   Get-Counter "\Processor(_Total)\% Processor Time"
   ```

### Creating Support Requests

When creating a support request, include:

1. **System Information**:
   ```powershell
   Get-ComputerInfo | Select-Object WindowsProductName, WindowsVersion, TotalPhysicalMemory
   docker --version
   docker-compose --version
   ```

2. **Service Status**:
   ```powershell
   docker-compose -f docker-compose.prod.yml ps
   ```

3. **Recent Logs**:
   ```powershell
   docker-compose -f docker-compose.prod.yml logs --tail=100
   ```

4. **Configuration** (sanitized):
   ```powershell
   # Remove sensitive information before sharing
   Get-Content .env.production | Where-Object { $_ -notmatch "PASSWORD|SECRET|TOKEN" }
   ```

---

This deployment guide should help you successfully deploy AutoBotZ PM on Windows and other platforms. For additional support, refer to the main [README.md](README.md) or create an issue in the repository.