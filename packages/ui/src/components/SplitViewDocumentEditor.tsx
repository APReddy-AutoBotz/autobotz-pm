/**
 * SplitViewDocumentEditor Component
 * Advanced split-view document workspace with AI draft (read-only) and editable document panels
 * Implements Requirements 5.1, 5.2, 5.4
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { DocumentSection } from './DocumentEditor';

export interface SplitViewSection extends DocumentSection {
  order: number;
}

export interface SplitViewDocumentEditorProps {
  documentId: string;
  title: string;
  aiDraft: SplitViewSection[];
  editableDocument: SplitViewSection[];
  onDocumentChange?: (sections: SplitViewSection[]) => void;
  onTitleChange?: (title: string) => void;
  onSectionSync?: (sectionId: string) => void;
  onSectionReorder?: (sections: SplitViewSection[]) => void;
  className?: string;
}

export function SplitViewDocumentEditor({
  documentId,
  title: initialTitle,
  aiDraft,
  editableDocument: initialEditableDocument,
  onDocumentChange,
  onTitleChange,
  onSectionSync,
  onSectionReorder,
  className = '',
}: SplitViewDocumentEditorProps) {
  const [title, setTitle] = useState(initialTitle);
  const [editableDocument, setEditableDocument] = useState<SplitViewSection[]>(initialEditableDocument);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [draggedSection, setDraggedSection] = useState<string | null>(null);
  const [syncScrolling, setSyncScrolling] = useState(true);
  
  const leftPanelRef = useRef<HTMLDivElement>(null);
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const isScrollingSyncRef = useRef(false);

  // Handle title change
  const handleTitleChange = useCallback((newTitle: string) => {
    setTitle(newTitle);
    onTitleChange?.(newTitle);
  }, [onTitleChange]);

  // Handle section content change in editable panel
  const handleSectionChange = useCallback((sectionId: string, newContent: string) => {
    setEditableDocument(prev => {
      const updated = prev.map(section =>
        section.id === sectionId ? { ...section, content: newContent } : section
      );
      onDocumentChange?.(updated);
      return updated;
    });
  }, [onDocumentChange]);

  // Sync section from AI draft to editable document
  const handleSyncSection = useCallback((sectionId: string) => {
    const aiSection = aiDraft.find(s => s.id === sectionId);
    if (aiSection) {
      setEditableDocument(prev => {
        const updated = prev.map(section =>
          section.id === sectionId ? { ...aiSection } : section
        );
        onDocumentChange?.(updated);
        return updated;
      });
      onSectionSync?.(sectionId);
    }
  }, [aiDraft, onDocumentChange, onSectionSync]);

  // Handle drag and drop for section reordering
  const handleDragStart = useCallback((sectionId: string) => {
    setDraggedSection(sectionId);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, targetSectionId: string) => {
    e.preventDefault();
    if (!draggedSection || draggedSection === targetSectionId) return;

    setEditableDocument(prev => {
      const draggedIndex = prev.findIndex(s => s.id === draggedSection);
      const targetIndex = prev.findIndex(s => s.id === targetSectionId);
      
      if (draggedIndex === -1 || targetIndex === -1) return prev;

      const newSections = [...prev];
      const [removed] = newSections.splice(draggedIndex, 1);
      newSections.splice(targetIndex, 0, removed);

      // Update order property
      const reordered = newSections.map((section, index) => ({
        ...section,
        order: index,
      }));

      return reordered;
    });
  }, [draggedSection]);

  const handleDragEnd = useCallback(() => {
    if (draggedSection) {
      onSectionReorder?.(editableDocument);
    }
    setDraggedSection(null);
  }, [draggedSection, editableDocument, onSectionReorder]);

  // Synchronized scrolling between panels
  useEffect(() => {
    if (!syncScrolling) return;

    const leftPanel = leftPanelRef.current;
    const rightPanel = rightPanelRef.current;

    if (!leftPanel || !rightPanel) return;

    const handleLeftScroll = () => {
      if (isScrollingSyncRef.current) return;
      isScrollingSyncRef.current = true;
      
      const scrollPercentage = leftPanel.scrollTop / (leftPanel.scrollHeight - leftPanel.clientHeight);
      rightPanel.scrollTop = scrollPercentage * (rightPanel.scrollHeight - rightPanel.clientHeight);
      
      setTimeout(() => {
        isScrollingSyncRef.current = false;
      }, 50);
    };

    const handleRightScroll = () => {
      if (isScrollingSyncRef.current) return;
      isScrollingSyncRef.current = true;
      
      const scrollPercentage = rightPanel.scrollTop / (rightPanel.scrollHeight - rightPanel.clientHeight);
      leftPanel.scrollTop = scrollPercentage * (leftPanel.scrollHeight - leftPanel.clientHeight);
      
      setTimeout(() => {
        isScrollingSyncRef.current = false;
      }, 50);
    };

    leftPanel.addEventListener('scroll', handleLeftScroll);
    rightPanel.addEventListener('scroll', handleRightScroll);

    return () => {
      leftPanel.removeEventListener('scroll', handleLeftScroll);
      rightPanel.removeEventListener('scroll', handleRightScroll);
    };
  }, [syncScrolling]);

  // Render section content based on type
  const renderSectionContent = (section: SplitViewSection, isEditable: boolean) => {
    const commonClasses = isEditable
      ? 'min-h-[2rem] p-2 rounded border-2 border-transparent focus:border-blue-300 focus:outline-none'
      : 'p-2';

    switch (section.type) {
      case 'heading':
        const HeadingTag = `h${section.level || 2}` as keyof JSX.IntrinsicElements;
        return (
          <HeadingTag
            className={`font-bold ${
              section.level === 1 ? 'text-3xl' :
              section.level === 2 ? 'text-2xl' :
              section.level === 3 ? 'text-xl' :
              'text-lg'
            } ${commonClasses}`}
            contentEditable={isEditable}
            suppressContentEditableWarning={true}
            onBlur={isEditable ? (e) => handleSectionChange(section.id, e.currentTarget.textContent || '') : undefined}
          >
            {section.content || 'Heading'}
          </HeadingTag>
        );

      case 'paragraph':
        return (
          <div
            className={`prose max-w-none ${commonClasses}`}
            contentEditable={isEditable}
            suppressContentEditableWarning={true}
            onBlur={isEditable ? (e) => handleSectionChange(section.id, e.currentTarget.textContent || '') : undefined}
            dangerouslySetInnerHTML={{ __html: section.content || 'Paragraph content...' }}
          />
        );

      case 'list':
        return (
          <ul className="list-disc list-inside space-y-1">
            {(section.items || ['Item']).map((item, index) => (
              <li key={index} className={commonClasses}>
                {item}
              </li>
            ))}
          </ul>
        );

      case 'table':
        return (
          <div className="overflow-x-auto">
            <table className="min-w-full border border-gray-300">
              <tbody>
                {(section.rows || [['Cell']]).map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (
                      <td key={cellIndex} className="border border-gray-300 p-2">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );

      case 'code':
        return (
          <pre className="bg-gray-100 p-4 rounded-lg overflow-x-auto">
            <code>{section.content || '// Code'}</code>
          </pre>
        );

      default:
        return <div className={commonClasses}>{section.content}</div>;
    }
  };

  // Render AI draft panel (read-only)
  const renderAIDraftPanel = () => (
    <div className="flex-1 flex flex-col border-r border-gray-300">
      <div className="bg-blue-50 border-b border-blue-200 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
              <path d="M13 7H7v6h6V7z"/>
              <path fillRule="evenodd" d="M7 2a1 1 0 012 0v1h2V2a1 1 0 112 0v1h2a2 2 0 012 2v2h1a1 1 0 110 2h-1v2h1a1 1 0 110 2h-1v2a2 2 0 01-2 2h-2v1a1 1 0 11-2 0v-1H9v1a1 1 0 11-2 0v-1H5a2 2 0 01-2-2v-2H2a1 1 0 110-2h1V9H2a1 1 0 010-2h1V5a2 2 0 012-2h2V2zM5 5h10v10H5V5z" clipRule="evenodd"/>
            </svg>
            <h3 className="font-semibold text-blue-900">AI Generated Draft</h3>
          </div>
          <span className="text-xs text-blue-700 bg-blue-100 px-2 py-1 rounded">Read-only</span>
        </div>
      </div>
      
      <div ref={leftPanelRef} className="flex-1 overflow-y-auto bg-blue-50/30">
        <div className="max-w-3xl mx-auto p-6">
          <h1 className="text-3xl font-bold mb-6 text-gray-800">{title}</h1>
          
          {aiDraft.map((section) => (
            <div
              key={section.id}
              className={`mb-6 p-4 bg-white rounded-lg shadow-sm border-2 ${
                activeSection === section.id ? 'border-blue-400' : 'border-transparent'
              }`}
              onClick={() => setActiveSection(section.id)}
            >
              {renderSectionContent(section, false)}
              
              <div className="mt-3 pt-3 border-t border-gray-200 flex justify-end">
                <button
                  onClick={() => handleSyncSection(section.id)}
                  className="text-sm text-blue-600 hover:text-blue-800 flex items-center space-x-1"
                  title="Copy to editable document"
                >
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z"/>
                    <path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z"/>
                  </svg>
                  <span>Sync to Editor</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  // Render editable document panel
  const renderEditablePanel = () => (
    <div className="flex-1 flex flex-col">
      <div className="bg-green-50 border-b border-green-200 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"/>
            </svg>
            <h3 className="font-semibold text-green-900">Editable Document</h3>
          </div>
          <button
            onClick={() => setSyncScrolling(!syncScrolling)}
            className={`text-xs px-2 py-1 rounded ${
              syncScrolling
                ? 'bg-green-600 text-white'
                : 'bg-gray-200 text-gray-700'
            }`}
          >
            {syncScrolling ? 'Sync: ON' : 'Sync: OFF'}
          </button>
        </div>
      </div>
      
      <div ref={rightPanelRef} className="flex-1 overflow-y-auto bg-white">
        <div className="max-w-3xl mx-auto p-6">
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            className="w-full text-3xl font-bold border-none outline-none bg-transparent mb-6 focus:ring-2 focus:ring-green-300 rounded px-2"
            placeholder="Document Title"
          />
          
          {editableDocument.map((section) => (
            <div
              key={section.id}
              draggable
              onDragStart={() => handleDragStart(section.id)}
              onDragOver={(e) => handleDragOver(e, section.id)}
              onDragEnd={handleDragEnd}
              className={`mb-6 p-4 bg-white rounded-lg border-2 ${
                activeSection === section.id ? 'border-green-400' : 'border-gray-200'
              } ${draggedSection === section.id ? 'opacity-50' : ''} hover:border-green-300 transition-colors cursor-move`}
              onClick={() => setActiveSection(section.id)}
            >
              <div className="flex items-start space-x-2">
                <div className="flex-shrink-0 mt-2">
                  <svg className="w-4 h-4 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M7 2a2 2 0 00-2 2v12a2 2 0 002 2h6a2 2 0 002-2V4a2 2 0 00-2-2H7zm3 14a1 1 0 100-2 1 1 0 000 2z"/>
                  </svg>
                </div>
                <div className="flex-1">
                  {renderSectionContent(section, true)}
                </div>
              </div>
            </div>
          ))}
          
          {editableDocument.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <p>No content yet. Sync sections from the AI draft to get started.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // Render section navigation sidebar
  const renderSectionNavigation = () => {
    const allSections = [...new Set([...aiDraft, ...editableDocument])];
    const headings = allSections.filter(s => s.type === 'heading');

    return (
      <div className="w-64 bg-gray-50 border-l border-gray-200 flex flex-col">
        <div className="bg-gray-100 border-b border-gray-300 px-4 py-3">
          <h3 className="font-semibold text-gray-900">Navigation</h3>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4">
          <nav className="space-y-1">
            {headings.map((heading) => (
              <button
                key={heading.id}
                onClick={() => {
                  setActiveSection(heading.id);
                  // Scroll to section in both panels
                  const element = document.getElementById(`section-${heading.id}`);
                  element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }}
                className={`block w-full text-left px-3 py-2 rounded text-sm transition-colors ${
                  activeSection === heading.id
                    ? 'bg-blue-100 text-blue-900 font-medium'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
                style={{ paddingLeft: `${(heading.level || 2) * 12}px` }}
              >
                <div className="flex items-center space-x-2">
                  <span className="flex-1 truncate">{heading.content || 'Untitled'}</span>
                  <span className="text-xs text-gray-500">
                    {heading.level === 1 ? 'H1' : heading.level === 2 ? 'H2' : heading.level === 3 ? 'H3' : 'H4'}
                  </span>
                </div>
              </button>
            ))}
          </nav>
          
          {headings.length === 0 && (
            <p className="text-sm text-gray-500 text-center py-4">
              No headings yet
            </p>
          )}
        </div>
        
        <div className="border-t border-gray-300 p-4">
          <div className="text-xs text-gray-600 space-y-1">
            <div className="flex justify-between">
              <span>AI Sections:</span>
              <span className="font-medium">{aiDraft.length}</span>
            </div>
            <div className="flex justify-between">
              <span>Editable Sections:</span>
              <span className="font-medium">{editableDocument.length}</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`flex h-full bg-gray-100 ${className}`}>
      {renderAIDraftPanel()}
      {renderEditablePanel()}
      {renderSectionNavigation()}
    </div>
  );
}

export default SplitViewDocumentEditor;
