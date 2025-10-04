// AutoBotZ PM - Premium Application Entry Point
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// Initialize the application with proper error boundaries
const container = document.getElementById('root');
if (!container) {
  throw new Error('Root container not found');
}

const root = createRoot(container);

// Render with optimized settings for input handling
root.render(<App />);