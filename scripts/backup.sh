#!/bin/bash

# AutoBotZ PM Backup Script
# This script creates backups of the PostgreSQL database and uploaded files

set -e

# Configuration
BACKUP_DIR="/backups"
RETENTION_DAYS=${BACKUP_RETENTION_DAYS:-30}
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
DB_NAME=${POSTGRES_DB:-autobotz_pm}
DB_USER=${POSTGRES_USER:-autobotz_pm}
DB_HOST=${DB_HOST:-postgres}

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

# Function to log messages
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

# Function to cleanup old backups
cleanup_old_backups() {
    log "Cleaning up backups older than $RETENTION_DAYS days..."
    find "$BACKUP_DIR" -name "*.sql.gz" -type f -mtime +$RETENTION_DAYS -delete
    find "$BACKUP_DIR" -name "*.tar.gz" -type f -mtime +$RETENTION_DAYS -delete
    log "Cleanup completed"
}

# Function to create database backup
backup_database() {
    local backup_file="$BACKUP_DIR/db_backup_$TIMESTAMP.sql"
    
    log "Starting database backup..."
    
    # Create database dump
    if pg_dump -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" > "$backup_file"; then
        # Compress the backup
        gzip "$backup_file"
        log "Database backup completed: ${backup_file}.gz"
        
        # Verify backup integrity
        if gunzip -t "${backup_file}.gz"; then
            log "Database backup verification successful"
        else
            log "ERROR: Database backup verification failed"
            return 1
        fi
    else
        log "ERROR: Database backup failed"
        return 1
    fi
}

# Function to backup uploaded files
backup_files() {
    local files_backup="$BACKUP_DIR/files_backup_$TIMESTAMP.tar.gz"
    local upload_dir="/app/data/storage"
    
    if [ -d "$upload_dir" ] && [ "$(ls -A $upload_dir)" ]; then
        log "Starting files backup..."
        
        if tar -czf "$files_backup" -C "/app/data" storage/; then
            log "Files backup completed: $files_backup"
            
            # Verify backup integrity
            if tar -tzf "$files_backup" > /dev/null; then
                log "Files backup verification successful"
            else
                log "ERROR: Files backup verification failed"
                return 1
            fi
        else
            log "ERROR: Files backup failed"
            return 1
        fi
    else
        log "No files to backup in $upload_dir"
    fi
}

# Function to send notification (optional)
send_notification() {
    local status=$1
    local message=$2
    
    # Add your notification logic here (email, webhook, etc.)
    # Example: curl -X POST -H 'Content-type: application/json' \
    #   --data "{\"text\":\"AutoBotZ PM Backup $status: $message\"}" \
    #   "$SLACK_WEBHOOK_URL"
    
    log "Notification: $status - $message"
}

# Main backup process
main() {
    log "Starting AutoBotZ PM backup process..."
    
    local backup_success=true
    
    # Create database backup
    if ! backup_database; then
        backup_success=false
    fi
    
    # Create files backup
    if ! backup_files; then
        backup_success=false
    fi
    
    # Cleanup old backups
    cleanup_old_backups
    
    # Send notification
    if [ "$backup_success" = true ]; then
        send_notification "SUCCESS" "All backups completed successfully"
        log "Backup process completed successfully"
        exit 0
    else
        send_notification "FAILED" "One or more backups failed"
        log "Backup process completed with errors"
        exit 1
    fi
}

# Check if running in container or standalone
if [ "$1" = "--container" ]; then
    # Running in Docker container
    main
else
    # Running standalone - use docker-compose
    if command -v docker-compose > /dev/null; then
        docker-compose -f docker-compose.prod.yml exec -T postgres /backup.sh --container
    else
        log "ERROR: docker-compose not found"
        exit 1
    fi
fi