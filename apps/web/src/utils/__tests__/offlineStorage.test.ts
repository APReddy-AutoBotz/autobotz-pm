/**
 * Offline Storage Tests
 * Tests for offline data caching and synchronization
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { OfflineStorage, TaskOfflineManager, DocumentOfflineManager, OfflineSyncManager } from '../offlineStorage';

// Mock IndexedDB
const mockIDBDatabase = {
  transaction: vi.fn(),
  close: vi.fn(),
  objectStoreNames: {
    contains: vi.fn(),
  },
  createObjectStore: vi.fn(() => ({
    createIndex: vi.fn(),
  })),
};

const mockIDBTransaction = {
  objectStore: vi.fn(),
};

const mockIDBObjectStore = {
  put: vi.fn(() => ({ onsuccess: null, onerror: null })),
  get: vi.fn(() => ({ onsuccess: null, onerror: null, result: null })),
  getAll: vi.fn(() => ({ onsuccess: null, onerror: null, result: [] })),
  delete: vi.fn(() => ({ onsuccess: null, onerror: null })),
  clear: vi.fn(() => ({ onsuccess: null, onerror: null })),
  index: vi.fn(() => ({
    getAll: vi.fn(() => ({ onsuccess: null, onerror: null, result: [] })),
  })),
};

const mockIDBRequest = {
  onsuccess: null,
  onerror: null,
  onupgradeneeded: null,
  result: mockIDBDatabase,
  error: null,
};

// Mock global IndexedDB
Object.defineProperty(global, 'indexedDB', {
  value: {
    open: vi.fn(() => mockIDBRequest),
  },
  writable: true,
});

// Mock navigator
Object.defineProperty(global, 'navigator', {
  value: {
    onLine: true,
    storage: {
      estimate: vi.fn(() => Promise.resolve({ usage: 1000, quota: 10000 })),
    },
  },
  writable: true,
});

// Mock window
Object.defineProperty(global, 'window', {
  value: {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  },
  writable: true,
});

describe('OfflineStorage', () => {
  let storage: OfflineStorage;

  beforeEach(() => {
    vi.clearAllMocks();
    storage = new OfflineStorage();
    
    // Setup mock responses
    mockIDBDatabase.transaction.mockReturnValue(mockIDBTransaction);
    mockIDBTransaction.objectStore.mockReturnValue(mockIDBObjectStore);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('init', () => {
    it('should initialize IndexedDB successfully', async () => {
      // Simulate successful initialization
      setTimeout(() => {
        if (mockIDBRequest.onsuccess) {
          mockIDBRequest.onsuccess();
        }
      }, 0);

      await expect(storage.init()).resolves.toBeUndefined();
      expect(global.indexedDB.open).toHaveBeenCalledWith('autobotz-pm-offline', 1);
    });

    it('should handle initialization error', async () => {
      const error = new Error('Init failed');
      
      setTimeout(() => {
        if (mockIDBRequest.onerror) {
          mockIDBRequest.error = error;
          mockIDBRequest.onerror();
        }
      }, 0);

      await expect(storage.init()).rejects.toThrow('Init failed');
    });

    it('should create object stores on upgrade', async () => {
      mockIDBDatabase.objectStoreNames.contains.mockReturnValue(false);
      
      setTimeout(() => {
        if (mockIDBRequest.onupgradeneeded) {
          mockIDBRequest.onupgradeneeded({ target: mockIDBRequest });
        }
        if (mockIDBRequest.onsuccess) {
          mockIDBRequest.onsuccess();
        }
      }, 0);

      await storage.init();

      expect(mockIDBDatabase.createObjectStore).toHaveBeenCalledWith('tasks', { keyPath: 'id' });
      expect(mockIDBDatabase.createObjectStore).toHaveBeenCalledWith('documents', { keyPath: 'id' });
    });
  });

  describe('store', () => {
    it('should store data successfully', async () => {
      const testData = { id: 'test-1', title: 'Test Task' };
      
      // Mock successful store operation
      setTimeout(() => {
        const putRequest = mockIDBObjectStore.put();
        if (putRequest.onsuccess) {
          putRequest.onsuccess();
        }
      }, 0);

      await expect(storage.store('tasks', testData)).resolves.toBeUndefined();
      expect(mockIDBObjectStore.put).toHaveBeenCalledWith({
        ...testData,
        timestamp: expect.any(Number),
        synced: false,
      });
    });

    it('should handle store error', async () => {
      const testData = { id: 'test-1', title: 'Test Task' };
      const error = new Error('Store failed');
      
      setTimeout(() => {
        const putRequest = mockIDBObjectStore.put();
        putRequest.error = error;
        if (putRequest.onerror) {
          putRequest.onerror();
        }
      }, 0);

      await expect(storage.store('tasks', testData)).rejects.toThrow('Store failed');
    });
  });

  describe('get', () => {
    it('should retrieve data successfully', async () => {
      const testData = { id: 'test-1', title: 'Test Task' };
      
      setTimeout(() => {
        const getRequest = mockIDBObjectStore.get();
        getRequest.result = testData;
        if (getRequest.onsuccess) {
          getRequest.onsuccess();
        }
      }, 0);

      const result = await storage.get('tasks', 'test-1');
      expect(result).toEqual(testData);
      expect(mockIDBObjectStore.get).toHaveBeenCalledWith('test-1');
    });

    it('should return null when data not found', async () => {
      setTimeout(() => {
        const getRequest = mockIDBObjectStore.get();
        getRequest.result = undefined;
        if (getRequest.onsuccess) {
          getRequest.onsuccess();
        }
      }, 0);

      const result = await storage.get('tasks', 'nonexistent');
      expect(result).toBeNull();
    });
  });

  describe('getAll', () => {
    it('should retrieve all data successfully', async () => {
      const testData = [
        { id: 'test-1', title: 'Test Task 1' },
        { id: 'test-2', title: 'Test Task 2' },
      ];
      
      setTimeout(() => {
        const getAllRequest = mockIDBObjectStore.getAll();
        getAllRequest.result = testData;
        if (getAllRequest.onsuccess) {
          getAllRequest.onsuccess();
        }
      }, 0);

      const result = await storage.getAll('tasks');
      expect(result).toEqual(testData);
      expect(mockIDBObjectStore.getAll).toHaveBeenCalled();
    });
  });

  describe('query', () => {
    it('should query data by index successfully', async () => {
      const testData = [{ id: 'test-1', boardId: 'board-1', title: 'Test Task' }];
      
      setTimeout(() => {
        const getAllRequest = mockIDBObjectStore.index().getAll();
        getAllRequest.result = testData;
        if (getAllRequest.onsuccess) {
          getAllRequest.onsuccess();
        }
      }, 0);

      const result = await storage.query('tasks', 'boardId', 'board-1');
      expect(result).toEqual(testData);
      expect(mockIDBObjectStore.index).toHaveBeenCalledWith('boardId');
    });
  });

  describe('delete', () => {
    it('should delete data successfully', async () => {
      setTimeout(() => {
        const deleteRequest = mockIDBObjectStore.delete();
        if (deleteRequest.onsuccess) {
          deleteRequest.onsuccess();
        }
      }, 0);

      await expect(storage.delete('tasks', 'test-1')).resolves.toBeUndefined();
      expect(mockIDBObjectStore.delete).toHaveBeenCalledWith('test-1');
    });
  });

  describe('getStorageUsage', () => {
    it('should return storage usage when supported', async () => {
      const usage = await storage.getStorageUsage();
      expect(usage).toEqual({ used: 1000, quota: 10000 });
    });

    it('should return zero usage when not supported', async () => {
      const originalNavigator = global.navigator;
      // @ts-ignore
      global.navigator = {};

      const usage = await storage.getStorageUsage();
      expect(usage).toEqual({ used: 0, quota: 0 });

      global.navigator = originalNavigator;
    });
  });
});

describe('TaskOfflineManager', () => {
  let taskManager: TaskOfflineManager;

  beforeEach(() => {
    vi.clearAllMocks();
    taskManager = new TaskOfflineManager();
    
    // Setup mock responses
    mockIDBDatabase.transaction.mockReturnValue(mockIDBTransaction);
    mockIDBTransaction.objectStore.mockReturnValue(mockIDBObjectStore);
  });

  describe('createTaskOffline', () => {
    it('should create task offline and store action', async () => {
      const task = { id: 'task-1', title: 'Test Task', boardId: 'board-1' };
      
      // Mock successful operations
      setTimeout(() => {
        const putRequest = mockIDBObjectStore.put();
        if (putRequest.onsuccess) {
          putRequest.onsuccess();
        }
      }, 0);

      await taskManager.createTaskOffline(task);

      expect(mockIDBObjectStore.put).toHaveBeenCalledWith({
        ...task,
        offline: true,
        timestamp: expect.any(Number),
        synced: false,
      });
    });
  });

  describe('updateTaskOffline', () => {
    it('should update task offline when task exists', async () => {
      const existingTask = { id: 'task-1', title: 'Original Task' };
      const updates = { title: 'Updated Task' };
      
      // Mock get request
      setTimeout(() => {
        const getRequest = mockIDBObjectStore.get();
        getRequest.result = existingTask;
        if (getRequest.onsuccess) {
          getRequest.onsuccess();
        }
      }, 0);

      // Mock put request
      setTimeout(() => {
        const putRequest = mockIDBObjectStore.put();
        if (putRequest.onsuccess) {
          putRequest.onsuccess();
        }
      }, 10);

      await taskManager.updateTaskOffline('task-1', updates);

      expect(mockIDBObjectStore.get).toHaveBeenCalledWith('task-1');
    });
  });

  describe('getCachedTasksByBoard', () => {
    it('should retrieve tasks by board ID', async () => {
      const tasks = [
        { id: 'task-1', boardId: 'board-1', title: 'Task 1' },
        { id: 'task-2', boardId: 'board-1', title: 'Task 2' },
      ];
      
      setTimeout(() => {
        const getAllRequest = mockIDBObjectStore.index().getAll();
        getAllRequest.result = tasks;
        if (getAllRequest.onsuccess) {
          getAllRequest.onsuccess();
        }
      }, 0);

      const result = await taskManager.getCachedTasksByBoard('board-1');
      expect(result).toEqual(tasks);
    });
  });
});

describe('DocumentOfflineManager', () => {
  let docManager: DocumentOfflineManager;

  beforeEach(() => {
    vi.clearAllMocks();
    docManager = new DocumentOfflineManager();
    
    // Setup mock responses
    mockIDBDatabase.transaction.mockReturnValue(mockIDBTransaction);
    mockIDBTransaction.objectStore.mockReturnValue(mockIDBObjectStore);
  });

  describe('updateDocumentOffline', () => {
    it('should update document content offline', async () => {
      const existingDoc = { id: 'doc-1', title: 'Test Doc', content: 'Original content' };
      const newContent = 'Updated content';
      
      // Mock get request
      setTimeout(() => {
        const getRequest = mockIDBObjectStore.get();
        getRequest.result = existingDoc;
        if (getRequest.onsuccess) {
          getRequest.onsuccess();
        }
      }, 0);

      // Mock put request
      setTimeout(() => {
        const putRequest = mockIDBObjectStore.put();
        if (putRequest.onsuccess) {
          putRequest.onsuccess();
        }
      }, 10);

      await docManager.updateDocumentOffline('doc-1', newContent);

      expect(mockIDBObjectStore.get).toHaveBeenCalledWith('doc-1');
    });
  });
});

describe('OfflineSyncManager', () => {
  let syncManager: OfflineSyncManager;

  beforeEach(() => {
    vi.clearAllMocks();
    syncManager = new OfflineSyncManager();
    
    // Setup mock responses
    mockIDBDatabase.transaction.mockReturnValue(mockIDBTransaction);
    mockIDBTransaction.objectStore.mockReturnValue(mockIDBObjectStore);
  });

  describe('syncOfflineData', () => {
    it('should not sync when offline', async () => {
      // Mock offline state
      Object.defineProperty(global.navigator, 'onLine', {
        value: false,
        writable: true,
      });

      const consoleSpy = vi.spyOn(console, 'log');
      await syncManager.syncOfflineData();

      expect(consoleSpy).toHaveBeenCalledWith('Cannot sync: offline');
    });

    it('should sync unsynced actions when online', async () => {
      // Mock online state
      Object.defineProperty(global.navigator, 'onLine', {
        value: true,
        writable: true,
      });

      const unsyncedActions = [
        {
          id: 'action-1',
          type: 'task' as const,
          data: { id: 'task-1', title: 'Test Task' },
          action: 'create' as const,
          timestamp: Date.now(),
          synced: false,
        },
      ];

      // Mock get unsynced actions
      setTimeout(() => {
        const getAllRequest = mockIDBObjectStore.index().getAll();
        getAllRequest.result = unsyncedActions;
        if (getAllRequest.onsuccess) {
          getAllRequest.onsuccess();
        }
      }, 0);

      // Mock fetch
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({}),
      });

      // Mock localStorage
      Object.defineProperty(global, 'localStorage', {
        value: {
          getItem: vi.fn(() => 'mock-token'),
        },
        writable: true,
      });

      await syncManager.syncOfflineData();

      expect(global.fetch).toHaveBeenCalledWith('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer mock-token',
        },
        body: JSON.stringify({ id: 'task-1', title: 'Test Task' }),
      });
    });
  });
});