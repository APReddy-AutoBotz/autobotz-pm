/**
 * Push Notifications Tests
 * Tests for PWA push notification functionality
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PushNotificationService, NotificationTemplates, pushNotificationService } from '../pushNotifications';

// Mock service worker and push manager
const mockPushManager = {
  getSubscription: vi.fn(),
  subscribe: vi.fn(),
};

const mockRegistration = {
  pushManager: mockPushManager,
  showNotification: vi.fn(),
};

const mockSubscription = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/test-endpoint',
  getKey: vi.fn(),
  unsubscribe: vi.fn(),
};

// Mock global objects
Object.defineProperty(global, 'navigator', {
  value: {
    serviceWorker: {
      ready: Promise.resolve(mockRegistration),
    },
  },
  writable: true,
});

Object.defineProperty(global, 'window', {
  value: {
    Notification: {
      requestPermission: vi.fn(),
      permission: 'default',
    },
    PushManager: true,
    atob: vi.fn((str) => str),
    btoa: vi.fn((str) => str),
  },
  writable: true,
});

Object.defineProperty(global, 'localStorage', {
  value: {
    getItem: vi.fn(() => 'mock-token'),
  },
  writable: true,
});

// Mock fetch
global.fetch = vi.fn();

describe('PushNotificationService', () => {
  let service: PushNotificationService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PushNotificationService('test-vapid-key');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('isSupported', () => {
    it('should return true when all APIs are supported', () => {
      expect(service.isSupported()).toBe(true);
    });

    it('should return false when service worker is not supported', () => {
      const originalNavigator = global.navigator;
      // @ts-ignore
      global.navigator = {};
      
      expect(service.isSupported()).toBe(false);
      
      global.navigator = originalNavigator;
    });

    it('should return false when PushManager is not supported', () => {
      const originalWindow = global.window;
      // @ts-ignore
      global.window = { ...originalWindow, PushManager: undefined };
      
      expect(service.isSupported()).toBe(false);
      
      global.window = originalWindow;
    });
  });

  describe('initialize', () => {
    it('should initialize successfully when supported', async () => {
      const result = await service.initialize();
      expect(result).toBe(true);
    });

    it('should return false when not supported', async () => {
      const originalNavigator = global.navigator;
      // @ts-ignore
      global.navigator = {};
      
      const result = await service.initialize();
      expect(result).toBe(false);
      
      global.navigator = originalNavigator;
    });
  });

  describe('requestPermission', () => {
    it('should request and return permission', async () => {
      global.window.Notification.requestPermission.mockResolvedValue('granted');
      
      const permission = await service.requestPermission();
      expect(permission).toBe('granted');
      expect(global.window.Notification.requestPermission).toHaveBeenCalled();
    });

    it('should return denied when not supported', async () => {
      const originalNavigator = global.navigator;
      // @ts-ignore
      global.navigator = {};
      
      const permission = await service.requestPermission();
      expect(permission).toBe('denied');
      
      global.navigator = originalNavigator;
    });

    it('should handle permission request error', async () => {
      global.window.Notification.requestPermission.mockRejectedValue(new Error('Permission error'));
      
      const permission = await service.requestPermission();
      expect(permission).toBe('denied');
    });
  });

  describe('subscribe', () => {
    beforeEach(async () => {
      await service.initialize();
    });

    it('should return existing subscription if already subscribed', async () => {
      mockPushManager.getSubscription.mockResolvedValue(mockSubscription);
      
      const subscription = await service.subscribe();
      expect(subscription).toBe(mockSubscription);
      expect(mockPushManager.getSubscription).toHaveBeenCalled();
    });

    it('should create new subscription when not subscribed', async () => {
      mockPushManager.getSubscription.mockResolvedValue(null);
      mockPushManager.subscribe.mockResolvedValue(mockSubscription);
      global.window.Notification.requestPermission.mockResolvedValue('granted');
      mockSubscription.getKey.mockReturnValue(new ArrayBuffer(8));
      
      // Mock fetch for sending subscription to server
      (global.fetch as any).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({}),
      });

      const subscription = await service.subscribe();
      expect(subscription).toBe(mockSubscription);
      expect(mockPushManager.subscribe).toHaveBeenCalled();
      expect(global.fetch).toHaveBeenCalledWith('/api/push/subscribe', expect.any(Object));
    });

    it('should return null when permission denied', async () => {
      mockPushManager.getSubscription.mockResolvedValue(null);
      global.window.Notification.requestPermission.mockResolvedValue('denied');
      
      const subscription = await service.subscribe();
      expect(subscription).toBeNull();
    });

    it('should handle subscription error', async () => {
      mockPushManager.getSubscription.mockResolvedValue(null);
      global.window.Notification.requestPermission.mockResolvedValue('granted');
      mockPushManager.subscribe.mockRejectedValue(new Error('Subscribe failed'));
      
      const subscription = await service.subscribe();
      expect(subscription).toBeNull();
    });
  });

  describe('unsubscribe', () => {
    it('should unsubscribe successfully', async () => {
      // Set up existing subscription
      service['subscription'] = mockSubscription;
      mockSubscription.unsubscribe.mockResolvedValue(true);
      
      // Mock fetch for removing subscription from server
      (global.fetch as any).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({}),
      });

      const result = await service.unsubscribe();
      expect(result).toBe(true);
      expect(mockSubscription.unsubscribe).toHaveBeenCalled();
      expect(global.fetch).toHaveBeenCalledWith('/api/push/unsubscribe', expect.any(Object));
    });

    it('should return true when not subscribed', async () => {
      service['subscription'] = null;
      
      const result = await service.unsubscribe();
      expect(result).toBe(true);
    });

    it('should handle unsubscribe error', async () => {
      service['subscription'] = mockSubscription;
      mockSubscription.unsubscribe.mockRejectedValue(new Error('Unsubscribe failed'));
      
      const result = await service.unsubscribe();
      expect(result).toBe(false);
    });
  });

  describe('showNotification', () => {
    beforeEach(async () => {
      await service.initialize();
    });

    it('should show notification successfully', async () => {
      const payload = {
        title: 'Test Notification',
        body: 'This is a test notification',
        tag: 'test',
      };

      await service.showNotification(payload);

      expect(mockRegistration.showNotification).toHaveBeenCalledWith(
        'Test Notification',
        expect.objectContaining({
          body: 'This is a test notification',
          tag: 'test',
        })
      );
    });

    it('should handle notification error', async () => {
      mockRegistration.showNotification.mockRejectedValue(new Error('Show notification failed'));
      
      const payload = {
        title: 'Test Notification',
        body: 'This is a test notification',
      };

      // Should not throw
      await expect(service.showNotification(payload)).resolves.toBeUndefined();
    });
  });
});

describe('NotificationTemplates', () => {
  describe('taskAssigned', () => {
    it('should create task assigned notification', () => {
      const notification = NotificationTemplates.taskAssigned('Test Task', 'John Doe');
      
      expect(notification).toEqual({
        title: 'New Task Assigned',
        body: 'John Doe assigned you "Test Task"',
        tag: 'task-assigned',
        data: { type: 'task_assigned' },
        actions: [
          { action: 'view_task', title: 'View Task' },
          { action: 'dismiss', title: 'Dismiss' },
        ],
        requireInteraction: true,
      });
    });
  });

  describe('taskDue', () => {
    it('should create task due notification', () => {
      const notification = NotificationTemplates.taskDue('Test Task', 'tomorrow');
      
      expect(notification).toEqual({
        title: 'Task Due Soon',
        body: '"Test Task" is due tomorrow',
        tag: 'task-due',
        data: { type: 'task_due' },
        actions: [
          { action: 'view_task', title: 'View Task' },
          { action: 'snooze', title: 'Remind Later' },
        ],
        requireInteraction: true,
      });
    });
  });

  describe('commentAdded', () => {
    it('should create comment added notification', () => {
      const notification = NotificationTemplates.commentAdded('Test Task', 'Jane Smith');
      
      expect(notification).toEqual({
        title: 'New Comment',
        body: 'Jane Smith commented on "Test Task"',
        tag: 'comment-added',
        data: { type: 'comment_added' },
        actions: [
          { action: 'view_task', title: 'View Task' },
          { action: 'reply', title: 'Reply' },
        ],
      });
    });
  });

  describe('documentShared', () => {
    it('should create document shared notification', () => {
      const notification = NotificationTemplates.documentShared('Test Document', 'Bob Wilson');
      
      expect(notification).toEqual({
        title: 'Document Shared',
        body: 'Bob Wilson shared "Test Document" with you',
        tag: 'document-shared',
        data: { type: 'document_shared' },
        actions: [
          { action: 'view_document', title: 'View Document' },
          { action: 'dismiss', title: 'Dismiss' },
        ],
      });
    });
  });

  describe('offlineSync', () => {
    it('should create offline sync notification', () => {
      const notification = NotificationTemplates.offlineSync(5);
      
      expect(notification).toEqual({
        title: 'Data Synced',
        body: '5 items synced successfully',
        tag: 'offline-sync',
        data: { type: 'offline_sync' },
        silent: true,
      });
    });
  });
});

describe('pushNotificationService singleton', () => {
  it('should be an instance of PushNotificationService', () => {
    expect(pushNotificationService).toBeInstanceOf(PushNotificationService);
  });
});