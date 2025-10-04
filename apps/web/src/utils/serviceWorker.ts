/**
 * Service Worker Registration and Management
 * Handles PWA functionality, offline support, and push notifications
 */

interface ServiceWorkerConfig {
  onSuccess?: (registration: ServiceWorkerRegistration) => void;
  onUpdate?: (registration: ServiceWorkerRegistration) => void;
  onOffline?: () => void;
  onOnline?: () => void;
}

// Check if service workers are supported
export const isServiceWorkerSupported = (): boolean => {
  return 'serviceWorker' in navigator;
};

// Register service worker
export const registerServiceWorker = async (config: ServiceWorkerConfig = {}): Promise<ServiceWorkerRegistration | null> => {
  if (!isServiceWorkerSupported()) {
    console.log('Service workers are not supported in this browser');
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
    });

    console.log('Service Worker registered successfully:', registration);

    // Handle updates
    registration.addEventListener('updatefound', () => {
      const newWorker = registration.installing;
      if (!newWorker) return;

      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'installed') {
          if (navigator.serviceWorker.controller) {
            // New content is available
            console.log('New content is available; please refresh.');
            config.onUpdate?.(registration);
          } else {
            // Content is cached for offline use
            console.log('Content is cached for offline use.');
            config.onSuccess?.(registration);
          }
        }
      });
    });

    // Listen for messages from service worker
    navigator.serviceWorker.addEventListener('message', (event) => {
      console.log('Message from service worker:', event.data);
      
      if (event.data.type === 'SYNC_SUCCESS') {
        // Handle successful background sync
        console.log('Background sync successful:', event.data.action);
      }
      
      if (event.data.type === 'NOTIFICATION_CLICK') {
        // Handle notification click
        handleNotificationClick(event.data);
      }
    });

    return registration;
  } catch (error) {
    console.error('Service Worker registration failed:', error);
    return null;
  }
};

// Unregister service worker
export const unregisterServiceWorker = async (): Promise<boolean> => {
  if (!isServiceWorkerSupported()) {
    return false;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const result = await registration.unregister();
    console.log('Service Worker unregistered:', result);
    return result;
  } catch (error) {
    console.error('Service Worker unregistration failed:', error);
    return false;
  }
};

// Check for service worker updates
export const checkForUpdates = async (): Promise<void> => {
  if (!isServiceWorkerSupported()) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    await registration.update();
    console.log('Checked for service worker updates');
  } catch (error) {
    console.error('Failed to check for updates:', error);
  }
};

// Skip waiting and activate new service worker
export const skipWaiting = async (): Promise<void> => {
  if (!isServiceWorkerSupported()) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    if (registration.waiting) {
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
  } catch (error) {
    console.error('Failed to skip waiting:', error);
  }
};

// Store offline action for background sync
export const storeOfflineAction = async (action: {
  url: string;
  method: string;
  headers?: Record<string, string>;
  body?: string;
}): Promise<void> => {
  if (!isServiceWorkerSupported()) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    if (registration.active) {
      registration.active.postMessage({
        type: 'STORE_OFFLINE_ACTION',
        action: action
      });
    }
  } catch (error) {
    console.error('Failed to store offline action:', error);
  }
};

// Request background sync
export const requestBackgroundSync = async (tag: string = 'sync-offline-actions'): Promise<void> => {
  if (!isServiceWorkerSupported() || !('sync' in window.ServiceWorkerRegistration.prototype)) {
    console.log('Background sync is not supported');
    return;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    await registration.sync.register(tag);
    console.log('Background sync registered:', tag);
  } catch (error) {
    console.error('Background sync registration failed:', error);
  }
};

// Push notification subscription
export const subscribeToPushNotifications = async (): Promise<PushSubscription | null> => {
  if (!isServiceWorkerSupported() || !('PushManager' in window)) {
    console.log('Push notifications are not supported');
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    
    // Check if already subscribed
    const existingSubscription = await registration.pushManager.getSubscription();
    if (existingSubscription) {
      return existingSubscription;
    }

    // Request permission
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.log('Push notification permission denied');
      return null;
    }

    // Subscribe to push notifications
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(
        import.meta.env.VITE_VAPID_PUBLIC_KEY || ''
      )
    });

    console.log('Push notification subscription created:', subscription);
    return subscription;
  } catch (error) {
    console.error('Push notification subscription failed:', error);
    return null;
  }
};

// Unsubscribe from push notifications
export const unsubscribeFromPushNotifications = async (): Promise<boolean> => {
  if (!isServiceWorkerSupported() || !('PushManager' in window)) {
    return false;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    
    if (subscription) {
      const result = await subscription.unsubscribe();
      console.log('Push notification unsubscribed:', result);
      return result;
    }
    
    return true;
  } catch (error) {
    console.error('Push notification unsubscription failed:', error);
    return false;
  }
};

// Network status monitoring
export const setupNetworkMonitoring = (config: ServiceWorkerConfig): void => {
  const handleOnline = () => {
    console.log('Network: Online');
    config.onOnline?.();
  };

  const handleOffline = () => {
    console.log('Network: Offline');
    config.onOffline?.();
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  // Return cleanup function
  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  };
};

// Handle notification clicks
const handleNotificationClick = (data: any): void => {
  console.log('Handling notification click:', data);
  
  // Navigate to specific page based on notification data
  if (data.data?.url) {
    window.location.href = data.data.url;
  }
  
  // Handle specific actions
  if (data.action === 'view_task' && data.data?.taskId) {
    window.location.href = `/tasks/${data.data.taskId}`;
  }
  
  if (data.action === 'view_document' && data.data?.documentId) {
    window.location.href = `/documents/studio/${data.data.documentId}`;
  }
};

// Utility function to convert VAPID key
const urlBase64ToUint8Array = (base64String: string): Uint8Array => {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

// PWA installation prompt
export const setupPWAInstallPrompt = (): (() => void) => {
  let deferredPrompt: any = null;

  const handleBeforeInstallPrompt = (e: Event) => {
    // Prevent the mini-infobar from appearing on mobile
    e.preventDefault();
    // Stash the event so it can be triggered later
    deferredPrompt = e;
    
    // Show custom install button
    const installButton = document.getElementById('pwa-install-button');
    if (installButton) {
      installButton.style.display = 'block';
    }
  };

  const handleAppInstalled = () => {
    console.log('PWA was installed');
    deferredPrompt = null;
    
    // Hide install button
    const installButton = document.getElementById('pwa-install-button');
    if (installButton) {
      installButton.style.display = 'none';
    }
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);

  // Return function to trigger install prompt
  return async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log(`User response to the install prompt: ${outcome}`);
      deferredPrompt = null;
    }
  };
};

// Check if app is running as PWA
export const isPWA = (): boolean => {
  return window.matchMedia('(display-mode: standalone)').matches ||
         (window.navigator as any).standalone === true;
};

// Get PWA display mode
export const getPWADisplayMode = (): string => {
  if (window.matchMedia('(display-mode: standalone)').matches) {
    return 'standalone';
  }
  if (window.matchMedia('(display-mode: fullscreen)').matches) {
    return 'fullscreen';
  }
  if (window.matchMedia('(display-mode: minimal-ui)').matches) {
    return 'minimal-ui';
  }
  return 'browser';
};

export default {
  register: registerServiceWorker,
  unregister: unregisterServiceWorker,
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
  isSupported: isServiceWorkerSupported,
};