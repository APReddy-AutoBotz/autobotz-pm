/**
 * MermaidDiagram Component
 * Renders Mermaid diagrams with live preview and editing capabilities
 * Implements Requirement 5.3 - Mermaid diagram embedding and preview
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';

export interface MermaidDiagramProps {
  code: string;
  onCodeChange?: (code: string) => void;
  editable?: boolean;
  theme?: 'default' | 'dark' | 'forest' | 'neutral';
  className?: string;
}

export function MermaidDiagram({
  code,
  onCodeChange,
  editable = false,
  theme = 'default',
  className = '',
}: MermaidDiagramProps) {
  const diagramRef = useRef<HTMLDivElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editCode, setEditCode] = useState(code);
  const [error, setError] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState(false);

  // Render Mermaid diagram
  const renderDiagram = useCallback(async (diagramCode: string) => {
    if (!diagramRef.current) return;

    setIsRendering(true);
    setError(null);

    try {
      // Check if mermaid is loaded
      if (typeof window !== 'undefined' && (window as any).mermaid) {
        const mermaid = (window as any).mermaid;
        
        // Configure mermaid
        mermaid.initialize({
          startOnLoad: false,
          theme: theme,
          securityLevel: 'loose',
          fontFamily: 'inherit',
        });

        // Generate unique ID for diagram
        const id = `mermaid-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        
        // Render diagram
        const { svg } = await mermaid.render(id, diagramCode);
        
        if (diagramRef.current) {
          diagramRef.current.innerHTML = svg;
        }
      } else {
        // Fallback: show code if mermaid is not loaded
        if (diagramRef.current) {
          diagramRef.current.innerHTML = `
            <div class="bg-gray-100 p-4 rounded border border-gray-300">
              <p class="text-sm text-gray-600 mb-2">Mermaid diagram (preview not available):</p>
              <pre class="text-xs overflow-x-auto"><code>${diagramCode}</code></pre>
            </div>
          `;
        }
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to render diagram';
      setError(errorMessage);
      
      if (diagramRef.current) {
        diagramRef.current.innerHTML = `
          <div class="bg-red-50 border border-red-200 rounded p-4">
            <p class="text-sm text-red-800 font-medium mb-2">Diagram Error:</p>
            <p class="text-xs text-red-600">${errorMessage}</p>
          </div>
        `;
      }
    } finally {
      setIsRendering(false);
    }
  }, [theme]);

  // Render diagram when code changes
  useEffect(() => {
    if (!isEditing) {
      renderDiagram(code);
    }
  }, [code, isEditing, renderDiagram]);

  // Load Mermaid library dynamically
  useEffect(() => {
    if (typeof window !== 'undefined' && !(window as any).mermaid) {
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js';
      script.async = true;
      script.onload = () => {
        renderDiagram(code);
      };
      document.head.appendChild(script);

      return () => {
        document.head.removeChild(script);
      };
    }
  }, [code, renderDiagram]);

  const handleSaveEdit = useCallback(() => {
    setIsEditing(false);
    onCodeChange?.(editCode);
    renderDiagram(editCode);
  }, [editCode, onCodeChange, renderDiagram]);

  const handleCancelEdit = useCallback(() => {
    setIsEditing(false);
    setEditCode(code);
  }, [code]);

  const handleCopyCode = useCallback(() => {
    navigator.clipboard.writeText(code);
  }, [code]);

  return (
    <div className={`mermaid-diagram-container ${className}`}>
      {editable && (
        <div className="flex items-center justify-between mb-2 pb-2 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
              <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zM3 10a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6zM14 9a1 1 0 00-1 1v6a1 1 0 001 1h2a1 1 0 001-1v-6a1 1 0 00-1-1h-2z"/>
            </svg>
            <span className="text-sm font-medium text-gray-700">Mermaid Diagram</span>
          </div>
          
          <div className="flex items-center space-x-2">
            {!isEditing && (
              <>
                <button
                  onClick={() => setIsEditing(true)}
                  className="text-xs px-2 py-1 text-blue-600 hover:bg-blue-50 rounded"
                  title="Edit diagram"
                >
                  Edit
                </button>
                <button
                  onClick={handleCopyCode}
                  className="text-xs px-2 py-1 text-gray-600 hover:bg-gray-100 rounded"
                  title="Copy code"
                >
                  Copy
                </button>
              </>
            )}
            
            {isEditing && (
              <>
                <button
                  onClick={handleSaveEdit}
                  className="text-xs px-3 py-1 bg-blue-600 text-white hover:bg-blue-700 rounded"
                >
                  Save
                </button>
                <button
                  onClick={handleCancelEdit}
                  className="text-xs px-3 py-1 text-gray-600 hover:bg-gray-100 rounded"
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {isEditing ? (
        <div className="space-y-2">
          <textarea
            value={editCode}
            onChange={(e) => setEditCode(e.target.value)}
            className="w-full h-64 p-3 font-mono text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="Enter Mermaid diagram code..."
          />
          <div className="text-xs text-gray-500">
            <a
              href="https://mermaid.js.org/intro/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline"
            >
              Mermaid documentation
            </a>
          </div>
        </div>
      ) : (
        <div className="relative">
          {isRendering && (
            <div className="absolute inset-0 flex items-center justify-center bg-white bg-opacity-75 z-10">
              <div className="flex items-center space-x-2 text-gray-600">
                <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                </svg>
                <span className="text-sm">Rendering diagram...</span>
              </div>
            </div>
          )}
          
          <div
            ref={diagramRef}
            className="mermaid-diagram-preview bg-white p-4 rounded border border-gray-200 overflow-x-auto"
          />
          
          {error && (
            <div className="mt-2 text-xs text-red-600">
              Error: {error}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Mermaid diagram templates
export const MermaidTemplates = {
  flowchart: `graph TD
    A[Start] --> B{Decision}
    B -->|Yes| C[Process 1]
    B -->|No| D[Process 2]
    C --> E[End]
    D --> E`,
  
  sequence: `sequenceDiagram
    participant User
    participant System
    participant Database
    
    User->>System: Request data
    System->>Database: Query
    Database-->>System: Results
    System-->>User: Response`,
  
  gantt: `gantt
    title Project Timeline
    dateFormat YYYY-MM-DD
    section Phase 1
    Task 1           :a1, 2024-01-01, 30d
    Task 2           :after a1, 20d
    section Phase 2
    Task 3           :2024-02-01, 25d
    Task 4           :2024-02-15, 20d`,
  
  class: `classDiagram
    class User {
        +String name
        +String email
        +login()
        +logout()
    }
    class Document {
        +String title
        +String content
        +save()
        +delete()
    }
    User "1" --> "*" Document : creates`,
};

export default MermaidDiagram;
