/**
 * Offline Storage Utilities
 * Handles local data caching and synchronization for offline functionality
 */

interface OfflineData {
  id: string;
  type: 'task' | 'document' | 'project' | 'board' | 'comment';
  data: any;
  timestamp: number;
  action: 'create' | 'update' | 'delete';
  synced: boolean;
}

interface StorageConfig {
  dbName: string;
  version: number;
  stores: string[];
}

class OfflineStorage {
  private db: IDBDatabase | null = null;
  private config: StorageConfig;

  constructor(config: StorageConfig = {
    dbName: 'autobotz-pm-offline',
    version: 1,
    stores: ['tasks', 'documents', 'projects', 'boards', 'comments', 'actions']
  }) {
    this.config = config;
  }

  // Initialize IndexedDB
  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.config.dbName, this.config.version);

      request.onerror = () => {
        console.error('Failed to open IndexedDB:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        console.log('IndexedDB initialized successfully');
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        // Create object stores
        this.config.stores.forEach(storeName => {
          if (!db.objectStoreNames.contains(storeName)) {
            const store = db.createObjectStore(storeName, { keyPath: 'id' });
            
            // Add indexes for common queries
            if (storeName === 'actions') {
              store.createIndex('synced', 'synced', { unique: false });
              store.createIndex('timestamp', 'timestamp', { unique: false });
            }
            
            if (storeName === 'tasks') {
              store.createIndex('boardId', 'boardId', { unique: false });
              store.createIndex('assigneeId', 'assigneeId', { unique: false });
            }
            
            if (storeName === 'documents') {
              store.createIndex('projectId', 'projectId', { unique: false });
              store.createIndex('type', 'type', { unique: false });
            }
          }
        });
      };
    });
  }

  // Store data offline
  async store(storeName: string, data: any): Promise<void> {
    if (!this.db) {
      await this.init();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      
      const request = store.put({
        ...data,
        timestamp: Date.now(),
        synced: false
      });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // Retrieve data from offline storage
  async get(storeName: string, id: string): Promise<any | null> {
    if (!this.db) {
      await this.init();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.get(id);

      request.onsuccess = () => {
        resolve(request.result || null);
      };
      request.onerror = () => reject(request.error);
    });
  }

  // Get all data from a store
  async getAll(storeName: string): Promise<any[]> {
    if (!this.db) {
      await this.init();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // Query data with index
  async query(storeName: string, indexName: string, value: any): Promise<any[]> {
    if (!this.db) {
      await this.init();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const index = store.index(indexName);
      const request = index.getAll(value);

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  // Delete data from offline storage
  async delete(storeName: string, id: string): Promise<void> {
    if (!this.db) {
      await this.init();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // Store offline action for later sync
  async storeAction(action: OfflineData): Promise<void> {
    return this.store('actions', {
      ...action,
      id: `${action.type}_${action.id}_${Date.now()}`,
      timestamp: Date.now(),
      synced: false
    });
  }

  // Get unsynced actions
  async getUnsyncedActions(): Promise<OfflineData[]> {
    if (!this.db) {
      await this.init();
    }

    return new Promise((resolve, reject) => {
      try {
        const transaction = this.db!.transaction(['actions'], 'readonly');
        const store = transaction.objectStore('actions');
        
        // Try to use the index, fall back to scanning all records if index fails
        try {
          const index = store.index('synced');
          const request = index.getAll(false);
          
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => {
            // Fallback: scan all records
            this.getAllUnsyncedFallback(store, resolve, reject);
          };
        } catch (indexError) {
          // Fallback: scan all records
          this.getAllUnsyncedFallback(store, resolve, reject);
        }
      } catch (error) {
        reject(error);
      }
    });
  }

  private getAllUnsyncedFallback(store: IDBObjectStore, resolve: (value: OfflineData[]) => void, reject: (reason?: any) => void): void {
    const request = store.getAll();
    request.onsuccess = () => {
      const allRecords = request.result;
      const unsyncedRecords = allRecords.filter(record => record.synced === false);
      resolve(unsyncedRecords);
    };
    request.onerror = () => reject(request.error);
  }

  // Mark action as synced
  async markActionSynced(actionId: string): Promise<void> {
    if (!this.db) {
      await this.init();
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['actions'], 'readwrite');
      const store = transaction.objectStore('actions');
      
      const getRequest = store.get(actionId);
      getRequest.onsuccess = () => {
        const action = getRequest.result;
        if (action) {
          action.synced = true;
          const putRequest = store.put(action);
          putRequest.onsuccess = () => resolve();
          putRequest.onerror = () => reject(putRequest.error);
        } else {
          resolve();
        }
      };
      getRequest.onerror = () => reject(getRequest.error);
    });
  }

  // Clear all data
  async clear(): Promise<void> {
    if (!this.db) {
      await this.init();
    }

    const promises = this.config.stores.map(storeName => {
      return new Promise<void>((resolve, reject) => {
        const transaction = this.db!.transaction([storeName], 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.clear();

        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      });
    });

    await Promise.all(promises);
  }

  // Get storage usage
  async getStorageUsage(): Promise<{ used: number; quota: number }> {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const estimate = await navigator.storage.estimate();
      return {
        used: estimate.usage || 0,
        quota: estimate.quota || 0
      };
    }
    return { used: 0, quota: 0 };
  }

  // Close database connection
  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}

// Task-specific offline operations
export class TaskOfflineManager {
  private storage: OfflineStorage;

  constructor() {
    this.storage = new OfflineStorage();
  }

  async init(): Promise<void> {
    await this.storage.init();
  }

  async cacheTask(task: any): Promise<void> {
    await this.storage.store('tasks', task);
  }

  async getCachedTask(taskId: string): Promise<any | null> {
    return this.storage.get('tasks', taskId);
  }

  async getCachedTasksByBoard(boardId: string): Promise<any[]> {
    return this.storage.query('tasks', 'boardId', boardId);
  }

  async createTaskOffline(task: any): Promise<void> {
    // Store task locally
    await this.storage.store('tasks', { ...task, offline: true });
    
    // Store action for sync
    await this.storage.storeAction({
      id: task.id,
      type: 'task',
      data: task,
      timestamp: Date.now(),
      action: 'create',
      synced: false
    });
  }

  async updateTaskOffline(taskId: string, updates: any): Promise<void> {
    // Get existing task
    const existingTask = await this.storage.get('tasks', taskId);
    if (existingTask) {
      const updatedTask = { ...existingTask, ...updates };
      await this.storage.store('tasks', updatedTask);
      
      // Store action for sync
      await this.storage.storeAction({
        id: taskId,
        type: 'task',
        data: updates,
        timestamp: Date.now(),
        action: 'update',
        synced: false
      });
    }
  }

  async deleteTaskOffline(taskId: string): Promise<void> {
    // Mark as deleted locally
    const existingTask = await this.storage.get('tasks', taskId);
    if (existingTask) {
      await this.storage.store('tasks', { ...existingTask, deleted: true });
      
      // Store action for sync
      await this.storage.storeAction({
        id: taskId,
        type: 'task',
        data: { id: taskId },
        timestamp: Date.now(),
        action: 'delete',
        synced: false
      });
    }
  }
}

// Document-specific offline operations
export class DocumentOfflineManager {
  private storage: OfflineStorage;

  constructor() {
    this.storage = new OfflineStorage();
  }

  async init(): Promise<void> {
    await this.storage.init();
  }

  async cacheDocument(document: any): Promise<void> {
    await this.storage.store('documents', document);
  }

  async getCachedDocument(documentId: string): Promise<any | null> {
    return this.storage.get('documents', documentId);
  }

  async getCachedDocumentsByProject(projectId: string): Promise<any[]> {
    return this.storage.query('documents', 'projectId', projectId);
  }

  async updateDocumentOffline(documentId: string, content: any): Promise<void> {
    const existingDoc = await this.storage.get('documents', documentId);
    if (existingDoc) {
      const updatedDoc = { 
        ...existingDoc, 
        content,
        lastModified: new Date().toISOString(),
        offline: true
      };
      await this.storage.store('documents', updatedDoc);
      
      // Store action for sync
      await this.storage.storeAction({
        id: documentId,
        type: 'document',
        data: { content },
        timestamp: Date.now(),
        action: 'update',
        synced: false
      });
    }
  }
}

// Sync manager for offline data
export class OfflineSyncManager {
  private storage: OfflineStorage;
  private isOnline: boolean = navigator.onLine;

  constructor() {
    this.storage = new OfflineStorage();
    this.setupNetworkListeners();
  }

  async init(): Promise<void> {
    await this.storage.init();
  }

  private setupNetworkListeners(): void {
    window.addEventListener('online', () => {
      this.isOnline = true;
      this.syncOfflineData();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
    });
  }

  async syncOfflineData(): Promise<void> {
    if (!this.isOnline) {
      console.log('Cannot sync: offline');
      return;
    }

    try {
      const unsyncedActions = await this.storage.getUnsyncedActions();
      console.log(`Syncing ${unsyncedActions.length} offline actions`);

      for (const action of unsyncedActions) {
        try {
          await this.syncAction(action);
          await this.storage.markActionSynced(action.id);
        } catch (error) {
          console.error('Failed to sync action:', action, error);
        }
      }
    } catch (error) {
      console.error('Sync failed:', error);
    }
  }

  private async syncAction(action: OfflineData): Promise<void> {
    const { type, data, action: actionType } = action;
    
    let url = '';
    let method = 'POST';
    
    switch (type) {
      case 'task':
        url = actionType === 'create' ? '/api/tasks' : `/api/tasks/${data.id}`;
        method = actionType === 'create' ? 'POST' : actionType === 'update' ? 'PUT' : 'DELETE';
        break;
      case 'document':
        url = actionType === 'create' ? '/api/documents' : `/api/documents/${data.id}`;
        method = actionType === 'create' ? 'POST' : actionType === 'update' ? 'PUT' : 'DELETE';
        break;
      // Add other types as needed
    }

    if (url) {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: actionType !== 'delete' ? JSON.stringify(data) : undefined,
      });

      if (!response.ok) {
        throw new Error(`Sync failed: ${response.statusText}`);
      }
    }
  }
}

// Create singleton instances
export const offlineStorage = new OfflineStorage();
export const taskOfflineManager = new TaskOfflineManager();
export const documentOfflineManager = new DocumentOfflineManager();
export const offlineSyncManager = new OfflineSyncManager();

// Initialize all managers
export const initializeOfflineStorage = async (): Promise<void> => {
  await Promise.all([
    offlineStorage.init(),
    taskOfflineManager.init(),
    documentOfflineManager.init(),
    offlineSyncManager.init(),
  ]);
  console.log('Offline storage initialized');
};

export default {
  OfflineStorage,
  TaskOfflineManager,
  DocumentOfflineManager,
  OfflineSyncManager,
  offlineStorage,
  taskOfflineManager,
  documentOfflineManager,
  offlineSyncManager,
  initializeOfflineStorage,
};