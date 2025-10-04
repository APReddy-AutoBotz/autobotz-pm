/**
 * Push Notifications Service
 * Handles push notification subscriptions and messaging for PWA
 */

interface NotificationPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: any;
  actions?: NotificationAction[];
  requireInteraction?: boolean;
  silent?: boolean;
  timestamp?: number;
  url?: string;
}

interface NotificationAction {
  action: string;
  title: string;
  icon?: string;
}

interface PushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

class PushNotificationService {
  private registration: ServiceWorkerRegistration | null = null;
  private subscription: PushSubscription | null = null;
  private vapidPublicKey: string;

  constructor(vapidPublicKey: string = '') {
    this.vapidPublicKey = vapidPublicKey || import.meta.env.VITE_VAPID_PUBLIC_KEY || '';
  }

  // Initialize push notifications
  async initialize(): Promise<boolean> {
    if (!this.isSupported()) {
      console.log('Push notifications are not supported');
      return false;
    }

    try {
      this.registration = await navigator.serviceWorker.ready;
      console.log('Push notification service initialized');
      return true;
    } catch (error) {
      console.error('Failed to initialize push notifications:', error);
      return false;
    }
  }

  // Check if push notifications are supported
  isSupported(): boolean {
    return (
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window
    );
  }

  // Request notification permission
  async requestPermission(): Promise<NotificationPermission> {
    if (!this.isSupported()) {
      return 'denied';
    }

    try {
      const permission = await Notification.requestPermission();
      console.log('Notification permission:', permission);
      return permission;
    } catch (error) {
      console.error('Failed to request notification permission:', error);
      return 'denied';
    }
  }

  // Get current permission status
  getPermission(): NotificationPermission {
    if (!this.isSupported()) {
      return 'denied';
    }
    return Notification.permission;
  }

  // Subscribe to push notifications
  async subscribe(): Promise<PushSubscription | null> {
    if (!this.registration) {
      await this.initialize();
    }

    if (!this.registration) {
      console.error('Service worker not registered');
      return null;
    }

    try {
      // Check if already subscribed
      this.subscription = await this.registration.pushManager.getSubscription();
      if (this.subscription) {
        console.log('Already subscribed to push notifications');
        return this.subscription;
      }

      // Request permission if not granted
      const permission = await this.requestPermission();
      if (permission !== 'granted') {
        console.log('Push notification permission not granted');
        return null;
      }

      // Subscribe to push notifications
      this.subscription = await this.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(this.vapidPublicKey),
      });

      console.log('Subscribed to push notifications:', this.subscription);
      
      // Send subscription to server
      await this.sendSubscriptionToServer(this.subscription);
      
      return this.subscription;
    } catch (error) {
      console.error('Failed to subscribe to push notifications:', error);
      return null;
    }
  }

  // Unsubscribe from push notifications
  async unsubscribe(): Promise<boolean> {
    if (!this.subscription) {
      console.log('Not subscribed to push notifications');
      return true;
    }

    try {
      const result = await this.subscription.unsubscribe();
      if (result) {
        // Remove subscription from server
        await this.removeSubscriptionFromServer(this.subscription);
        this.subscription = null;
        console.log('Unsubscribed from push notifications');
      }
      return result;
    } catch (error) {
      console.error('Failed to unsubscribe from push notifications:', error);
      return false;
    }
  }

  // Get current subscription
  async getSubscription(): Promise<PushSubscription | null> {
    if (!this.registration) {
      await this.initialize();
    }

    if (!this.registration) {
      return null;
    }

    try {
      this.subscription = await this.registration.pushManager.getSubscription();
      return this.subscription;
    } catch (error) {
      console.error('Failed to get push subscription:', error);
      return null;
    }
  }

  // Show local notification
  async showNotification(payload: NotificationPayload): Promise<void> {
    if (!this.registration) {
      await this.initialize();
    }

    if (!this.registration) {
      console.error('Service worker not registered');
      return;
    }

    try {
      const options: NotificationOptions = {
        body: payload.body,
        icon: payload.icon || '/icons/icon-192x192.png',
        badge: payload.badge || '/icons/badge-72x72.png',
        tag: payload.tag || 'autobotz-notification',
        data: payload.data || {},
        actions: payload.actions || [],
        requireInteraction: payload.requireInteraction || false,
        silent: payload.silent || false,
        timestamp: payload.timestamp || Date.now(),
      };

      await this.registration.showNotification(payload.title, options);
      console.log('Notification shown:', payload.title);
    } catch (error) {
      console.error('Failed to show notification:', error);
    }
  }

  // Send subscription to server
  private async sendSubscriptionToServer(subscription: PushSubscription): Promise<void> {
    try {
      const subscriptionData: PushSubscriptionData = {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: this.arrayBufferToBase64(subscription.getKey('p256dh')!),
          auth: this.arrayBufferToBase64(subscription.getKey('auth')!),
        },
      };

      const response = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify(subscriptionData),
      });

      if (!response.ok) {
        throw new Error(`Failed to send subscription to server: ${response.statusText}`);
      }

      console.log('Subscription sent to server successfully');
    } catch (error) {
      console.error('Failed to send subscription to server:', error);
    }
  }

  // Remove subscription from server
  private async removeSubscriptionFromServer(subscription: PushSubscription): Promise<void> {
    try {
      const response = await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });

      if (!response.ok) {
        throw new Error(`Failed to remove subscription from server: ${response.statusText}`);
      }

      console.log('Subscription removed from server successfully');
    } catch (error) {
      console.error('Failed to remove subscription from server:', error);
    }
  }

  // Utility: Convert VAPID key to Uint8Array
  private urlBase64ToUint8Array(base64String: string): Uint8Array {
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
  }

  // Utility: Convert ArrayBuffer to Base64
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  }
}

// Predefined notification templates
export const NotificationTemplates = {
  taskAssigned: (taskTitle: string, assignerName: string): NotificationPayload => ({
    title: 'New Task Assigned',
    body: `${assignerName} assigned you "${taskTitle}"`,
    tag: 'task-assigned',
    data: { type: 'task_assigned' },
    actions: [
      { action: 'view_task', title: 'View Task' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
    requireInteraction: true,
  }),

  taskDue: (taskTitle: string, dueDate: string): NotificationPayload => ({
    title: 'Task Due Soon',
    body: `"${taskTitle}" is due ${dueDate}`,
    tag: 'task-due',
    data: { type: 'task_due' },
    actions: [
      { action: 'view_task', title: 'View Task' },
      { action: 'snooze', title: 'Remind Later' },
    ],
    requireInteraction: true,
  }),

  commentAdded: (taskTitle: string, commenterName: string): NotificationPayload => ({
    title: 'New Comment',
    body: `${commenterName} commented on "${taskTitle}"`,
    tag: 'comment-added',
    data: { type: 'comment_added' },
    actions: [
      { action: 'view_task', title: 'View Task' },
      { action: 'reply', title: 'Reply' },
    ],
  }),

  documentShared: (documentTitle: string, sharerName: string): NotificationPayload => ({
    title: 'Document Shared',
    body: `${sharerName} shared "${documentTitle}" with you`,
    tag: 'document-shared',
    data: { type: 'document_shared' },
    actions: [
      { action: 'view_document', title: 'View Document' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  }),

  projectUpdate: (projectName: string, updateType: string): NotificationPayload => ({
    title: 'Project Update',
    body: `${updateType} in project "${projectName}"`,
    tag: 'project-update',
    data: { type: 'project_update' },
    actions: [
      { action: 'view_project', title: 'View Project' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  }),

  systemMaintenance: (message: string): NotificationPayload => ({
    title: 'System Maintenance',
    body: message,
    tag: 'system-maintenance',
    data: { type: 'system_maintenance' },
    requireInteraction: true,
    actions: [
      { action: 'acknowledge', title: 'OK' },
    ],
  }),

  offlineSync: (itemCount: number): NotificationPayload => ({
    title: 'Data Synced',
    body: `${itemCount} items synced successfully`,
    tag: 'offline-sync',
    data: { type: 'offline_sync' },
    silent: true,
  }),
};

// Create singleton instance
export const pushNotificationService = new PushNotificationService();

// Notification helper functions
export const showTaskAssignedNotification = async (taskTitle: string, assignerName: string) => {
  const notification = NotificationTemplates.taskAssigned(taskTitle, assignerName);
  await pushNotificationService.showNotification(notification);
};

export const showTaskDueNotification = async (taskTitle: string, dueDate: string) => {
  const notification = NotificationTemplates.taskDue(taskTitle, dueDate);
  await pushNotificationService.showNotification(notification);
};

export const showCommentNotification = async (taskTitle: string, commenterName: string) => {
  const notification = NotificationTemplates.commentAdded(taskTitle, commenterName);
  await pushNotificationService.showNotification(notification);
};

export const showDocumentSharedNotification = async (documentTitle: string, sharerName: string) => {
  const notification = NotificationTemplates.documentShared(documentTitle, sharerName);
  await pushNotificationService.showNotification(notification);
};

export const showProjectUpdateNotification = async (projectName: string, updateType: string) => {
  const notification = NotificationTemplates.projectUpdate(projectName, updateType);
  await pushNotificationService.showNotification(notification);
};

export const showOfflineSyncNotification = async (itemCount: number) => {
  const notification = NotificationTemplates.offlineSync(itemCount);
  await pushNotificationService.showNotification(notification);
};

// Initialize push notifications on app start
export const initializePushNotifications = async (): Promise<boolean> => {
  try {
    const initialized = await pushNotificationService.initialize();
    if (initialized) {
      // Auto-subscribe if permission is already granted
      const permission = pushNotificationService.getPermission();
      if (permission === 'granted') {
        await pushNotificationService.subscribe();
      }
    }
    return initialized;
  } catch (error) {
    console.error('Failed to initialize push notifications:', error);
    return false;
  }
};

export default {
  PushNotificationService,
  pushNotificationService,
  NotificationTemplates,
  initializePushNotifications,
  showTaskAssignedNotification,
  showTaskDueNotification,
  showCommentNotification,
  showDocumentSharedNotification,
  showProjectUpdateNotification,
  showOfflineSyncNotification,
};