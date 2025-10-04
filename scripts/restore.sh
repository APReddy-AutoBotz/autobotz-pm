#!/bin/bash

# AutoBotZ PM Restore Script
# This script restores PostgreSQL database and uploaded files from backups

set -e

# Configuration
BACKUP_DIR="/backups"
DB_NAME=${POSTGRES_DB:-autobotz_pm}
DB_USER=${POSTGRES_USER:-autobotz_pm}
DB_HOST=${DB_HOST:-postgres}

# Function to log messages
log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1"
}

# Function to show usage
usage() {
    echo "Usage: $0 [OPTIONS]"
    echo "Options:"
    echo "  --db-backup FILE     Database backup file to restore"
    echo "  --files-backup FILE  Files backup file to restore"
    echo "  --list-backups       List available backups"
    echo "  --latest             Restore from latest backups"
    echo "  --help               Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 --latest"
    echo "  $0 --db-backup /backups/db_backup_20240101_120000.sql.gz"
    echo "  $0 --list-backups"
}

# Function to list available backups
list_backups() {
    log "Available database backups:"
    find "$BACKUP_DIR" -name "db_backup_*.sql.gz" -type f -exec basename {} \; | sort -r | head -10
    
    echo ""
    log "Available file backups:"
    find "$BACKUP_DIR" -name "files_backup_*.tar.gz" -type f -exec basename {} \; | sort -r | head -10
}

# Function to find latest backup
find_latest_backup() {
    local backup_type=$1
    find "$BACKUP_DIR" -name "${backup_type}_backup_*.gz" -type f -printf '%T@ %p\n' | sort -n | tail -1 | cut -d' ' -f2-
}

# Function to restore database
restore_database() {
    local backup_file=$1
    
    if [ ! -f "$backup_file" ]; then
        log "ERROR: Database backup file not found: $backup_file"
        return 1
    fi
    
    log "Starting database restore from: $backup_file"
    
    # Verify backup file integrity
    if ! gunzip -t "$backup_file"; then
        log "ERROR: Database backup file is corrupted"
        return 1
    fi
    
    # Create a backup of current database before restore
    local current_backup="$BACKUP_DIR/pre_restore_backup_$(date +%Y%m%d_%H%M%S).sql"
    log "Creating backup of current database..."
    if ! pg_dump -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" > "$current_backup"; then
        log "WARNING: Could not create backup of current database"
    else
        gzip "$current_backup"
        log "Current database backed up to: ${current_backup}.gz"
    fi
    
    # Drop existing connections
    log "Terminating existing database connections..."
    psql -h "$DB_HOST" -U "$DB_USER" -d postgres -c "
        SELECT pg_terminate_backend(pid) 
        FROM pg_stat_activity 
        WHERE datname = '$DB_NAME' AND pid <> pg_backend_pid();"
    
    # Drop and recreate database
    log "Recreating database..."
    psql -h "$DB_HOST" -U "$DB_USER" -d postgres -c "DROP DATABASE IF EXISTS $DB_NAME;"
    psql -h "$DB_HOST" -U "$DB_USER" -d postgres -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;"
    
    # Restore database
    log "Restoring database..."
    if gunzip -c "$backup_file" | psql -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME"; then
        log "Database restore completed successfully"
        return 0
    else
        log "ERROR: Database restore failed"
        return 1
    fi
}

# Function to restore files
restore_files() {
    local backup_file=$1
    local upload_dir="/app/data/storage"
    
    if [ ! -f "$backup_file" ]; then
        log "ERROR: Files backup file not found: $backup_file"
        return 1
    fi
    
    log "Starting files restore from: $backup_file"
    
    # Verify backup file integrity
    if ! tar -tzf "$backup_file" > /dev/null; then
        log "ERROR: Files backup file is corrupted"
        return 1
    fi
    
    # Create backup of current files
    if [ -d "$upload_dir" ] && [ "$(ls -A $upload_dir)" ]; then
        local current_files_backup="$BACKUP_DIR/pre_restore_files_$(date +%Y%m%d_%H%M%S).tar.gz"
        log "Creating backup of current files..."
        if tar -czf "$current_files_backup" -C "/app/data" storage/; then
            log "Current files backed up to: $current_files_backup"
        else
            log "WARNING: Could not create backup of current files"
        fi
    fi
    
    # Remove existing files
    log "Removing existing files..."
    rm -rf "$upload_dir"
    mkdir -p "$upload_dir"
    
    # Restore files
    log "Restoring files..."
    if tar -xzf "$backup_file" -C "/app/data"; then
        log "Files restore completed successfully"
        return 0
    else
        log "ERROR: Files restore failed"
        return 1
    fi
}

# Main restore process
main() {
    local db_backup=""
    local files_backup=""
    local use_latest=false
    
    # Parse command line arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            --db-backup)
                db_backup="$2"
                shift 2
                ;;
            --files-backup)
                files_backup="$2"
                shift 2
                ;;
            --list-backups)
                list_backups
                exit 0
                ;;
            --latest)
                use_latest=true
                shift
                ;;
            --help)
                usage
                exit 0
                ;;
            *)
                log "ERROR: Unknown option: $1"
                usage
                exit 1
                ;;
        esac
    done
    
    # Find latest backups if requested
    if [ "$use_latest" = true ]; then
        db_backup=$(find_latest_backup "db")
        files_backup=$(find_latest_backup "files")
        
        if [ -z "$db_backup" ]; then
            log "ERROR: No database backups found"
            exit 1
        fi
        
        log "Using latest database backup: $db_backup"
        if [ -n "$files_backup" ]; then
            log "Using latest files backup: $files_backup"
        else
            log "No files backup found"
        fi
    fi
    
    # Validate inputs
    if [ -z "$db_backup" ] && [ -z "$files_backup" ]; then
        log "ERROR: No backup files specified"
        usage
        exit 1
    fi
    
    log "Starting AutoBotZ PM restore process..."
    
    local restore_success=true
    
    # Restore database
    if [ -n "$db_backup" ]; then
        if ! restore_database "$db_backup"; then
            restore_success=false
        fi
    fi
    
    # Restore files
    if [ -n "$files_backup" ]; then
        if ! restore_files "$files_backup"; then
            restore_success=false
        fi
    fi
    
    if [ "$restore_success" = true ]; then
        log "Restore process completed successfully"
        log "Please restart the application services"
        exit 0
    else
        log "Restore process completed with errors"
        exit 1
    fi
}

# Check if running in container or standalone
if [ "$1" = "--container" ]; then
    # Remove --container from arguments
    shift
    main "$@"
else
    # Running standalone - use docker-compose
    if command -v docker-compose > /dev/null; then
        docker-compose -f docker-compose.prod.yml exec postgres /restore.sh --container "$@"
    else
        log "ERROR: docker-compose not found"
        exit 1
    fi
fi