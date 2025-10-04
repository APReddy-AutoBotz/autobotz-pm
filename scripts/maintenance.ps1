# AutoBotZ PM Maintenance Script for Windows
# This script performs routine maintenance tasks

param(
    [string]$LogDir = ".\logs",
    [string]$BackupDir = ".\backups",
    [int]$MinDiskSpaceGB = 5
)

# Configuration
$ErrorActionPreference = "Continue"  # Continue on non-critical errors
$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$LogFile = Join-Path $LogDir "maintenance_$Timestamp.log"

# Ensure log directory exists
if (!(Test-Path $LogDir)) {
    New-Item -ItemType Directory -Path $LogDir -Force | Out-Null
}

# Function to log messages
function Write-Log {
    param([string]$Message)
    $LogEntry = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $Message"
    Write-Host $LogEntry
    Add-Content -Path $LogFile -Value $LogEntry
}

# Function to check disk space
function Test-DiskSpace {
    Write-Log "Checking disk space..."
    
    $Drive = Get-WmiObject -Class Win32_LogicalDisk -Filter "DeviceID='C:'"
    $FreeSpaceGB = [math]::Round($Drive.FreeSpace / 1GB, 2)
    
    Write-Log "Available disk space: $FreeSpaceGB GB"
    
    if ($FreeSpaceGB -lt $MinDiskSpaceGB) {
        Write-Log "WARNING: Low disk space! Available: $FreeSpaceGB GB, Minimum: $MinDiskSpaceGB GB"
        return $false
    }
    
    return $true
}

# Function to clean up temporary files
function Remove-TempFiles {
    Write-Log "Cleaning up temporary files..."
    
    try {
        # Clean up old log files
        $CutoffDate = (Get-Date).AddDays(-7)
        Get-ChildItem -Path $LogDir -Filter "*.log" | Where-Object { 
            $_.LastWriteTime -lt $CutoffDate 
        } | Remove-Item -Force
        
        # Clean up old backup files
        $BackupCutoffDate = (Get-Date).AddDays(-30)
        if (Test-Path $BackupDir) {
            Get-ChildItem -Path $BackupDir -Filter "*.zip" | Where-Object { 
                $_.LastWriteTime -lt $BackupCutoffDate 
            } | Remove-Item -Force
        }
        
        # Clean up Windows temp files
        $TempDir = $env:TEMP
        Get-ChildItem -Path $TempDir -Filter "tmp*" -ErrorAction SilentlyContinue | Where-Object { 
            $_.LastWriteTime -lt (Get-Date).AddDays(-1) 
        } | Remove-Item -Force -Recurse -ErrorAction SilentlyContinue
        
        # Clean up Docker system (if available)
        if (Get-Command "docker" -ErrorAction SilentlyContinue) {
            docker system prune -f --volumes 2>$null
        }
        
        Write-Log "Temporary files cleanup completed"
        return $true
    }
    catch {
        Write-Log "WARNING: Temporary files cleanup failed - $($_.Exception.Message)"
        return $false
    }
}

# Function to check service health
function Test-ServiceHealth {
    Write-Log "Checking service health..."
    
    $HealthCheckFailed = $false
    
    try {
        # Check API health
        $ApiResponse = Invoke-RestMethod -Uri "http://localhost:3000/health" -TimeoutSec 10 -ErrorAction Stop
        Write-Log "API health check passed"
    }
    catch {
        Write-Log "WARNING: API health check failed - $($_.Exception.Message)"
        $HealthCheckFailed = $true
    }
    
    try {
        # Check web health
        $WebResponse = Invoke-RestMethod -Uri "http://localhost/health" -TimeoutSec 10 -ErrorAction Stop
        Write-Log "Web health check passed"
    }
    catch {
        Write-Log "WARNING: Web health check failed - $($_.Exception.Message)"
        $HealthCheckFailed = $true
    }
    
    return !$HealthCheckFailed
}

# Function to backup database
function Start-DatabaseBackup {
    Write-Log "Creating database backup..."
    
    $BackupScript = Join-Path $PSScriptRoot "backup.ps1"
    
    if (Test-Path $BackupScript) {
        try {
            & $BackupScript -BackupDir $BackupDir
            Write-Log "Database backup completed successfully"
            return $true
        }
        catch {
            Write-Log "ERROR: Database backup failed - $($_.Exception.Message)"
            return $false
        }
    } else {
        Write-Log "WARNING: Backup script not found, skipping backup"
        return $true
    }
}

# Function to check Docker containers
function Test-DockerContainers {
    Write-Log "Checking Docker containers..."
    
    if (!(Get-Command "docker" -ErrorAction SilentlyContinue)) {
        Write-Log "WARNING: Docker not available"
        return $true
    }
    
    try {
        $Containers = docker ps --format "table {{.Names}}\t{{.Status}}" 2>$null
        Write-Log "Docker containers status:"
        $Containers | ForEach-Object { Write-Log "  $_" }
        
        # Check if any containers are unhealthy
        $UnhealthyContainers = docker ps --filter "health=unhealthy" --format "{{.Names}}" 2>$null
        if ($UnhealthyContainers) {
            Write-Log "WARNING: Unhealthy containers found: $UnhealthyContainers"
            return $false
        }
        
        return $true
    }
    catch {
        Write-Log "WARNING: Could not check Docker containers - $($_.Exception.Message)"
        return $false
    }
}

# Function to check file permissions
function Test-FilePermissions {
    Write-Log "Checking file permissions..."
    
    $Issues = @()
    
    # Check upload directory
    $UploadDir = ".\data\storage"
    if (Test-Path $UploadDir) {
        try {
            $TestFile = Join-Path $UploadDir "test_write.tmp"
            "test" | Out-File -FilePath $TestFile
            Remove-Item $TestFile
        }
        catch {
            $Issues += "Upload directory is not writable: $UploadDir"
        }
    } else {
        try {
            New-Item -ItemType Directory -Path $UploadDir -Force | Out-Null
            Write-Log "Created upload directory: $UploadDir"
        }
        catch {
            $Issues += "Could not create upload directory: $UploadDir"
        }
    }
    
    # Check backup directory
    if (!(Test-Path $BackupDir)) {
        try {
            New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
            Write-Log "Created backup directory: $BackupDir"
        }
        catch {
            $Issues += "Could not create backup directory: $BackupDir"
        }
    }
    
    if ($Issues.Count -gt 0) {
        $Issues | ForEach-Object { Write-Log "WARNING: $_" }
        return $false
    }
    
    Write-Log "File permissions check completed"
    return $true
}

# Function to generate maintenance report
function New-MaintenanceReport {
    param([string]$Status, [array]$Issues)
    
    $ReportFile = Join-Path $BackupDir "maintenance_report_$Timestamp.txt"
    
    $Report = @"
AutoBotZ PM Maintenance Report
==============================
Date: $(Get-Date)
Status: $Status

System Information:
- Computer Name: $env:COMPUTERNAME
- OS Version: $((Get-WmiObject Win32_OperatingSystem).Caption)
- PowerShell Version: $($PSVersionTable.PSVersion)
- Uptime: $((Get-WmiObject Win32_OperatingSystem).ConvertToDateTime((Get-WmiObject Win32_OperatingSystem).LastBootUpTime))

Memory Usage:
$((Get-WmiObject Win32_OperatingSystem | Select-Object @{Name="TotalMemoryGB";Expression={[math]::Round($_.TotalVisibleMemorySize/1MB,2)}}, @{Name="FreeMemoryGB";Expression={[math]::Round($_.FreePhysicalMemory/1MB,2)}} | Format-Table -AutoSize | Out-String))

Disk Usage:
$(Get-WmiObject Win32_LogicalDisk | Where-Object {$_.DriveType -eq 3} | Select-Object DeviceID, @{Name="SizeGB";Expression={[math]::Round($_.Size/1GB,2)}}, @{Name="FreeGB";Expression={[math]::Round($_.FreeSpace/1GB,2)}} | Format-Table -AutoSize | Out-String)

Docker Containers:
$(if (Get-Command "docker" -ErrorAction SilentlyContinue) { docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" 2>$null } else { "Docker not available" })

Issues Found:
$(if ($Issues.Count -gt 0) { $Issues -join "`n" } else { "None" })

Recent Log Entries:
$(Get-Content $LogFile -Tail 20 | Out-String)
"@
    
    $Report | Out-File -FilePath $ReportFile -Encoding UTF8
    Write-Log "Maintenance report generated: $ReportFile"
}

# Function to send notification
function Send-Notification {
    param(
        [string]$Status,
        [string]$Message
    )
    
    Write-Log "Notification: $Status - $Message"
    
    # Write to Windows Event Log
    try {
        if (![System.Diagnostics.EventLog]::SourceExists("AutoBotZ PM")) {
            New-EventLog -LogName Application -Source "AutoBotZ PM"
        }
        
        $EventType = if ($Status -eq "SUCCESS") { "Information" } else { "Warning" }
        Write-EventLog -LogName Application -Source "AutoBotZ PM" -EventId 2001 -EntryType $EventType -Message "Maintenance $Status: $Message"
    }
    catch {
        Write-Log "Could not write to event log: $($_.Exception.Message)"
    }
    
    # Add additional notification methods here:
    # - Send email
    # - Post to Slack/Teams
    # - Send webhook
}

# Main maintenance function
function Start-Maintenance {
    Write-Log "Starting AutoBotZ PM maintenance..."
    
    $MaintenanceSuccess = $true
    $Issues = @()
    
    # Check disk space
    if (!(Test-DiskSpace)) {
        $MaintenanceSuccess = $false
        $Issues += "Low disk space"
    }
    
    # Check file permissions
    if (!(Test-FilePermissions)) {
        $MaintenanceSuccess = $false
        $Issues += "File permission issues"
    }
    
    # Clean up temporary files
    if (!(Remove-TempFiles)) {
        $Issues += "Temporary files cleanup failed"
    }
    
    # Check Docker containers
    if (!(Test-DockerContainers)) {
        $Issues += "Docker container issues"
    }
    
    # Create backup
    if (!(Start-DatabaseBackup)) {
        $MaintenanceSuccess = $false
        $Issues += "Backup failed"
    }
    
    # Check service health
    if (!(Test-ServiceHealth)) {
        $MaintenanceSuccess = $false
        $Issues += "Service health check failed"
    }
    
    # Generate report
    if ($MaintenanceSuccess) {
        New-MaintenanceReport "SUCCESS" $Issues
        Send-Notification "SUCCESS" "Maintenance completed successfully"
        Write-Log "Maintenance completed successfully"
    } else {
        New-MaintenanceReport "FAILED" $Issues
        $IssuesStr = $Issues -join ", "
        Send-Notification "FAILED" "Maintenance completed with issues: $IssuesStr"
        Write-Log "Maintenance completed with issues: $IssuesStr"
    }
    
    Write-Log "Maintenance finished"
    
    if ($MaintenanceSuccess) {
        exit 0
    } else {
        exit 1
    }
}

# Start maintenance
Start-Maintenance