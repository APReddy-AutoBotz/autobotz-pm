import React from 'react';

// Simple, non-intrusive debug panel
const FocusDebugPanel: React.FC = () => {
  // Only show in development and don't interfere with anything
  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  return null; // Completely disabled to prevent interference
};

export default FocusDebugPanel;
