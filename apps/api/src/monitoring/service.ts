import { PrismaClient } from '@prisma/client';
import * as fs from 'fs/promises';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export interface SystemMetrics {
  timestamp: string;
  cpu: {
    usage: number;
    loadAverage: number[];
  };
  memory: {
    total: number;
    used: number;
    free: number;
    percentage: number;
    heap: {
      total: number;
      used: number;
      percentage: number;
    };
  };
  disk: {
    total: number;
    used: number;
    free: number;
    percentage: number;
  };
  database: {
    connections: number;
    responseTime: number;
    status: 'healthy' | 'unhealthy';
    error?: string;
  };
  storage: {
    status: 'healthy' | 'unhealthy';
    filesCount: number;
    totalSize: number;
    error?: string;
  };
  uptime: number;
}

export interface BackupStatus {
  id: string;
  type: 'sqlite' | 'postgresql';
  status: 'running' | 'completed' | 'failed';
  startTime: string;
  endTime?: string;
  size?: number;
  error?: string;
  location: string;
}

export class MonitoringService {
  private prisma: PrismaClient;
  private metricsHistory: SystemMetrics[] = [];
  private maxHistorySize = 1000; // Keep last 1000 metrics entries
  private backupHistory: BackupStatus[] = [];

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  /**
   * Collect comprehensive system metrics
   */
  async collectMetrics(): Promise<SystemMetrics> {
    const timestamp = new Date().toISOString();
    
    try {
      const [cpuMetrics, memoryMetrics, diskMetrics, dbMetrics, storageMetrics] = await Promise.all([
        this.getCPUMetrics(),
        this.getMemoryMetrics(),
        this.getDiskMetrics(),
        this.getDatabaseMetrics(),
        this.getStorageMetrics()
      ]);

      const metrics: SystemMetrics = {
        timestamp,
        cpu: cpuMetrics,
        memory: memoryMetrics,
        disk: diskMetrics,
        database: dbMetrics,
        storage: storageMetrics,
        uptime: Math.floor(process.uptime())
      };

      // Store in memory history
      this.metricsHistory.push(metrics);
      if (this.metricsHistory.length > this.maxHistorySize) {
        this.metricsHistory.shift();
      }

      return metrics;
    } catch (error) {
      console.error('Failed to collect metrics:', error);
      throw error;
    }
  }

  /**
   * Get CPU metrics
   */
  private async getCPUMetrics(): Promise<SystemMetrics['cpu']> {
    const loadAverage = process.platform !== 'win32' ? 
      (await import('os')).loadavg() : [0, 0, 0]; // Windows doesn't have loadavg

    // Simple CPU usage calculation (not perfect but functional)
    const startUsage = process.cpuUsage();
    await new Promise(resolve => setTimeout(resolve, 100));
    const endUsage = process.cpuUsage(startUsage);
    
    const totalUsage = endUsage.user + endUsage.system;
    const usage = Math.round((totalUsage / 100000) * 100) / 100; // Convert to percentage

    return {
      usage: Math.min(usage, 100), // Cap at 100%
      loadAverage
    };
  }

  /**
   * Get memory metrics
   */
  private async getMemoryMetrics(): Promise<SystemMetrics['memory']> {
    const processMemory = process.memoryUsage();
    const os = await import('os');
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedMemory = totalMemory - freeMemory;

    return {
      total: totalMemory,
      used: usedMemory,
      free: freeMemory,
      percentage: Math.round((usedMemory / totalMemory) * 100 * 100) / 100,
      heap: {
        total: processMemory.heapTotal,
        used: processMemory.heapUsed,
        percentage: Math.round((processMemory.heapUsed / processMemory.heapTotal) * 100 * 100) / 100
      }
    };
  }

  /**
   * Get disk metrics
   */
  private async getDiskMetrics(): Promise<SystemMetrics['disk']> {
    try {
      const storageDir = process.env.STORAGE_PATH || './data/storage';
      
      if (process.platform === 'win32') {
        // Windows disk space check
        const { stdout } = await execAsync(`dir /-c "${storageDir}"`);
        const lines = stdout.split('\n');
        const lastLine = lines[lines.length - 2] || '';
        const match = lastLine.match(/(\d+)/g);
        
        if (match && match.length >= 2) {
          const free = parseInt(match[match.length - 1]);
          return {
            total: free * 2, // Rough estimate
            used: free,
            free,
            percentage: 50 // Rough estimate
          };
        }
      } else {
        // Unix-like systems
        const { stdout } = await execAsync(`df -k "${storageDir}"`);
        const lines = stdout.split('\n');
        const dataLine = lines[1];
        const parts = dataLine.split(/\s+/);
        
        if (parts.length >= 4) {
          const total = parseInt(parts[1]) * 1024;
          const used = parseInt(parts[2]) * 1024;
          const free = parseInt(parts[3]) * 1024;
          const percentage = Math.round((used / total) * 100 * 100) / 100;
          
          return { total, used, free, percentage };
        }
      }
    } catch (error) {
      console.warn('Could not get disk metrics:', error);
    }

    // Fallback values
    return {
      total: 0,
      used: 0,
      free: 0,
      percentage: 0
    };
  }

  /**
   * Get database metrics
   */
  private async getDatabaseMetrics(): Promise<SystemMetrics['database']> {
    const startTime = Date.now();
    
    try {
      // Test database connectivity and get basic stats
      await this.prisma.$queryRaw`SELECT 1`;
      
      // Get connection count (simplified)
      const connections = 1; // Prisma manages connections internally
      
      const responseTime = Date.now() - startTime;
      
      return {
        connections,
        responseTime,
        status: 'healthy'
      };
    } catch (error) {
      return {
        connections: 0,
        responseTime: Date.now() - startTime,
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown database error'
      };
    }
  }

  /**
   * Get storage metrics
   */
  private async getStorageMetrics(): Promise<SystemMetrics['storage']> {
    try {
      const storageDir = process.env.STORAGE_PATH || './data/storage';
      
      // Ensure storage directory exists
      await fs.mkdir(storageDir, { recursive: true });
      
      // Count files and calculate total size
      const files = await this.getDirectoryStats(storageDir);
      
      return {
        status: 'healthy',
        filesCount: files.count,
        totalSize: files.size
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        filesCount: 0,
        totalSize: 0,
        error: error instanceof Error ? error.message : 'Unknown storage error'
      };
    }
  }

  /**
   * Get directory statistics recursively
   */
  private async getDirectoryStats(dirPath: string): Promise<{ count: number; size: number }> {
    let count = 0;
    let size = 0;

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        
        if (entry.isDirectory()) {
          const subStats = await this.getDirectoryStats(fullPath);
          count += subStats.count;
          size += subStats.size;
        } else {
          count++;
          const stats = await fs.stat(fullPath);
          size += stats.size;
        }
      }
    } catch (error) {
      console.warn(`Could not read directory ${dirPath}:`, error);
    }

    return { count, size };
  }

  /**
   * Get metrics history
   */
  getMetricsHistory(limit?: number): SystemMetrics[] {
    if (limit) {
      return this.metricsHistory.slice(-limit);
    }
    return [...this.metricsHistory];
  }

  /**
   * Perform database backup
   */
  async performBackup(): Promise<BackupStatus> {
    const backupId = `backup_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    const startTime = new Date().toISOString();
    const backupDir = process.env.BACKUP_PATH || './data/backups';
    
    // Ensure backup directory exists
    await fs.mkdir(backupDir, { recursive: true });
    
    const databaseUrl = process.env.DATABASE_URL || '';
    const isPostgres = databaseUrl.startsWith('postgresql://') || databaseUrl.startsWith('postgres://');
    
    const backup: BackupStatus = {
      id: backupId,
      type: isPostgres ? 'postgresql' : 'sqlite',
      status: 'running',
      startTime,
      location: backupDir
    };

    this.backupHistory.push(backup);

    try {
      if (isPostgres) {
        await this.performPostgresBackup(backup, backupDir);
      } else {
        await this.performSQLiteBackup(backup, backupDir);
      }

      backup.status = 'completed';
      backup.endTime = new Date().toISOString();
      
      console.log(`Backup ${backupId} completed successfully`);
      return backup;
    } catch (error) {
      backup.status = 'failed';
      backup.endTime = new Date().toISOString();
      backup.error = error instanceof Error ? error.message : 'Unknown backup error';
      
      console.error(`Backup ${backupId} failed:`, error);
      return backup;
    }
  }

  /**
   * Perform PostgreSQL backup
   */
  private async performPostgresBackup(backup: BackupStatus, backupDir: string): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupDir, `postgres_backup_${timestamp}.sql`);
    
    const databaseUrl = process.env.DATABASE_URL!;
    const command = `pg_dump "${databaseUrl}" > "${backupFile}"`;
    
    await execAsync(command);
    
    const stats = await fs.stat(backupFile);
    backup.size = stats.size;
    backup.location = backupFile;
  }

  /**
   * Perform SQLite backup
   */
  private async performSQLiteBackup(backup: BackupStatus, backupDir: string): Promise<void> {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupDir, `sqlite_backup_${timestamp}.db`);
    
    // Default SQLite database location
    const dbFile = process.env.DATABASE_URL?.replace('file:', '') || './data/dev.db';
    
    // Copy SQLite database file
    await fs.copyFile(dbFile, backupFile);
    
    const stats = await fs.stat(backupFile);
    backup.size = stats.size;
    backup.location = backupFile;
  }

  /**
   * Get backup history
   */
  getBackupHistory(): BackupStatus[] {
    return [...this.backupHistory];
  }

  /**
   * Clean old backups
   */
  async cleanOldBackups(retentionDays: number = 30): Promise<void> {
    const backupDir = process.env.BACKUP_PATH || './data/backups';
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    try {
      const files = await fs.readdir(backupDir);
      
      for (const file of files) {
        const filePath = path.join(backupDir, file);
        const stats = await fs.stat(filePath);
        
        if (stats.mtime < cutoffDate) {
          await fs.unlink(filePath);
          console.log(`Deleted old backup: ${file}`);
        }
      }
    } catch (error) {
      console.error('Failed to clean old backups:', error);
    }
  }

  /**
   * Get system alerts based on metrics
   */
  getSystemAlerts(metrics: SystemMetrics): Array<{ level: 'warning' | 'critical'; message: string }> {
    const alerts: Array<{ level: 'warning' | 'critical'; message: string }> = [];

    // Memory alerts
    if (metrics.memory.percentage > 90) {
      alerts.push({
        level: 'critical',
        message: `High memory usage: ${metrics.memory.percentage}%`
      });
    } else if (metrics.memory.percentage > 80) {
      alerts.push({
        level: 'warning',
        message: `Memory usage warning: ${metrics.memory.percentage}%`
      });
    }

    // Disk alerts
    if (metrics.disk.percentage > 95) {
      alerts.push({
        level: 'critical',
        message: `Critical disk usage: ${metrics.disk.percentage}%`
      });
    } else if (metrics.disk.percentage > 85) {
      alerts.push({
        level: 'warning',
        message: `High disk usage: ${metrics.disk.percentage}%`
      });
    }

    // Database alerts
    if (metrics.database.status === 'unhealthy') {
      alerts.push({
        level: 'critical',
        message: `Database unhealthy: ${metrics.database.error || 'Unknown error'}`
      });
    } else if (metrics.database.responseTime > 1000) {
      alerts.push({
        level: 'warning',
        message: `Slow database response: ${metrics.database.responseTime}ms`
      });
    }

    // Storage alerts
    if (metrics.storage.status === 'unhealthy') {
      alerts.push({
        level: 'critical',
        message: `Storage unhealthy: ${metrics.storage.error || 'Unknown error'}`
      });
    }

    return alerts;
  }
}
