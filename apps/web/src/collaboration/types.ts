/**
 * Real-time collaboration types and interfaces
 */

export interface CollaborationProvider {
  connect(documentId: string, userId: string): Promise<void>;
  disconnect(): void;
  sendOperation(operation: Operation): void;
  onOperation(callback: (operation: Operation) => void): void;
  onPresence(callback: (presence: PresenceState[]) => void): void;
  getCursor(): CursorPosition | null;
  setCursor(position: CursorPosition): void;
}

export interface Operation {
  type: 'insert' | 'delete' | 'retain' | 'format';
  position: number;
  content?: string;
  length?: number;
  attributes?: Record<string, any>;
  userId: string;
  timestamp: number;
}

export interface PresenceState {
  userId: string;
  userName: string;
  cursor?: CursorPosition;
  selection?: SelectionRange;
  color: string;
  lastSeen: number;
  isActive: boolean;
}

export interface CursorPosition {
  line: number;
  column: number;
  sectionId?: string;
}

export interface SelectionRange {
  start: CursorPosition;
  end: CursorPosition;
}

export interface CollaborativeDocument {
  id: string;
  title: string;
  content: Record<string, any>;
  version: string;
  lastModified: string;
  collaborators: PresenceState[];
  isLocked: boolean;
  lockExpiry?: string;
}

export interface DocumentChange {
  id: string;
  documentId: string;
  userId: string;
  operation: Operation;
  timestamp: string;
  version: string;
}

export interface ConflictResolution {
  conflictId: string;
  documentId: string;
  conflictingOperations: Operation[];
  resolvedOperation: Operation;
  strategy: 'last-write-wins' | 'merge' | 'manual';
  resolvedBy: string;
  resolvedAt: string;
}