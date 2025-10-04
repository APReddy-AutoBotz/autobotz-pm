/**
 * Offline Indicator Component
 * Shows network status and offline capabilities
 */

import React, { useState, useEffect } from 'react';
import { offlineSyncManager } from '../utils/offlineStorage';

interface OfflineIndicatorProps {
  className?: string;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  className = '',
}) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [pendingActions, setPendingActions] = useState(0);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncOfflineData();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    const syncOfflineData = async () => {
      setIsSyncing(true);
      try {
        await offlineSyncManager.syncOfflineData();
      } catch (error) {
        console.error('Sync failed:', error);
      } finally {
        setIsSyncing(false);
      }
    };

    // Listen for network changes
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Check for pending actions periodically
    const checkPendingActions = async () => {
      try {
        const actions = await offlineSyncManager.storage.getUnsyncedActions();
        setPendingActions(actions.length);
      } catch (error) {
        console.error('Failed to check pending actions:', error);
      }
    };

    const interval = setInterval(checkPendingActions, 5000);
    checkPendingActions(); // Initial check

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const getStatusColor = () => {
    if (isSyncing) return 'bg-yellow-500';
    if (!isOnline) return 'bg-red-500';
    if (pendingActions > 0) return 'bg-orange-500';
    return 'bg-green-500';
  };

  const getStatusText = () => {
    if (isSyncing) return 'Syncing...';
    if (!isOnline) return 'Offline';
    if (pendingActions > 0) return `${pendingActions} pending`;
    return 'Online';
  };

  const getStatusIcon = () => {
    if (isSyncing) {
      return (
        <svg className="w-4 h-4 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      );
    }
    
    if (!isOnline) {
      return (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l-12.728 12.728m0 0L12 12m-6.364 6.364L12 12m6.364-6.364L12 12" />
        </svg>
      );
    }
    
    if (pendingActions > 0) {
      return (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    }
    
    return (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
    );
  };

  const handleRetrySync = async () => {
    if (isOnline && pendingActions > 0) {
      setIsSyncing(true);
      try {
        await offlineSyncManager.syncOfflineData();
      } catch (error) {
        console.error('Manual sync failed:', error);
      } finally {
        setIsSyncing(false);
      }
    }
  };

  return (
    <div className={`relative ${className}`}>
      {/* Status indicator */}
      <button
        onClick={() => setShowDetails(!showDetails)}
        className={`flex items-center space-x-2 px-3 py-1.5 rounded-full text-white text-sm font-medium transition-all duration-200 hover:shadow-md ${getStatusColor()}`}
      >
        {getStatusIcon()}
        <span className="hidden sm:inline">{getStatusText()}</span>
        <div className="w-2 h-2 rounded-full bg-white bg-opacity-30 sm:hidden" />
      </button>

      {/* Details popup */}
      {showDetails && (
        <div className="absolute top-full right-0 mt-2 w-80 bg-white border border-gray-200 rounded-lg shadow-lg z-50 animate-fade-in">
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-900">Network Status</h3>
              <button
                onClick={() => setShowDetails(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-3">
              {/* Connection status */}
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Connection</span>
                <div className="flex items-center space-x-2">
                  <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-red-500'}`} />
                  <span className="text-sm font-medium">{isOnline ? 'Online' : 'Offline'}</span>
                </div>
              </div>

              {/* Sync status */}
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Sync Status</span>
                <div className="flex items-center space-x-2">
                  {isSyncing ? (
                    <>
                      <svg className="w-3 h-3 animate-spin text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      <span className="text-sm font-medium text-yellow-600">Syncing</span>
                    </>
                  ) : (
                    <>
                      <div className={`w-2 h-2 rounded-full ${pendingActions > 0 ? 'bg-orange-500' : 'bg-green-500'}`} />
                      <span className="text-sm font-medium">
                        {pendingActions > 0 ? `${pendingActions} pending` : 'Up to date'}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Offline capabilities */}
              <div className="border-t border-gray-100 pt-3">
                <h4 className="text-sm font-medium text-gray-900 mb-2">Available Offline:</h4>
                <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                  <div className="flex items-center">
                    <span className="text-green-500 mr-1">✓</span>
                    View projects
                  </div>
                  <div className="flex items-center">
                    <span className="text-green-500 mr-1">✓</span>
                    Edit tasks
                  </div>
                  <div className="flex items-center">
                    <span className="text-green-500 mr-1">✓</span>
                    Create comments
                  </div>
                  <div className="flex items-center">
                    <span className="text-green-500 mr-1">✓</span>
                    Edit documents
                  </div>
                </div>
              </div>

              {/* Actions */}
              {isOnline && pendingActions > 0 && (
                <div className="border-t border-gray-100 pt-3">
                  <button
                    onClick={handleRetrySync}
                    disabled={isSyncing}
                    className="w-full bg-blue-500 text-white px-3 py-2 rounded text-sm font-medium hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {isSyncing ? 'Syncing...' : 'Sync Now'}
                  </button>
                </div>
              )}

              {!isOnline && (
                <div className="border-t border-gray-100 pt-3">
                  <div className="bg-orange-50 border border-orange-200 rounded p-2">
                    <p className="text-xs text-orange-700">
                      You're working offline. Changes will sync automatically when connection is restored.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Click outside to close */}
      {showDetails && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowDetails(false)}
        />
      )}
    </div>
  );
};

export default OfflineIndicator;