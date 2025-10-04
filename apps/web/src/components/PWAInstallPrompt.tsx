/**
 * PWA Install Prompt Component
 * Provides a user-friendly interface for installing the PWA
 */

import React, { useState, useEffect } from 'react';
import { isPWA, setupPWAInstallPrompt } from '../utils/serviceWorker';

interface PWAInstallPromptProps {
  onInstall?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export const PWAInstallPrompt: React.FC<PWAInstallPromptProps> = ({
  onInstall,
  onDismiss,
  className = '',
}) => {
  const [showPrompt, setShowPrompt] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<(() => void) | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    // Don't show prompt if already running as PWA
    if (isPWA()) {
      return;
    }

    // Setup install prompt
    const triggerInstall = setupPWAInstallPrompt();
    setInstallPrompt(() => triggerInstall);

    // Show prompt after a delay
    const timer = setTimeout(() => {
      setShowPrompt(true);
    }, 5000);

    return () => clearTimeout(timer);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;

    setIsInstalling(true);
    try {
      await installPrompt();
      setShowPrompt(false);
      onInstall?.();
    } catch (error) {
      console.error('Failed to install PWA:', error);
    } finally {
      setIsInstalling(false);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    onDismiss?.();
  };

  if (!showPrompt || isPWA()) {
    return null;
  }

  return (
    <div className={`fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 bg-white border border-gray-200 rounded-lg shadow-lg z-50 ${className}`}>
      <div className="p-4">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <div className="w-12 h-12 bg-gradient-to-br from-autobotz-navy to-autobotz-blue rounded-lg flex items-center justify-center">
              <span className="text-2xl">📱</span>
            </div>
          </div>
          
          <div className="ml-4 flex-1">
            <h3 className="text-lg font-semibold text-gray-900 mb-1">
              Install AutoBotZ PM
            </h3>
            <p className="text-sm text-gray-600 mb-3">
              Get the full app experience with offline access, push notifications, and faster loading.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                onClick={handleInstall}
                disabled={isInstalling}
                className="flex-1 bg-autobotz-orange text-white px-4 py-2 rounded-md font-medium hover:bg-orange-600 focus:outline-none focus:ring-2 focus:ring-autobotz-orange focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isInstalling ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Installing...
                  </span>
                ) : (
                  'Install App'
                )}
              </button>
              
              <button
                onClick={handleDismiss}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium transition-colors"
              >
                Not now
              </button>
            </div>
          </div>
          
          <button
            onClick={handleDismiss}
            className="flex-shrink-0 ml-2 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
      
      {/* Features list */}
      <div className="border-t border-gray-100 px-4 py-3">
        <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
          <div className="flex items-center">
            <span className="text-green-500 mr-1">✓</span>
            Offline access
          </div>
          <div className="flex items-center">
            <span className="text-green-500 mr-1">✓</span>
            Push notifications
          </div>
          <div className="flex items-center">
            <span className="text-green-500 mr-1">✓</span>
            Faster loading
          </div>
          <div className="flex items-center">
            <span className="text-green-500 mr-1">✓</span>
            Home screen icon
          </div>
        </div>
      </div>
    </div>
  );
};

export default PWAInstallPrompt;