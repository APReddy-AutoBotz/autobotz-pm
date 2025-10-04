/**
 * Service Worker Tests
 * Tests for PWA functionality and offline capabilities
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  isServiceWorkerSupported,
  registerServiceWorker,
  unregisterServiceWorker,
  checkForUpdates,
  skipWaiting,
  storeOfflineAction,
  requestBackgroundSync,
  subscribeToPushNotifications,
  unsubscribeFromPushNotifications,
  setupNetworkMonitoring,
  setupPWAInstallPrompt,
  isPWA,
  getPWADisplayMode,
} from '../serviceWorker';

// Mock service worker APIs
const mockServiceWorker = {
  register: vi.fn(),
  ready: Promise.resolve({
    update: vi.fn(),
    unregister: vi.fn(),
    waiting: {
      postMessage: vi.fn(),
    },
    active: {
      postMessage: vi.fn(),
    },
    sync: {
      register: vi.fn(),
    },
    pushManager: {
      getSubscription: vi.fn(),
      subscribe: vi.fn(),
    },
  }),
  addEventListener: vi.fn(),
  controller: null,
};

const mockRegistration = {
  installing: null,
  waiting: null,
  active: null,
  addEventListener: vi.fn(),
  update: vi.fn(),
  unregister: vi.fn(),
  sync: {
    register: vi.fn(),
  },
  pushManager: {
    getSubscription: vi.fn(),
    subscribe: vi.fn(),
  },
};

// Mock global objects
Object.defineProperty(global, 'navigator', {
  value: {
    serviceWorker: mockServiceWorker,
    onLine: true,
  },
  writable: true,
});

Object.defineProperty(global, 'window', {
  value: {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    matchMedia: vi.fn(() => ({
      matches: false,
    })),
    Notification: {
      requestPermission: vi.fn(() => Promise.resolve('granted')),
    },
    ServiceWorkerRegistration: {
      prototype: {
        sync: true,
      },
    },
    PushManager: true,
  },
  writable: true,
});

describe('Service Worker Utils', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('isServiceWorkerSupported', () => {
    it('should return true when service workers are supported', () => {
      expect(isServiceWorkerSupported()).toBe(true);
    });

    it('should return false when service workers are not supported', () => {
      const originalNavigator = global.navigator;
      // @ts-ignore
      global.navigator = {};
      
      expect(isServiceWorkerSupported()).toBe(false);
      
      global.navigator = originalNavigator;
    });
  });

  describe('registerServiceWorker', () => {
    it('should register service worker successfully', async () => {
      mockServiceWorker.register.mockResolvedValue(mockRegistration);

      const config = {
        onSuccess: vi.fn(),
        onUpdate: vi.fn(),
      };

      const registration = await registerServiceWorker(config);

      expect(mockServiceWorker.register).toHaveBeenCalledWith('/sw.js', {
        scope: '/',
      });
      expect(registration).toBe(mockRegistration);
    });

    it('should handle registration failure', async () => {
      const error = new Error('Registration failed');
      mockServiceWorker.register.mockRejectedValue(error);

      const registration = await registerServiceWorker();

      expect(registration).toBeNull();
    });

    it('should return null when service workers are not supported', async () => {
      const originalNavigator = global.navigator;
      // @ts-ignore
      global.navigator = {};

      const registration = await registerServiceWorker();

      expect(registration).toBeNull();
      
      global.navigator = originalNavigator;
    });
  });

  describe('unregisterServiceWorker', () => {
    it('should unregister service worker successfully', async () => {
      const mockReady = {
        unregister: vi.fn().mockResolvedValue(true),
      };
      mockServiceWorker.ready = Promise.resolve(mockReady);

      const result = await unregisterServiceWorker();

      expect(result).toBe(true);
      expect(mockReady.unregister).toHaveBeenCalled();
    });

    it('should handle unregistration failure', async () => {
      const mockReady = {
        unregister: vi.fn().mockRejectedValue(new Error('Unregister failed')),
      };
      mockServiceWorker.ready = Promise.resolve(mockReady);

      const result = await unregisterServiceWorker();

      expect(result).toBe(false);
    });
  });

  describe('checkForUpdates', () => {
    it('should check for updates successfully', async () => {
      const mockReady = {
        update: vi.fn().mockResolvedValue(undefined),
      };
      mockServiceWorker.ready = Promise.resolve(mockReady);

      await checkForUpdates();

      expect(mockReady.update).toHaveBeenCalled();
    });

    it('should handle update check failure', async () => {
      const mockReady = {
        update: vi.fn().mockRejectedValue(new Error('Update failed')),
      };
      mockServiceWorker.ready = Promise.resolve(mockReady);

      // Should not throw
      await expect(checkForUpdates()).resolves.toBeUndefined();
    });
  });

  describe('skipWaiting', () => {
    it('should skip waiting when waiting worker exists', async () => {
      const mockWaiting = {
        postMessage: vi.fn(),
      };
      const mockReady = {
        waiting: mockWaiting,
      };
      mockServiceWorker.ready = Promise.resolve(mockReady);

      await skipWaiting();

      expect(mockWaiting.postMessage).toHaveBeenCalledWith({
        type: 'SKIP_WAITING',
      });
    });

    it('should handle no waiting worker', async () => {
      const mockReady = {
        waiting: null,
      };
      mockServiceWorker.ready = Promise.resolve(mockReady);

      // Should not throw
      await expect(skipWaiting()).resolves.toBeUndefined();
    });
  });

  describe('storeOfflineAction', () => {
    it('should store offline action successfully', async () => {
      const mockActive = {
        postMessage: vi.fn(),
      };
      const mockReady = {
        active: mockActive,
      };
      mockServiceWorker.ready = Promise.resolve(mockReady);

      const action = {
        url: '/api/tasks',
        method: 'POST',
        body: JSON.stringify({ title: 'Test task' }),
      };

      await storeOfflineAction(action);

      expect(mockActive.postMessage).toHaveBeenCalledWith({
        type: 'STORE_OFFLINE_ACTION',
        action: action,
      });
    });
  });

  describe('requestBackgroundSync', () => {
    it('should register background sync successfully', async () => {
      const mockSync = {
        register: vi.fn().mockResolvedValue(undefined),
      };
      const mockReady = {
        sync: mockSync,
      };
      mockServiceWorker.ready = Promise.resolve(mockReady);

      await requestBackgroundSync('test-sync');

      expect(mockSync.register).toHaveBeenCalledWith('test-sync');
    });

    it('should handle background sync not supported', async () => {
      // Mock background sync not supported
      Object.defineProperty(global.window, 'ServiceWorkerRegistration', {
        value: {
          prototype: {},
        },
        writable: true,
      });

      // Should not throw
      await expect(requestBackgroundSync()).resolves.toBeUndefined();
    });
  });

  describe('subscribeToPushNotifications', () => {
    it('should subscribe to push notifications successfully', async () => {
      const mockSubscription = { endpoint: 'test-endpoint' };
      const mockPushManager = {
        getSubscription: vi.fn().mockResolvedValue(null),
        subscribe: vi.fn().mockResolvedValue(mockSubscription),
      };
      const mockReady = {
        pushManager: mockPushManager,
      };
      mockServiceWorker.ready = Promise.resolve(mockReady);

      // Mock Notification.requestPermission
      global.window.Notification.requestPermission = vi.fn().mockResolvedValue('granted');

      const subscription = await subscribeToPushNotifications();

      expect(subscription).toBe(mockSubscription);
      expect(mockPushManager.subscribe).toHaveBeenCalled();
    });

    it('should return existing subscription if already subscribed', async () => {
      const existingSubscription = { endpoint: 'existing-endpoint' };
      const mockPushManager = {
        getSubscription: vi.fn().mockResolvedValue(existingSubscription),
      };
      const mockReady = {
        pushManager: mockPushManager,
      };
      mockServiceWorker.ready = Promise.resolve(mockReady);

      const subscription = await subscribeToPushNotifications();

      expect(subscription).toBe(existingSubscription);
    });

    it('should return null when permission denied', async () => {
      const mockPushManager = {
        getSubscription: vi.fn().mockResolvedValue(null),
      };
      const mockReady = {
        pushManager: mockPushManager,
      };
      mockServiceWorker.ready = Promise.resolve(mockReady);

      global.window.Notification.requestPermission = vi.fn().mockResolvedValue('denied');

      const subscription = await subscribeToPushNotifications();

      expect(subscription).toBeNull();
    });
  });

  describe('setupNetworkMonitoring', () => {
    it('should setup network event listeners', () => {
      const config = {
        onOnline: vi.fn(),
        onOffline: vi.fn(),
      };

      setupNetworkMonitoring(config);

      expect(global.window.addEventListener).toHaveBeenCalledWith('online', expect.any(Function));
      expect(global.window.addEventListener).toHaveBeenCalledWith('offline', expect.any(Function));
    });
  });

  describe('isPWA', () => {
    it('should return true when running as standalone PWA', () => {
      global.window.matchMedia = vi.fn(() => ({
        matches: true,
      }));

      expect(isPWA()).toBe(true);
    });

    it('should return false when not running as PWA', () => {
      global.window.matchMedia = vi.fn(() => ({
        matches: false,
      }));

      expect(isPWA()).toBe(false);
    });
  });

  describe('getPWADisplayMode', () => {
    it('should return correct display mode', () => {
      global.window.matchMedia = vi.fn((query) => ({
        matches: query.includes('standalone'),
      }));

      expect(getPWADisplayMode()).toBe('standalone');
    });

    it('should return browser as default', () => {
      global.window.matchMedia = vi.fn(() => ({
        matches: false,
      }));

      expect(getPWADisplayMode()).toBe('browser');
    });
  });
});