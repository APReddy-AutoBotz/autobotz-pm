/**
 * CRDT-based document collaboration using Yjs
 */
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { Awareness } from 'y-protocols/awareness';
import { 
  CollaborationProvider, 
  Operation, 
  PresenceState, 
  CursorPosition,
  SelectionRange 
} from './types';

export class DocumentCollaboration implements CollaborationProvider {
  private ydoc: Y.Doc;
  private provider: WebsocketProvider;
  private awareness: Awareness;
  private documentId: string;
  private userId: string;
  private operationCallbacks: ((operation: Operation) => void)[] = [];
  private presenceCallbacks: ((presence: PresenceState[]) => void)[] = [];
  private isConnected = false;

  constructor() {
    this.ydoc = new Y.Doc();
  }

  async connect(documentId: string, userId: string): Promise<void> {
    this.documentId = documentId;
    this.userId = userId;

    // Initialize WebSocket provider
    const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:3003';
    this.provider = new WebsocketProvider(
      wsUrl,
      `doc-${documentId}`,
      this.ydoc,
      {
        connect: true,
        maxBackoffTime: 5000,
        resyncInterval: 10000
      }
    );

    this.awareness = this.provider.awareness;

    // Set up event listeners
    this.setupEventListeners();

    // Wait for connection
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Connection timeout'));
      }, 10000);

      this.provider.on('status', (event: { status: string }) => {
        if (event.status === 'connected') {
          clearTimeout(timeout);
          this.isConnected = true;
          resolve();
        }
      });

      this.provider.on('connection-error', (error: Error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  }

  disconnect(): void {
    if (this.provider) {
      this.provider.disconnect();
      this.provider.destroy();
    }
    if (this.ydoc) {
      this.ydoc.destroy();
    }
    this.isConnected = false;
  }

  private setupEventListeners(): void {
    // Listen for document updates
    this.ydoc.on('update', (update: Uint8Array, origin: any) => {
      if (origin !== this.userId) {
        // Convert Y.js update to our operation format
        const operation = this.convertUpdateToOperation(update, origin);
        this.operationCallbacks.forEach(callback => callback(operation));
      }
    });

    // Listen for awareness changes (presence)
    this.awareness.on('change', () => {
      const states = Array.from(this.awareness.getStates().values()) as PresenceState[];
      this.presenceCallbacks.forEach(callback => callback(states));
    });

    // Handle connection status
    this.provider.on('status', (event: { status: string }) => {
      console.log('Collaboration status:', event.status);
    });

    this.provider.on('connection-error', (error: Error) => {
      console.error('Collaboration connection error:', error);
    });
  }

  private convertUpdateToOperation(update: Uint8Array, origin: any): Operation {
    // Convert Y.js update to our operation format
    // This is a simplified conversion - in practice, you'd need more sophisticated parsing
    return {
      type: 'retain', // Default type
      position: 0,
      userId: origin || 'unknown',
      timestamp: Date.now()
    };
  }

  sendOperation(operation: Operation): void {
    if (!this.isConnected) {
      console.warn('Cannot send operation: not connected');
      return;
    }

    // Convert operation to Y.js format and apply
    const ytext = this.getSharedText(operation.sectionId || 'main');
    
    switch (operation.type) {
      case 'insert':
        if (operation.content) {
          ytext.insert(operation.position, operation.content, operation.attributes);
        }
        break;
      case 'delete':
        if (operation.length) {
          ytext.delete(operation.position, operation.length);
        }
        break;
      case 'format':
        if (operation.length && operation.attributes) {
          ytext.format(operation.position, operation.length, operation.attributes);
        }
        break;
    }
  }

  onOperation(callback: (operation: Operation) => void): void {
    this.operationCallbacks.push(callback);
  }

  onPresence(callback: (presence: PresenceState[]) => void): void {
    this.presenceCallbacks.push(callback);
  }

  getCursor(): CursorPosition | null {
    const localState = this.awareness.getLocalState();
    return localState?.cursor || null;
  }

  setCursor(position: CursorPosition): void {
    this.awareness.setLocalStateField('cursor', position);
    this.awareness.setLocalStateField('lastSeen', Date.now());
  }

  setPresence(presence: Partial<PresenceState>): void {
    const currentState = this.awareness.getLocalState() || {};
    this.awareness.setLocalState({
      ...currentState,
      ...presence,
      userId: this.userId,
      lastSeen: Date.now(),
      isActive: true
    });
  }

  getSharedText(sectionId: string): Y.Text {
    return this.ydoc.getText(sectionId);
  }

  getSharedMap(mapId: string): Y.Map<any> {
    return this.ydoc.getMap(mapId);
  }

  getSharedArray(arrayId: string): Y.Array<any> {
    return this.ydoc.getArray(arrayId);
  }

  // Document versioning support
  getDocumentState(): Uint8Array {
    return Y.encodeStateAsUpdate(this.ydoc);
  }

  applyDocumentState(state: Uint8Array): void {
    Y.applyUpdate(this.ydoc, state);
  }

  // Conflict resolution
  resolveConflicts(): void {
    // Y.js handles conflicts automatically through CRDT algorithms
    // This method can be used for custom conflict resolution logic
    console.log('Resolving conflicts automatically via CRDT');
  }

  // Get document statistics
  getCollaborationStats() {
    return {
      isConnected: this.isConnected,
      collaboratorCount: this.awareness.getStates().size,
      documentSize: this.ydoc.store.clients.size,
      lastUpdate: Date.now()
    };
  }
}

// Singleton instance for global access
export const documentCollaboration = new DocumentCollaboration();