# AutoBotZ PM Backup Script for Windows
# This script creates backups of the PostgreSQL database and uploaded files

param(
    [string]$BackupDir = ".\backups",
    [int]$RetentionDays = 30
)

# Configuration
$ErrorActionPreference = "Stop"
$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$LogFile = Join-Path $BackupDir "backup_$Timestamp.log"

# Ensure backup directory exists
if (!(Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
}

# Function to log messages
function Write-Log {
    param([string]$Message)
    $LogEntry = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $Message"
    Write-Host $LogEntry
    Add-Content -Path $LogFile -Value $LogEntry
}

# Function to cleanup old backups
function Remove-OldBackups {
    Write-Log "Cleaning up backups older than $RetentionDays days..."
    
    $CutoffDate = (Get-Date).AddDays(-$RetentionDays)
    
    Get-ChildItem -Path $BackupDir -Filter "*.gz" | Where-Object { 
        $_.LastWriteTime -lt $CutoffDate 
    } | ForEach-Object {
        Remove-Item $_.FullName -Force
        Write-Log "Removed old backup: $($_.Name)"
    }
    
    Write-Log "Cleanup completed"
}

# Function to create database backup
function Backup-Database {
    Write-Log "Starting database backup..."
    
    $BackupFile = Join-Path $BackupDir "db_backup_$Timestamp.sql"
    
    try {
        # Create database dump using docker-compose
        $Command = "docker-compose -f docker-compose.prod.yml exec -T postgres pg_dump -U autobotz_pm autobotz_pm"
        Invoke-Expression $Command | Out-File -FilePath $BackupFile -Encoding UTF8
        
        # Compress the backup using 7-Zip or PowerShell compression
        if (Get-Command "7z" -ErrorAction SilentlyContinue) {
            & 7z a "$BackupFile.gz" $BackupFile
            Remove-Item $BackupFile
        } else {
            Compress-Archive -Path $BackupFile -DestinationPath "$BackupFile.zip"
            Remove-Item $BackupFile
            $BackupFile = "$BackupFile.zip"
        }
        
        Write-Log "Database backup completed: $BackupFile"
        
        # Verify backup integrity
        if (Test-Path $BackupFile) {
            Write-Log "Database backup verification successful"
            return $true
        } else {
            Write-Log "ERROR: Database backup verification failed"
            return $false
        }
    }
    catch {
        Write-Log "ERROR: Database backup failed - $($_.Exception.Message)"
        return $false
    }
}

# Function to backup uploaded files
function Backup-Files {
    $FilesBackup = Join-Path $BackupDir "files_backup_$Timestamp.zip"
    $UploadDir = ".\data\storage"
    
    if (Test-Path $UploadDir) {
        $FileCount = (Get-ChildItem -Path $UploadDir -Recurse -File).Count
        if ($FileCount -gt 0) {
            Write-Log "Starting files backup..."
            
            try {
                Compress-Archive -Path "$UploadDir\*" -DestinationPath $FilesBackup
                Write-Log "Files backup completed: $FilesBackup"
                
                # Verify backup integrity
                if (Test-Path $FilesBackup) {
                    Write-Log "Files backup verification successful"
                    return $true
                } else {
                    Write-Log "ERROR: Files backup verification failed"
                    return $false
                }
            }
            catch {
                Write-Log "ERROR: Files backup failed - $($_.Exception.Message)"
                return $false
            }
        } else {
            Write-Log "No files to backup in $UploadDir"
            return $true
        }
    } else {
        Write-Log "Upload directory not found: $UploadDir"
        return $true
    }
}

# Function to send notification
function Send-Notification {
    param(
        [string]$Status,
        [string]$Message
    )
    
    # Add your notification logic here
    # Examples:
    # - Send email using Send-MailMessage
    # - Post to Slack using Invoke-RestMethod
    # - Write to Windows Event Log
    
    Write-Log "Notification: $Status - $Message"
    
    # Example: Write to Windows Event Log
    try {
        if (![System.Diagnostics.EventLog]::SourceExists("AutoBotZ PM")) {
            New-EventLog -LogName Application -Source "AutoBotZ PM"
        }
        
        $EventType = if ($Status -eq "SUCCESS") { "Information" } else { "Error" }
        Write-EventLog -LogName Application -Source "AutoBotZ PM" -EventId 1001 -EntryType $EventType -Message "Backup $Status: $Message"
    }
    catch {
        Write-Log "Could not write to event log: $($_.Exception.Message)"
    }
}

# Main backup process
function Start-Backup {
    Write-Log "Starting AutoBotZ PM backup process..."
    
    $BackupSuccess = $true
    
    # Create database backup
    if (!(Backup-Database)) {
        $BackupSuccess = $false
    }
    
    # Create files backup
    if (!(Backup-Files)) {
        $BackupSuccess = $false
    }
    
    # Cleanup old backups
    Remove-OldBackups
    
    # Send notification
    if ($BackupSuccess) {
        Send-Notification "SUCCESS" "All backups completed successfully"
        Write-Log "Backup process completed successfully"
        exit 0
    } else {
        Send-Notification "FAILED" "One or more backups failed"
        Write-Log "Backup process completed with errors"
        exit 1
    }
}

# Check if Docker is available
if (!(Get-Command "docker" -ErrorAction SilentlyContinue)) {
    Write-Log "ERROR: Docker is not available"
    exit 1
}

if (!(Get-Command "docker-compose" -ErrorAction SilentlyContinue)) {
    Write-Log "ERROR: docker-compose is not available"
    exit 1
}

# Start the backup process
Start-Backup