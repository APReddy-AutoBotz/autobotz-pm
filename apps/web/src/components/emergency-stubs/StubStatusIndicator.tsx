/**
 * Stub Status Indicator
 * Development utility to show which emergency stubs are active
 */

import React, { useState } from 'react';
import { useEmergencyStubStatus } from '../../utils/emergencyStubManager';
import { generateStubSummary, getCriticalStubs } from '../../config/emergencyStubConfig';

interface StubStatusIndicatorProps {
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  showInProduction?: boolean;
}

export const StubStatusIndicator: React.FC<StubStatusIndicatorProps> = ({
  position = 'bottom-right',
  showInProduction = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { failedComponents, failureCount, hasFailures, generateReport } = useEmergencyStubStatus();

  // Don't show in production unless explicitly enabled
  if (process.env.NODE_ENV === 'production' && !showInProduction) {
    return null;
  }

  // Don't show if no failures
  if (!hasFailures) {
    return null;
  }

  const positionStyles = {
    'top-left': { top: '20px', left: '20px' },
    'top-right': { top: '20px', right: '20px' },
    'bottom-left': { bottom: '20px', left: '20px' },
    'bottom-right': { bottom: '20px', right: '20px' },
  };

  const criticalStubs = getCriticalStubs();
  const hasCriticalFailures = failedComponents.some(name => 
    criticalStubs.some(stub => stub.componentName === name)
  );

  return (
    <div
      style={{
        position: 'fixed',
        ...positionStyles[position],
        zIndex: 9999,
        fontFamily: 'monospace',
        fontSize: '12px',
      }}
    >
      {/* Indicator Button */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          backgroundColor: hasCriticalFailures ? '#dc2626' : '#f59e0b',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          padding: '8px 12px',
          cursor: 'pointer',
          boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}
      >
        <span
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            backgroundColor: 'currentColor',
            animation: 'pulse 2s infinite',
          }}
        />
        {failedComponents.length} Stub{failedComponents.length !== 1 ? 's' : ''} Active
      </button>

      {/* Expanded Panel */}
      {isExpanded && (
        <div
          style={{
            position: 'absolute',
            bottom: '100%',
            right: 0,
            marginBottom: '8px',
            backgroundColor: 'white',
            border: '1px solid #e5e7eb',
            borderRadius: '8px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            padding: '16px',
            minWidth: '300px',
            maxWidth: '400px',
            maxHeight: '400px',
            overflow: 'auto',
          }}
        >
          <div style={{ marginBottom: '12px' }}>
            <h3 style={{ margin: '0 0 8px 0', color: '#1f2937', fontSize: '14px', fontWeight: 'bold' }}>
              Emergency Stubs Active
            </h3>
            <p style={{ margin: '0', color: '#6b7280', fontSize: '11px' }}>
              {failureCount} total failure{failureCount !== 1 ? 's' : ''} logged
            </p>
          </div>

          {/* Failed Components List */}
          <div style={{ marginBottom: '12px' }}>
            <h4 style={{ margin: '0 0 6px 0', color: '#374151', fontSize: '12px', fontWeight: 'bold' }}>
              Failed Components:
            </h4>
            <ul style={{ margin: '0', padding: '0 0 0 16px', color: '#6b7280', fontSize: '11px' }}>
              {failedComponents.map(componentName => {
                const isCritical = criticalStubs.some(stub => stub.componentName === componentName);
                return (
                  <li 
                    key={componentName}
                    style={{ 
                      color: isCritical ? '#dc2626' : '#6b7280',
                      fontWeight: isCritical ? 'bold' : 'normal',
                    }}
                  >
                    {componentName} {isCritical && '(CRITICAL)'}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              onClick={() => {
                console.log(generateReport());
                alert('Failure report logged to console');
              }}
              style={{
                backgroundColor: '#3b82f6',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                padding: '4px 8px',
                fontSize: '10px',
                cursor: 'pointer',
              }}
            >
              Log Report
            </button>
            
            <button
              onClick={() => {
                console.log(generateStubSummary());
                alert('Stub configuration logged to console');
              }}
              style={{
                backgroundColor: '#10b981',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                padding: '4px 8px',
                fontSize: '10px',
                cursor: 'pointer',
              }}
            >
              Log Config
            </button>

            <button
              onClick={() => setIsExpanded(false)}
              style={{
                backgroundColor: '#6b7280',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                padding: '4px 8px',
                fontSize: '10px',
                cursor: 'pointer',
              }}
            >
              Close
            </button>
          </div>

          {/* Critical Warning */}
          {hasCriticalFailures && (
            <div
              style={{
                marginTop: '12px',
                padding: '8px',
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '4px',
                color: '#dc2626',
                fontSize: '10px',
              }}
            >
              ⚠️ Critical components are using stubs. App functionality may be limited.
            </div>
          )}
        </div>
      )}

      {/* CSS Animation */}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
};