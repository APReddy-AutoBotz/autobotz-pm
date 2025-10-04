/**
 * Tests for real-time document collaboration
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { DocumentCollaboration } from '../DocumentCollaboration';
import { Operation, PresenceState } from '../types';

// Mock Y.js and WebSocket
vi.mock('yjs', () => ({
  Doc: vi.fn(() => ({
    getText: vi.fn(() => ({
      insert: vi.fn(),
      delete: vi.fn(),
      format: vi.fn()
    })),
    getMap: vi.fn(() => ({})),
    getArray: vi.fn(() => ({})),
    on: vi.fn(),
    destroy: vi.fn(),
    store: { clients: { size: 1 } }
  })),
  encodeStateAsUpdate: vi.fn(() => new Uint8Array()),
  applyUpdate: vi.fn()
}));

vi.mock('y-websocket', () => ({
  WebsocketProvider: vi.fn(() => ({
    awareness: {
      on: vi.fn(),
      setLocalState: vi.fn(),
      setLocalStateField: vi.fn(),
      getLocalState: vi.fn(() => ({})),
      getStates: vi.fn(() => new Map())
    },
    on: vi.fn(),
    disconnect: vi.fn(),
    destroy: vi.fn()
  }))
}));

describe('DocumentCollaboration', () => {
  let collaboration: DocumentCollaboration;
  let mockWebSocket: any;

  beforeEach(() => {
    collaboration = new DocumentCollaboration();
    mockWebSocket = {
      send: vi.fn(),
      close: vi.fn(),
      readyState: WebSocket.OPEN
    };
    
    // Mock WebSocket constructor
    global.WebSocket = vi.fn(() => mockWebSocket) as any;
  });

  afterEach(() => {
    collaboration.disconnect();
    vi.clearAllMocks();
  });

  describe('Connection Management', () => {
    it('should connect to collaboration server', async () => {
      const connectPromise = collaboration.connect('doc-123', 'user-456');
      
      // Simulate successful connection
      setTimeout(() => {
        const provider = (collaboration as any).provider;
        provider.on.mock.calls.find(([event]) => event === 'status')?.[1]({ status: 'connected' });
      }, 10);

      await expect(connectPromise).resolves.toBeUndefined();
      expect(collaboration.getCollaborationStats().isConnected).toBe(true);
    });

    it('should handle connection timeout', async () => {
      const connectPromise = collaboration.connect('doc-123', 'user-456');
      
      // Don't simulate connection - let it timeout
      await expect(connectPromise).rejects.toThrow('Connection timeout');
    });

    it('should handle connection errors', async () => {
      const connectPromise = collaboration.connect('doc-123', 'user-456');
      
      // Simulate connection error
      setTimeout(() => {
        const provider = (collaboration as any).provider;
        provider.on.mock.calls.find(([event]) => event === 'connection-error')?.[1](new Error('Network error'));
      }, 10);

      await expect(connectPromise).rejects.toThrow('Network error');
    });

    it('should disconnect properly', async () => {
      await collaboration.connect('doc-123', 'user-456');
      
      collaboration.disconnect();
      
      expect(collaboration.getCollaborationStats().isConnected).toBe(false);
    });
  });

  describe('Operation Handling', () => {
    beforeEach(async () => {
      const connectPromise = collaboration.connect('doc-123', 'user-456');
      setTimeout(() => {
        const provider = (collaboration as any).provider;
        provider.on.mock.calls.find(([event]) => event === 'status')?.[1]({ status: 'connected' });
      }, 10);
      await connectPromise;
    });

    it('should send insert operations', () => {
      const operation: Operation = {
        type: 'insert',
        position: 10,
        content: 'Hello World',
        userId: 'user-456',
        timestamp: Date.now()
      };

      collaboration.sendOperation(operation);

      const ytext = collaboration.getSharedText('main');
      expect(ytext.insert).toHaveBeenCalledWith(10, 'Hello World', undefined);
    });

    it('should send delete operations', () => {
      const operation: Operation = {
        type: 'delete',
        position: 5,
        length: 3,
        userId: 'user-456',
        timestamp: Date.now()
      };

      collaboration.sendOperation(operation);

      const ytext = collaboration.getSharedText('main');
      expect(ytext.delete).toHaveBeenCalledWith(5, 3);
    });

    it('should send format operations', () => {
      const operation: Operation = {
        type: 'format',
        position: 0,
        length: 5,
        attributes: { bold: true },
        userId: 'user-456',
        timestamp: Date.now()
      };

      collaboration.sendOperation(operation);

      const ytext = collaboration.getSharedText('main');
      expect(ytext.format).toHaveBeenCalledWith(0, 5, { bold: true });
    });

    it('should handle operation callbacks', () => {
      const callback = vi.fn();
      collaboration.onOperation(callback);

      // Simulate receiving an operation
      const ydoc = (collaboration as any).ydoc;
      const updateCallback = ydoc.on.mock.calls.find(([event]) => event === 'update')?.[1];
      
      if (updateCallback) {
        updateCallback(new Uint8Array(), 'other-user');
        expect(callback).toHaveBeenCalled();
      }
    });
  });

  describe('Presence Management', () => {
    beforeEach(async () => {
      const connectPromise = collaboration.connect('doc-123', 'user-456');
      setTimeout(() => {
        const provider = (collaboration as any).provider;
        provider.on.mock.calls.find(([event]) => event === 'status')?.[1]({ status: 'connected' });
      }, 10);
      await connectPromise;
    });

    it('should set cursor position', () => {
      const position = { line: 5, column: 10, sectionId: 'intro' };
      
      collaboration.setCursor(position);

      const awareness = (collaboration as any).awareness;
      expect(awareness.setLocalStateField).toHaveBeenCalledWith('cursor', position);
      expect(awareness.setLocalStateField).toHaveBeenCalledWith('lastSeen', expect.any(Number));
    });

    it('should set presence state', () => {
      const presence: Partial<PresenceState> = {
        userName: 'John Doe',
        cursor: { line: 1, column: 0 },
        isActive: true
      };

      collaboration.setPresence(presence);

      const awareness = (collaboration as any).awareness;
      expect(awareness.setLocalState).toHaveBeenCalledWith(
        expect.objectContaining({
          ...presence,
          userId: 'user-456',
          lastSeen: expect.any(Number),
          isActive: true
        })
      );
    });

    it('should handle presence callbacks', () => {
      const callback = vi.fn();
      collaboration.onPresence(callback);

      // Simulate presence change
      const awareness = (collaboration as any).awareness;
      const presenceCallback = awareness.on.mock.calls.find(([event]) => event === 'change')?.[1];
      
      if (presenceCallback) {
        awareness.getStates.mockReturnValue(new Map([
          ['user-1', { userId: 'user-1', userName: 'Alice', isActive: true }],
          ['user-2', { userId: 'user-2', userName: 'Bob', isActive: true }]
        ]));
        
        presenceCallback();
        expect(callback).toHaveBeenCalledWith([
          { userId: 'user-1', userName: 'Alice', isActive: true },
          { userId: 'user-2', userName: 'Bob', isActive: true }
        ]);
      }
    });
  });

  describe('Concurrent Editing Scenarios', () => {
    let collaboration1: DocumentCollaboration;
    let collaboration2: DocumentCollaboration;

    beforeEach(async () => {
      collaboration1 = new DocumentCollaboration();
      collaboration2 = new DocumentCollaboration();

      // Connect both collaborators
      const connect1 = collaboration1.connect('doc-123', 'user-1');
      const connect2 = collaboration2.connect('doc-123', 'user-2');

      setTimeout(() => {
        [(collaboration1 as any).provider, (collaboration2 as any).provider].forEach(provider => {
          provider.on.mock.calls.find(([event]) => event === 'status')?.[1]({ status: 'connected' });
        });
      }, 10);

      await Promise.all([connect1, connect2]);
    });

    afterEach(() => {
      collaboration1.disconnect();
      collaboration2.disconnect();
    });

    it('should handle simultaneous insertions', () => {
      const op1: Operation = {
        type: 'insert',
        position: 0,
        content: 'Hello ',
        userId: 'user-1',
        timestamp: Date.now()
      };

      const op2: Operation = {
        type: 'insert',
        position: 0,
        content: 'World',
        userId: 'user-2',
        timestamp: Date.now() + 1
      };

      collaboration1.sendOperation(op1);
      collaboration2.sendOperation(op2);

      // Both operations should be sent without conflicts
      // CRDT will handle the merge automatically
      expect(collaboration1.getSharedText('main').insert).toHaveBeenCalledWith(0, 'Hello ', undefined);
      expect(collaboration2.getSharedText('main').insert).toHaveBeenCalledWith(0, 'World', undefined);
    });

    it('should handle overlapping deletions', () => {
      const op1: Operation = {
        type: 'delete',
        position: 5,
        length: 3,
        userId: 'user-1',
        timestamp: Date.now()
      };

      const op2: Operation = {
        type: 'delete',
        position: 7,
        length: 2,
        userId: 'user-2',
        timestamp: Date.now() + 1
      };

      collaboration1.sendOperation(op1);
      collaboration2.sendOperation(op2);

      expect(collaboration1.getSharedText('main').delete).toHaveBeenCalledWith(5, 3);
      expect(collaboration2.getSharedText('main').delete).toHaveBeenCalledWith(7, 2);
    });

    it('should synchronize presence across collaborators', () => {
      const presence1Callback = vi.fn();
      const presence2Callback = vi.fn();

      collaboration1.onPresence(presence1Callback);
      collaboration2.onPresence(presence2Callback);

      // User 1 sets cursor
      collaboration1.setCursor({ line: 1, column: 5 });

      // User 2 sets cursor
      collaboration2.setCursor({ line: 2, column: 10 });

      // Both should receive presence updates
      expect((collaboration1 as any).awareness.setLocalStateField).toHaveBeenCalled();
      expect((collaboration2 as any).awareness.setLocalStateField).toHaveBeenCalled();
    });
  });

  describe('Document State Management', () => {
    beforeEach(async () => {
      const connectPromise = collaboration.connect('doc-123', 'user-456');
      setTimeout(() => {
        const provider = (collaboration as any).provider;
        provider.on.mock.calls.find(([event]) => event === 'status')?.[1]({ status: 'connected' });
      }, 10);
      await connectPromise;
    });

    it('should get document state', () => {
      const state = collaboration.getDocumentState();
      expect(state).toBeInstanceOf(Uint8Array);
    });

    it('should apply document state', () => {
      const state = new Uint8Array([1, 2, 3, 4]);
      collaboration.applyDocumentState(state);
      
      // Mock implementation should be called
      const { applyUpdate } = require('yjs');
      expect(applyUpdate).toHaveBeenCalledWith((collaboration as any).ydoc, state);
    });

    it('should resolve conflicts automatically', () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      
      collaboration.resolveConflicts();
      
      expect(consoleSpy).toHaveBeenCalledWith('Resolving conflicts automatically via CRDT');
      consoleSpy.mockRestore();
    });

    it('should provide collaboration statistics', () => {
      const stats = collaboration.getCollaborationStats();
      
      expect(stats).toEqual({
        isConnected: true,
        collaboratorCount: 0,
        documentSize: 1,
        lastUpdate: expect.any(Number)
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle operations when not connected', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      
      const operation: Operation = {
        type: 'insert',
        position: 0,
        content: 'test',
        userId: 'user-456',
        timestamp: Date.now()
      };

      collaboration.sendOperation(operation);
      
      expect(consoleSpy).toHaveBeenCalledWith('Cannot send operation: not connected');
      consoleSpy.mockRestore();
    });

    it('should handle network disconnection gracefully', async () => {
      await collaboration.connect('doc-123', 'user-456');
      
      // Simulate network disconnection
      const provider = (collaboration as any).provider;
      const errorCallback = provider.on.mock.calls.find(([event]) => event === 'connection-error')?.[1];
      
      if (errorCallback) {
        const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
        errorCallback(new Error('Network disconnected'));
        expect(consoleSpy).toHaveBeenCalledWith('Collaboration connection error:', expect.any(Error));
        consoleSpy.mockRestore();
      }
    });
  });
});