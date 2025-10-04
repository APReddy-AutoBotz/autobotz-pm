# System Monitoring and Health Checks Implementation

This document describes the comprehensive system monitoring and health check implementation for AutoBotZ PM.

## Overview

The monitoring system provides:
- Real-time system health monitoring
- Comprehensive metrics collection (CPU, memory, disk, database, storage)
- Automated backup functionality for SQLite and PostgreSQL
- System alerts and notifications
- Monitoring dashboard for administrators
- Backup automation scripts

## Architecture

### Core Components

1. **MonitoringService** (`src/monitoring/service.ts`)
   - Collects system metrics
   - Manages backup operations
   - Generates system alerts
   - Maintains metrics history

2. **Monitoring Routes** (`src/monitoring/routes.ts`)
   - REST API endpoints for monitoring data
   - Admin-only access with authentication
   - Real-time metrics and dashboard data

3. **Enhanced Health Check** (`src/middleware/health.ts`)
   - Comprehensive health status
   - Integration with monitoring service
   - Detailed system checks

4. **Backup Automation** (`scripts/backup-automation.js`)
   - Automated backup scheduling
   - Health checks before backup
   - Cleanup of old backups

## API Endpoints

### Health Check
- `GET /health` - Enhanced health check with detailed metrics
- `GET /monitoring/health` - Alias for detailed health check

### Metrics
- `GET /monitoring/metrics` - Current and historical metrics
- `GET /monitoring/dashboard` - Dashboard data with charts and trends

### Backup Management
- `POST /monitoring/backup` - Trigger manual backup
- `GET /monitoring/backups` - Backup history
- `DELETE /monitoring/backups/cleanup` - Clean old backups

## System Metrics

### CPU Metrics
- Usage percentage
- Load average (Unix systems)

### Memory Metrics
- Total, used, free memory
- Memory usage percentage
- Heap usage (Node.js process)

### Disk Metrics
- Total, used, free disk space
- Disk usage percentage

### Database Metrics
- Connection status
- Response time
- Connection count

### Storage Metrics
- File storage status
- File count and total size
- Storage accessibility

## Alert System

### Alert Levels
- **Warning**: Non-critical issues requiring attention
- **Critical**: Serious issues requiring immediate action

### Alert Triggers
- Memory usage > 80% (warning), > 90% (critical)
- Disk usage > 85% (warning), > 95% (critical)
- Database response time > 1000ms (warning), > 5000ms (critical)
- Database connection failures (critical)
- Storage accessibility issues (critical)

## Backup System

### Supported Databases
- **SQLite**: File-based backup using file copy
- **PostgreSQL**: Backup using `pg_dump`

### Backup Features
- Manual and scheduled backups
- Backup status tracking
- Size and location information
- Error handling and reporting
- Automatic cleanup of old backups

### Backup Automation
The `scripts/backup-automation.js` script provides:
- Scheduled backup execution
- Pre-backup health checks
- Backup status monitoring
- Automatic cleanup
- Comprehensive logging

## Configuration

### Environment Variables

```bash
# API Configuration
API_URL=http://localhost:3001
BACKUP_API_TOKEN=your_api_token_here

# Backup Configuration
BACKUP_SCHEDULE=daily
BACKUP_RETENTION_DAYS=30
BACKUP_LOG_FILE=./data/backup.log

# Storage Configuration
STORAGE_PATH=./data/storage
BACKUP_PATH=./data/backups

# Database Configuration
DATABASE_URL=file:./data/dev.db
# or
DATABASE_URL=postgresql://user:pass@localhost/db

# Memory Limits
MAX_MEMORY=512
```

### Backup Scheduling

#### Linux/macOS (crontab)
```bash
# Daily backup at 2 AM
0 2 * * * /usr/bin/node /path/to/scripts/backup-automation.js

# Weekly backup on Sunday at 3 AM
0 3 * * 0 /usr/bin/node /path/to/scripts/backup-automation.js
```

#### Windows (Task Scheduler)
```powershell
# Create scheduled task for daily backup
schtasks /create /tn "AutoBotZ Backup" /tr "node C:\path\to\scripts\backup-automation.js" /sc daily /st 02:00
```

## Frontend Integration

### Monitoring Dashboard
The monitoring dashboard (`apps/web/src/pages/MonitoringPage.tsx`) provides:
- Real-time system status overview
- Interactive metrics visualization
- Alert management
- Backup history and controls
- System health indicators

### Dashboard Features
- **Overview Cards**: System status, uptime, alerts, last backup
- **Metrics Visualization**: CPU, memory, disk, database metrics
- **Alert Display**: Warning and critical alerts with color coding
- **Backup Management**: Manual backup trigger, history view, cleanup
- **Auto-refresh**: Updates every 30 seconds

## Testing

### Unit Tests
- `src/monitoring/__tests__/service.test.ts` - MonitoringService tests
- `src/monitoring/__tests__/routes.test.ts` - API route tests
- `src/monitoring/__tests__/validation.test.ts` - Schema validation tests

### Integration Tests
- `src/monitoring/__tests__/integration.test.ts` - End-to-end workflow tests
- Complete monitoring workflow testing
- Error handling and recovery testing
- Performance and stress testing

### Frontend Tests
- `apps/web/src/pages/__tests__/MonitoringPage.test.tsx` - Dashboard component tests
- User interaction testing
- Data visualization testing
- Error state handling

## Security Considerations

### Authentication
- All monitoring endpoints require authentication
- Admin role required for sensitive operations
- API tokens for automated scripts

### Data Protection
- Sensitive system information is admin-only
- Backup files are stored securely
- API responses exclude sensitive system details

### Rate Limiting
- Health check endpoints are not rate-limited
- Monitoring endpoints have standard rate limits
- Backup operations have additional throttling

## Performance Optimization

### Metrics Collection
- Metrics collected every 30 seconds
- In-memory storage with configurable history size
- Efficient system resource monitoring

### Database Queries
- Optimized health check queries
- Connection pooling and reuse
- Minimal database impact

### Frontend Optimization
- Efficient data fetching and caching
- Progressive loading of dashboard components
- Optimized chart rendering

## Troubleshooting

### Common Issues

#### High Memory Usage Alerts
```bash
# Check Node.js memory usage
node --max-old-space-size=4096 src/index.js

# Monitor memory usage
GET /monitoring/metrics?limit=100
```

#### Database Connection Issues
```bash
# Test database connectivity
curl http://localhost:3001/health

# Check database logs
tail -f ./data/database.log
```

#### Backup Failures
```bash
# Check backup logs
tail -f ./data/backup.log

# Test backup manually
node scripts/backup-automation.js --dry-run

# Check backup permissions
ls -la ./data/backups/
```

#### Storage Issues
```bash
# Check disk space
df -h

# Check storage directory
ls -la ./data/storage/

# Test storage write permissions
touch ./data/storage/test.txt && rm ./data/storage/test.txt
```

### Monitoring Commands

```bash
# Get current system status
curl http://localhost:3001/health

# Get detailed metrics
curl -H "Authorization: Bearer $TOKEN" http://localhost:3001/monitoring/metrics

# Trigger manual backup
curl -X POST -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"type":"manual"}' \
  http://localhost:3001/monitoring/backup

# Get dashboard data
curl -H "Authorization: Bearer $TOKEN" http://localhost:3001/monitoring/dashboard
```

## Maintenance

### Regular Tasks
1. Monitor system alerts daily
2. Review backup success weekly
3. Clean old backups monthly
4. Update monitoring thresholds as needed
5. Review system performance trends

### Capacity Planning
- Monitor disk usage trends
- Plan for memory upgrades based on usage patterns
- Scale database resources based on response times
- Archive old metrics data periodically

### Updates and Patches
- Test monitoring system after updates
- Verify backup functionality after database changes
- Update alert thresholds for new system configurations
- Review and update automation scripts

## Integration with External Systems

### Monitoring Tools
The system can integrate with external monitoring tools:
- Prometheus metrics export
- Grafana dashboard integration
- PagerDuty alert integration
- Slack notifications

### Log Aggregation
- Structured logging for monitoring events
- Integration with ELK stack
- CloudWatch logs support
- Custom log forwarding

This comprehensive monitoring system ensures reliable operation of AutoBotZ PM with proactive issue detection and automated maintenance capabilities.