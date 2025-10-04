#!/bin/bash

# AutoBotZ PM Maintenance Script
# This script performs routine maintenance tasks

set -e

# Configuration
LOG_FILE="/var/log/autobotz-pm-maintenance.log"
BACKUP_DIR="/backups"
UPLOAD_DIR="/app/data/storage"
MIN_DISK_SPACE_GB=5

# Function to log messages
log() {
    local message="[$(date '+%Y-%m-%d %H:%M:%S')] $1"
    echo "$message"
    echo "$message" >> "$LOG_FILE"
}

# Function to check disk space
check_disk_space() {
    log "Checking disk space..."
    
    local available_space=$(df / | awk 'NR==2 {print $4}')
    local available_gb=$((available_space / 1024 / 1024))
    
    log "Available disk space: ${available_gb}GB"
    
    if [ "$available_gb" -lt "$MIN_DISK_SPACE_GB" ]; then
        log "WARNING: Low disk space! Available: ${available_gb}GB, Minimum: ${MIN_DISK_SPACE_GB}GB"
        return 1
    fi
    
    return 0
}

# Function to clean up temporary files
cleanup_temp_files() {
    log "Cleaning up temporary files..."
    
    # Clean up old log files
    find /var/log -name "*.log.*" -type f -mtime +7 -delete 2>/dev/null || true
    
    # Clean up old backup files (older than retention period)
    local retention_days=${BACKUP_RETENTION_DAYS:-30}
    find "$BACKUP_DIR" -name "*.gz" -type f -mtime +$retention_days -delete 2>/dev/null || true
    
    # Clean up Docker system (if running in Docker)
    if command -v docker > /dev/null; then
        docker system prune -f --volumes 2>/dev/null || true
    fi
    
    log "Temporary files cleanup completed"
}

# Function to optimize database
optimize_database() {
    log "Optimizing database..."
    
    local db_name=${POSTGRES_DB:-autobotz_pm}
    local db_user=${POSTGRES_USER:-autobotz_pm}
    local db_host=${DB_HOST:-postgres}
    
    # Run VACUUM and ANALYZE on all tables
    if command -v psql > /dev/null; then
        psql -h "$db_host" -U "$db_user" -d "$db_name" -c "VACUUM ANALYZE;" 2>/dev/null || {
            log "WARNING: Database optimization failed"
            return 1
        }
        log "Database optimization completed"
    else
        log "WARNING: psql not available, skipping database optimization"
    fi
}

# Function to check service health
check_service_health() {
    log "Checking service health..."
    
    local health_check_failed=false
    
    # Check API health
    if command -v curl > /dev/null; then
        if ! curl -f -s http://localhost:3000/health > /dev/null; then
            log "WARNING: API health check failed"
            health_check_failed=true
        else
            log "API health check passed"
        fi
        
        # Check web health
        if ! curl -f -s http://localhost/health > /dev/null; then
            log "WARNING: Web health check failed"
            health_check_failed=true
        else
            log "Web health check passed"
        fi
    else
        log "WARNING: curl not available, skipping health checks"
    fi
    
    if [ "$health_check_failed" = true ]; then
        return 1
    fi
    
    return 0
}

# Function to backup database
backup_database() {
    log "Creating database backup..."
    
    if [ -f "/backup.sh" ]; then
        if /backup.sh --container; then
            log "Database backup completed successfully"
        else
            log "ERROR: Database backup failed"
            return 1
        fi
    else
        log "WARNING: Backup script not found, skipping backup"
    fi
}

# Function to check file permissions
check_file_permissions() {
    log "Checking file permissions..."
    
    # Check upload directory permissions
    if [ -d "$UPLOAD_DIR" ]; then
        if [ ! -w "$UPLOAD_DIR" ]; then
            log "WARNING: Upload directory is not writable: $UPLOAD_DIR"
            return 1
        fi
    else
        log "WARNING: Upload directory does not exist: $UPLOAD_DIR"
        mkdir -p "$UPLOAD_DIR" || {
            log "ERROR: Could not create upload directory"
            return 1
        }
    fi
    
    # Check backup directory permissions
    if [ -d "$BACKUP_DIR" ]; then
        if [ ! -w "$BACKUP_DIR" ]; then
            log "WARNING: Backup directory is not writable: $BACKUP_DIR"
            return 1
        fi
    else
        log "WARNING: Backup directory does not exist: $BACKUP_DIR"
        mkdir -p "$BACKUP_DIR" || {
            log "ERROR: Could not create backup directory"
            return 1
        }
    fi
    
    log "File permissions check completed"
}

# Function to generate maintenance report
generate_report() {
    local status=$1
    local report_file="$BACKUP_DIR/maintenance_report_$(date +%Y%m%d_%H%M%S).txt"
    
    {
        echo "AutoBotZ PM Maintenance Report"
        echo "=============================="
        echo "Date: $(date)"
        echo "Status: $status"
        echo ""
        echo "System Information:"
        echo "- Hostname: $(hostname)"
        echo "- Uptime: $(uptime)"
        echo "- Memory Usage: $(free -h | grep Mem)"
        echo "- Disk Usage: $(df -h /)"
        echo ""
        echo "Service Status:"
        if command -v docker > /dev/null; then
            echo "- Docker containers:"
            docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" 2>/dev/null || echo "  Could not retrieve container status"
        fi
        echo ""
        echo "Recent Log Entries:"
        tail -20 "$LOG_FILE" 2>/dev/null || echo "  No recent log entries"
    } > "$report_file"
    
    log "Maintenance report generated: $report_file"
}

# Function to send notification
send_notification() {
    local status=$1
    local message=$2
    
    # Add your notification logic here
    # Examples:
    # - Send email
    # - Post to Slack/Discord
    # - Send webhook
    # - Write to monitoring system
    
    log "Notification: $status - $message"
}

# Main maintenance function
main() {
    log "Starting AutoBotZ PM maintenance..."
    
    local maintenance_success=true
    local issues=()
    
    # Check disk space
    if ! check_disk_space; then
        maintenance_success=false
        issues+=("Low disk space")
    fi
    
    # Check file permissions
    if ! check_file_permissions; then
        maintenance_success=false
        issues+=("File permission issues")
    fi
    
    # Clean up temporary files
    cleanup_temp_files
    
    # Optimize database
    if ! optimize_database; then
        issues+=("Database optimization failed")
    fi
    
    # Create backup
    if ! backup_database; then
        maintenance_success=false
        issues+=("Backup failed")
    fi
    
    # Check service health
    if ! check_service_health; then
        maintenance_success=false
        issues+=("Service health check failed")
    fi
    
    # Generate report
    if [ "$maintenance_success" = true ]; then
        generate_report "SUCCESS"
        send_notification "SUCCESS" "Maintenance completed successfully"
        log "Maintenance completed successfully"
    else
        generate_report "FAILED"
        local issues_str=$(IFS=', '; echo "${issues[*]}")
        send_notification "FAILED" "Maintenance completed with issues: $issues_str"
        log "Maintenance completed with issues: $issues_str"
    fi
    
    log "Maintenance finished"
    
    if [ "$maintenance_success" = true ]; then
        exit 0
    else
        exit 1
    fi
}

# Create log file if it doesn't exist
mkdir -p "$(dirname "$LOG_FILE")"
touch "$LOG_FILE"

# Run maintenance
main "$@"