/**
 * Manages user presence and cursor positions in collaborative editing
 */
import { PresenceState, CursorPosition, SelectionRange } from './types';

export class PresenceManager {
  private presenceStates = new Map<string, PresenceState>();
  private presenceCallbacks: ((states: PresenceState[]) => void)[] = [];
  private cursorColors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
    '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'
  ];
  private colorIndex = 0;

  updatePresence(userId: string, presence: Partial<PresenceState>): void {
    const existing = this.presenceStates.get(userId);
    const color = existing?.color || this.getNextColor();
    
    const updatedPresence: PresenceState = {
      userId,
      userName: presence.userName || existing?.userName || 'Anonymous',
      cursor: presence.cursor,
      selection: presence.selection,
      color,
      lastSeen: Date.now(),
      isActive: true,
      ...presence
    };

    this.presenceStates.set(userId, updatedPresence);
    this.notifyPresenceChange();
  }

  removePresence(userId: string): void {
    this.presenceStates.delete(userId);
    this.notifyPresenceChange();
  }

  getPresenceStates(): PresenceState[] {
    return Array.from(this.presenceStates.values());
  }

  getActiveUsers(): PresenceState[] {
    const now = Date.now();
    return this.getPresenceStates().filter(
      state => state.isActive && (now - state.lastSeen) < 30000 // 30 seconds
    );
  }

  onPresenceChange(callback: (states: PresenceState[]) => void): void {
    this.presenceCallbacks.push(callback);
  }

  private notifyPresenceChange(): void {
    const states = this.getPresenceStates();
    this.presenceCallbacks.forEach(callback => callback(states));
  }

  private getNextColor(): string {
    const color = this.cursorColors[this.colorIndex % this.cursorColors.length];
    this.colorIndex++;
    return color;
  }

  // Cleanup inactive users
  cleanupInactiveUsers(): void {
    const now = Date.now();
    const inactiveThreshold = 5 * 60 * 1000; // 5 minutes

    for (const [userId, state] of this.presenceStates.entries()) {
      if (now - state.lastSeen > inactiveThreshold) {
        this.presenceStates.delete(userId);
      }
    }

    this.notifyPresenceChange();
  }

  // Start periodic cleanup
  startCleanup(): void {
    setInterval(() => {
      this.cleanupInactiveUsers();
    }, 60000); // Check every minute
  }
}

export const presenceManager = new PresenceManager();