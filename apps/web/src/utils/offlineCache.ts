/**
 * Offline-first caching with conflict-free merge on reconnect
 * Implements CRDT-like conflict resolution for offline data synchronization
 */

export interface CacheEntry<T = any> {
  id: string;
  data: T;
  timestamp: number;
  version: number;
  lastModified: number;
  isDeleted?: boolean;
  conflicts?: CacheEntry<T>[];
  metadata?: {
    userId?: string;
    source: 'local' | 'remote';
    syncStatus: 'pending' | 'synced' | 'conflict';
  };
}

export interface SyncOperation {
  type: 'create' | 'update' | 'delete';
  entityType: string;
  entityId: string;
  data: any;
  timestamp: number;
  version: number;
}

export interface ConflictResolutionStrategy<T = any> {
  resolve(local: CacheEntry<T>, remote: CacheEntry<T>): CacheEntry<T>;
}

class OfflineCacheManager {
  private db: IDBDatabase | null = null;
  private isOnline = navigator.onLine;
  private syncQueue: SyncOperation[] = [];
  private conflictResolvers = new Map<string, ConflictResolutionStrategy>();
  private syncInProgress = false;

  constructor() {
    this.initializeDB();
    this.setupNetworkListeners();
    this.setupDefaultConflictResolvers();
  }

  private async initializeDB(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('AutoBotZCache', 1);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create object stores
        if (!db.objectStoreNames.contains('entities')) {
          const entityStore = db.createObjectStore('entities', { keyPath: 'id' });
          entityStore.createIndex('entityType', 'entityType', { unique: false });
          entityStore.createIndex('timestamp', 'timestamp', { unique: false });
          entityStore.createIndex('syncStatus', 'metadata.syncStatus', { unique: false });
        }

        if (!db.objectStoreNames.contains('syncQueue')) {
          db.createObjectStore('syncQueue', { keyPath: 'id', autoIncrement: true });
        }
      };
    });
  }

  private setupNetworkListeners(): void {
    window.addEventListener('online', () => {
      this.isOnline = true;
      this.syncWithServer();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
    });
  }

  private setupDefaultConflictResolvers(): void {
    // Last-write-wins resolver
    this.conflictResolvers.set('lastWriteWins', {
      resolve: (local, remote) => {
        return local.lastModified > remote.lastModified ? local : remote;
      },
    });

    // Merge resolver for objects
    this.conflictResolvers.set('merge', {
      resolve: (local, remote) => {
        const merged = {
          ...local,
          data: { ...remote.data, ...local.data },
          version: Math.max(local.version, remote.version) + 1,
          lastModified: Math.max(local.lastModified, remote.lastModified),
          conflicts: [local, remote],
          metadata: {
            ...local.metadata,
            syncStatus: 'synced' as const,
          },
        };
        return merged;
      },
    });

    // User preference resolver
    this.conflictResolvers.set('userPreference', {
      resolve: (local, remote) => {
        // Always prefer local changes (user's work)
        return {
          ...local,
          version: Math.max(local.version, remote.version) + 1,
          conflicts: [remote],
          metadata: {
            ...local.metadata,
            syncStatus: 'synced' as const,
          },
        };
      },
    });
  }

  /**
   * Store data in offline cache
   */
  async set<T>(
    entityType: string,
    id: string,
    data: T,
    options: {
      userId?: string;
      conflictStrategy?: string;
    } = {}
  ): Promise<void> {
    if (!this.db) await this.initializeDB();

    const entry: CacheEntry<T> = {
      id: `${entityType}:${id}`,
      data,
      timestamp: Date.now(),
      version: 1,
      lastModified: Date.now(),
      metadata: {
        userId: options.userId,
        source: 'local',
        syncStatus: this.isOnline ? 'pending' : 'pending',
      },
    };

    // Check for existing entry to increment version
    const existing = await this.get<T>(entityType, id);
    if (existing) {
      entry.version = existing.version + 1;
    }

    const transaction = this.db!.transaction(['entities'], 'readwrite');
    const store = transaction.objectStore('entities');
    
    await new Promise<void>((resolve, reject) => {
      const request = store.put({ ...entry, entityType });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });

    // Add to sync queue if online
    if (this.isOnline) {
      this.addToSyncQueue({
        type: existing ? 'update' : 'create',
        entityType,
        entityId: id,
        data,
        timestamp: entry.timestamp,
        version: entry.version,
      });
    }
  }

  /**
   * Get data from offline cache
   */
  async get<T>(entityType: string, id: string): Promise<CacheEntry<T> | null> {
    if (!this.db) await this.initializeDB();

    const transaction = this.db!.transaction(['entities'], 'readonly');
    const store = transaction.objectStore('entities');

    return new Promise((resolve, reject) => {
      const request = store.get(`${entityType}:${id}`);
      request.onsuccess = () => {
        const result = request.result;
        resolve(result && !result.isDeleted ? result : null);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Get all entities of a type
   */
  async getAll<T>(entityType: string): Promise<CacheEntry<T>[]> {
    if (!this.db) await this.initializeDB();

    const transaction = this.db!.transaction(['entities'], 'readonly');
    const store = transaction.objectStore('entities');
    const index = store.index('entityType');

    return new Promise((resolve, reject) => {
      const request = index.getAll(entityType);
      request.onsuccess = () => {
        const results = request.result.filter((entry: CacheEntry<T>) => !entry.isDeleted);
        resolve(results);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Delete from offline cache
   */
  async delete(entityType: string, id: string): Promise<void> {
    if (!this.db) await this.initializeDB();

    const existing = await this.get(entityType, id);
    if (!existing) return;

    const entry = {
      ...existing,
      isDeleted: true,
      lastModified: Date.now(),
      version: existing.version + 1,
      metadata: {
        ...existing.metadata,
        syncStatus: 'pending' as const,
      },
    };

    const transaction = this.db!.transaction(['entities'], 'readwrite');
    const store = transaction.objectStore('entities');

    await new Promise<void>((resolve, reject) => {
      const request = store.put({ ...entry, entityType });
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });

    if (this.isOnline) {
      this.addToSyncQueue({
        type: 'delete',
        entityType,
        entityId: id,
        data: null,
        timestamp: entry.lastModified,
        version: entry.version,
      });
    }
  }

  /**
   * Sync with server when online
   */
  async syncWithServer(): Promise<void> {
    if (!this.isOnline || this.syncInProgress) return;

    this.syncInProgress = true;

    try {
      // Get all pending sync operations
      const pendingOperations = await this.getSyncQueue();
      
      // Sync each operation
      for (const operation of pendingOperations) {
        await this.syncOperation(operation);
      }

      // Pull latest data from server
      await this.pullFromServer();

      // Clear sync queue
      await this.clearSyncQueue();
    } catch (error) {
      console.error('Sync failed:', error);
    } finally {
      this.syncInProgress = false;
    }
  }

  private async syncOperation(operation: SyncOperation): Promise<void> {
    try {
      const response = await fetch(`/api/${operation.entityType}/${operation.entityId}`, {
        method: operation.type === 'delete' ? 'DELETE' : 
                operation.type === 'create' ? 'POST' : 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Version': operation.version.toString(),
          'X-Client-Timestamp': operation.timestamp.toString(),
        },
        body: operation.data ? JSON.stringify(operation.data) : undefined,
      });

      if (response.status === 409) {
        // Conflict detected - handle it
        const serverData = await response.json();
        await this.handleConflict(operation, serverData);
      } else if (!response.ok) {
        throw new Error(`Sync failed: ${response.statusText}`);
      }
    } catch (error) {
      console.error('Failed to sync operation:', operation, error);
      throw error;
    }
  }

  private async handleConflict(
    localOperation: SyncOperation,
    serverData: any
  ): Promise<void> {
    const local = await this.get(localOperation.entityType, localOperation.entityId);
    if (!local) return;

    const remote: CacheEntry = {
      id: `${localOperation.entityType}:${localOperation.entityId}`,
      data: serverData.data,
      timestamp: serverData.timestamp,
      version: serverData.version,
      lastModified: serverData.lastModified,
      metadata: {
        source: 'remote',
        syncStatus: 'conflict',
      },
    };

    // Use conflict resolution strategy
    const strategy = this.conflictResolvers.get('merge') || this.conflictResolvers.get('lastWriteWins')!;
    const resolved = strategy.resolve(local, remote);

    // Store resolved version
    await this.set(localOperation.entityType, localOperation.entityId, resolved.data, {
      conflictStrategy: 'resolved',
    });

    // Send resolved version to server
    await fetch(`/api/${localOperation.entityType}/${localOperation.entityId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Conflict-Resolution': 'true',
      },
      body: JSON.stringify({
        data: resolved.data,
        version: resolved.version,
        resolvedConflicts: resolved.conflicts,
      }),
    });
  }

  private async pullFromServer(): Promise<void> {
    try {
      // Get last sync timestamp
      const lastSync = localStorage.getItem('lastSyncTimestamp') || '0';
      
      const response = await fetch(`/api/sync/changes?since=${lastSync}`, {
        headers: {
          'Accept': 'application/json',
        },
      });

      if (!response.ok) return;

      const changes = await response.json();
      
      for (const change of changes) {
        const local = await this.get(change.entityType, change.entityId);
        
        if (!local || change.version > local.version) {
          // Server version is newer, update local
          await this.set(change.entityType, change.entityId, change.data, {
            conflictStrategy: 'serverWins',
          });
        } else if (change.version < local.version) {
          // Local version is newer, push to server
          await this.syncOperation({
            type: 'update',
            entityType: change.entityType,
            entityId: change.entityId,
            data: local.data,
            timestamp: local.timestamp,
            version: local.version,
          });
        }
      }

      localStorage.setItem('lastSyncTimestamp', Date.now().toString());
    } catch (error) {
      console.error('Failed to pull from server:', error);
    }
  }

  private async addToSyncQueue(operation: SyncOperation): Promise<void> {
    if (!this.db) return;

    const transaction = this.db.transaction(['syncQueue'], 'readwrite');
    const store = transaction.objectStore('syncQueue');

    await new Promise<void>((resolve, reject) => {
      const request = store.add(operation);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  private async getSyncQueue(): Promise<SyncOperation[]> {
    if (!this.db) return [];

    const transaction = this.db.transaction(['syncQueue'], 'readonly');
    const store = transaction.objectStore('syncQueue');

    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  private async clearSyncQueue(): Promise<void> {
    if (!this.db) return;

    const transaction = this.db.transaction(['syncQueue'], 'readwrite');
    const store = transaction.objectStore('syncQueue');

    await new Promise<void>((resolve, reject) => {
      const request = store.clear();
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Get sync status
   */
  async getSyncStatus(): Promise<{
    isOnline: boolean;
    pendingOperations: number;
    lastSync: string | null;
    conflicts: number;
  }> {
    const pendingOperations = await this.getSyncQueue();
    const allEntities = await this.getAll('*');
    const conflicts = allEntities.filter(e => e.metadata?.syncStatus === 'conflict').length;

    return {
      isOnline: this.isOnline,
      pendingOperations: pendingOperations.length,
      lastSync: localStorage.getItem('lastSyncTimestamp'),
      conflicts,
    };
  }

  /**
   * Force sync
   */
  async forceSync(): Promise<void> {
    if (this.isOnline) {
      await this.syncWithServer();
    }
  }
}

export const offlineCache = new OfflineCacheManager();

// Export hook for React components
export function useOfflineCache<T>(entityType: string, id?: string) {
  const [data, setData] = React.useState<CacheEntry<T> | CacheEntry<T>[] | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [syncStatus, setSyncStatus] = React.useState<any>(null);

  React.useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const result = id 
          ? await offlineCache.get<T>(entityType, id)
          : await offlineCache.getAll<T>(entityType);
        setData(result);
      } catch (error) {
        console.error('Failed to load from cache:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [entityType, id]);

  React.useEffect(() => {
    const updateSyncStatus = async () => {
      const status = await offlineCache.getSyncStatus();
      setSyncStatus(status);
    };

    updateSyncStatus();
    const interval = setInterval(updateSyncStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  const updateData = async (newData: T) => {
    if (!id) return;
    await offlineCache.set(entityType, id, newData);
    setData(prev => prev ? { ...prev as CacheEntry<T>, data: newData } : null);
  };

  const deleteData = async () => {
    if (!id) return;
    await offlineCache.delete(entityType, id);
    setData(null);
  };

  return {
    data,
    loading,
    syncStatus,
    updateData,
    deleteData,
    forceSync: offlineCache.forceSync.bind(offlineCache),
  };
}