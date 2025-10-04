/**
 * App with Emergency Stubs - Example Integration
 * Shows how to integrate emergency stubs into the main App component
 */

import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { 
  ComponentStubBoundary, 
  StubStatusIndicator,
  withStubBoundary 
} from './index';

// Import your actual components (these would be the real imports)
// import { HomePage } from '../pages/HomePage';
// import { DocumentStudioPage } from '../pages/DocumentStudioPage';
// import { TemplatesPage } from '../pages/TemplatesPage';
// import { AdminPage } from '../pages/AdminPage';

// For this example, we'll create mock components that might fail
const HomePage = () => <div>Home Page</div>;
const DocumentStudioPage = () => <div>Document Studio</div>;
const TemplatesPage = () => <div>Templates Page</div>;
const AdminPage = () => <div>Admin Page</div>;

// Wrap potentially failing components with stub boundaries
const SafeHomePage = withStubBoundary(HomePage, 'HomePage');
const SafeDocumentStudioPage = withStubBoundary(DocumentStudioPage, 'DocumentStudioPage');
const SafeTemplatesPage = withStubBoundary(TemplatesPage, 'TemplatesPage');
const SafeAdminPage = withStubBoundary(AdminPage, 'AdminPage');

export const AppWithStubs: React.FC = () => {
  return (
    <Router>
      <div className="app">
        {/* Main App Content */}
        <Routes>
          <Route path="/" element={<SafeHomePage />} />
          <Route path="/documents" element={<SafeDocumentStudioPage />} />
          <Route path="/templates" element={<SafeTemplatesPage />} />
          <Route path="/admin" element={<SafeAdminPage />} />
        </Routes>

        {/* Development Stub Status Indicator */}
        <StubStatusIndicator position="bottom-right" />
      </div>
    </Router>
  );
};

// Alternative approach: Manual stub boundaries for more control
export const AppWithManualStubs: React.FC = () => {
  return (
    <Router>
      <div className="app">
        <Routes>
          <Route 
            path="/" 
            element={
              <ComponentStubBoundary 
                componentName="HomePage"
                onError={(error, errorInfo) => {
                  console.error('HomePage failed:', error, errorInfo);
                  // Could send to error reporting service
                }}
              >
                <HomePage />
              </ComponentStubBoundary>
            } 
          />
          
          <Route 
            path="/documents" 
            element={
              <ComponentStubBoundary componentName="DocumentStudioPage">
                <DocumentStudioPage />
              </ComponentStubBoundary>
            } 
          />
          
          <Route 
            path="/templates" 
            element={
              <ComponentStubBoundary componentName="TemplatesPage">
                <TemplatesPage />
              </ComponentStubBoundary>
            } 
          />
          
          <Route 
            path="/admin" 
            element={
              <ComponentStubBoundary componentName="AdminPage">
                <AdminPage />
              </ComponentStubBoundary>
            } 
          />
        </Routes>

        {/* Development Stub Status Indicator */}
        <StubStatusIndicator position="bottom-right" />
      </div>
    </Router>
  );
};

// Example of using emergency stubs directly (for testing or fallback scenarios)
export const AppWithDirectStubs: React.FC = () => {
  const [useStubs, setUseStubs] = React.useState(false);

  return (
    <Router>
      <div className="app">
        {/* Toggle for testing stubs */}
        <button 
          onClick={() => setUseStubs(!useStubs)}
          style={{ 
            position: 'fixed', 
            top: '10px', 
            left: '10px', 
            zIndex: 1000,
            padding: '8px 12px',
            backgroundColor: useStubs ? '#dc2626' : '#10b981',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          {useStubs ? 'Using Stubs' : 'Using Real Components'}
        </button>

        <Routes>
          <Route 
            path="/" 
            element={useStubs ? <div>HomePage Stub Active</div> : <HomePage />} 
          />
          <Route 
            path="/documents" 
            element={useStubs ? <div>DocumentStudioPage Stub Active</div> : <DocumentStudioPage />} 
          />
          <Route 
            path="/templates" 
            element={useStubs ? <div>TemplatesPage Stub Active</div> : <TemplatesPage />} 
          />
          <Route 
            path="/admin" 
            element={useStubs ? <div>AdminPage Stub Active</div> : <AdminPage />} 
          />
        </Routes>

        <StubStatusIndicator position="bottom-right" />
      </div>
    </Router>
  );
};