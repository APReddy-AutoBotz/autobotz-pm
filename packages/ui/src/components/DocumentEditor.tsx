/**
 * DocumentEditor Component
 * Advanced document editor with collaborative features and template integration
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useTheme, useThemeStyles } from '../theme';
import type { DocumentType } from '../theme';

export interface DocumentSection {
  id: string;
  type: 'heading' | 'paragraph' | 'list' | 'table' | 'image' | 'code';
  content: string;
  level?: number; // For headings
  items?: string[]; // For lists
  rows?: string[][]; // For tables
  metadata?: Record<string, any>;
}

export interface DocumentEditorTemplate {
  id: string;
  name: string;
  type: DocumentType;
  sections: DocumentSection[];
  styling: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    fontFamily: string;
    headerStyle: string;
  };
}

export interface CollaborativeUser {
  id: string;
  name: string;
  avatar?: string;
  color: string;
  cursor?: { x: number; y: number };
  selection?: { start: number; end: number; sectionId: string };
}

export interface DocumentEditorProps {
  document?: {
    id: string;
    title: string;
    type: DocumentType;
    sections: DocumentSection[];
  };
  template?: DocumentEditorTemplate;
  collaborativeUsers?: CollaborativeUser[];
  isReadOnly?: boolean;
  showToolbar?: boolean;
  showOutline?: boolean;
  showComments?: boolean;
  autoSave?: boolean;
  autoSaveInterval?: number;
  onDocumentChange?: (sections: DocumentSection[]) => void;
  onTitleChange?: (title: string) => void;
  onSave?: (document: { title: string; sections: DocumentSection[] }) => void;
  onExport?: (format: 'pdf' | 'docx' | 'md') => void;
  onAddComment?: (sectionId: string, comment: string) => void;
  onTemplateApply?: (template: DocumentEditorTemplate) => void;
  className?: string;
}

export function DocumentEditor({
  document,
  template,
  collaborativeUsers = [],
  isReadOnly = false,
  showToolbar = true,
  showOutline = true,
  showComments = false,
  autoSave = true,
  autoSaveInterval = 5000,
  onDocumentChange,
  onTitleChange,
  onSave,
  onExport,
  onAddComment,
  onTemplateApply,
  className = '',
}: DocumentEditorProps) {
  const { config } = useTheme();
  const styles = useThemeStyles();
  
  const [title, setTitle] = useState(document?.title || 'Untitled Document');
  const [sections, setSections] = useState<DocumentSection[]>(
    document?.sections || template?.sections || []
  );
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showTemplateSelector, setShowTemplateSelector] = useState(false);
  const [comments, setComments] = useState<Record<string, string[]>>({});
  const [isMobileView, setIsMobileView] = useState(false);
  const [showMobileToolbar, setShowMobileToolbar] = useState(false);
  const [showMobileOutline, setShowMobileOutline] = useState(false);
  
  const editorRef = useRef<HTMLDivElement>(null);
  const autoSaveRef = useRef<NodeJS.Timeout>();

  // Mobile detection
  useEffect(() => {
    const checkMobile = () => {
      setIsMobileView(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Get document theme colors
  const documentTheme = document?.type ? styles.getDocumentStyles(document.type) : null;

  // Auto-save functionality
  useEffect(() => {
    if (autoSave && onDocumentChange) {
      if (autoSaveRef.current) {
        clearTimeout(autoSaveRef.current);
      }
      
      autoSaveRef.current = setTimeout(() => {
        onDocumentChange(sections);
      }, autoSaveInterval);
    }

    return () => {
      if (autoSaveRef.current) {
        clearTimeout(autoSaveRef.current);
      }
    };
  }, [sections, autoSave, autoSaveInterval, onDocumentChange]);

  const handleTitleChange = useCallback((newTitle: string) => {
    setTitle(newTitle);
    onTitleChange?.(newTitle);
  }, [onTitleChange]);

  const handleSectionChange = useCallback((sectionId: string, newContent: string) => {
    setSections(prev => prev.map(section => 
      section.id === sectionId 
        ? { ...section, content: newContent }
        : section
    ));
  }, []);

  const addSection = useCallback((type: DocumentSection['type'], afterId?: string) => {
    const newSection: DocumentSection = {
      id: `section-${Date.now()}`,
      type,
      content: '',
    };

    setSections(prev => {
      if (!afterId) {
        return [...prev, newSection];
      }
      
      const index = prev.findIndex(s => s.id === afterId);
      const newSections = [...prev];
      newSections.splice(index + 1, 0, newSection);
      return newSections;
    });
  }, []);

  const removeSection = useCallback((sectionId: string) => {
    setSections(prev => prev.filter(s => s.id !== sectionId));
  }, []);

  const moveSection = useCallback((sectionId: string, direction: 'up' | 'down') => {
    setSections(prev => {
      const index = prev.findIndex(s => s.id === sectionId);
      if (index === -1) return prev;
      
      const newIndex = direction === 'up' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= prev.length) return prev;
      
      const newSections = [...prev];
      [newSections[index], newSections[newIndex]] = [newSections[newIndex], newSections[index]];
      return newSections;
    });
  }, []);

  const handleSave = useCallback(() => {
    onSave?.({ title, sections });
  }, [title, sections, onSave]);

  const handleExport = useCallback((format: 'pdf' | 'docx' | 'md') => {
    onExport?.(format);
  }, [onExport]);

  const applyTemplate = useCallback((selectedTemplate: DocumentEditorTemplate) => {
    setSections(selectedTemplate.sections);
    onTemplateApply?.(selectedTemplate);
    setShowTemplateSelector(false);
  }, [onTemplateApply]);

  const addComment = useCallback((sectionId: string) => {
    const comment = prompt('Add a comment:');
    if (comment) {
      setComments(prev => ({
        ...prev,
        [sectionId]: [...(prev[sectionId] || []), comment]
      }));
      onAddComment?.(sectionId, comment);
    }
  }, [onAddComment]);

  const renderToolbar = () => {
    if (!showToolbar) return null;

    return (
      <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-white">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => setShowTemplateSelector(true)}
            className="btn-secondary text-sm"
            disabled={isReadOnly}
          >
            Apply Template
          </button>
          
          <div className="flex items-center space-x-2">
            <button
              onClick={() => addSection('heading')}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded"
              disabled={isReadOnly}
              title="Add Heading"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M3 4h14a1 1 0 010 2H3a1 1 0 010-2zm0 4h14a1 1 0 010 2H3a1 1 0 010-2zm0 4h14a1 1 0 010 2H3a1 1 0 010-2z"/>
              </svg>
            </button>
            
            <button
              onClick={() => addSection('paragraph')}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded"
              disabled={isReadOnly}
              title="Add Paragraph"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M4 4h12a1 1 0 010 2H4a1 1 0 010-2zm0 4h12a1 1 0 010 2H4a1 1 0 010-2zm0 4h8a1 1 0 010 2H4a1 1 0 010-2z"/>
              </svg>
            </button>
            
            <button
              onClick={() => addSection('list')}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded"
              disabled={isReadOnly}
              title="Add List"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M3 4a1 1 0 000 2h1a1 1 0 000-2H3zM3 8a1 1 0 000 2h1a1 1 0 000-2H3zM3 12a1 1 0 000 2h1a1 1 0 000-2H3zM7 4a1 1 0 000 2h10a1 1 0 000-2H7zM7 8a1 1 0 000 2h10a1 1 0 000-2H7zM7 12a1 1 0 000 2h10a1 1 0 000-2H7z"/>
              </svg>
            </button>
            
            <button
              onClick={() => addSection('table')}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded"
              disabled={isReadOnly}
              title="Add Table"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M3 3h14a1 1 0 011 1v12a1 1 0 01-1 1H3a1 1 0 01-1-1V4a1 1 0 011-1zm1 2v2h12V5H4zm0 4v2h4V9H4zm6 0v2h6V9h-6zm-6 4v2h4v-2H4zm6 0v2h6v-2h-6z"/>
              </svg>
            </button>
          </div>
        </div>

        <div className="flex items-center space-x-4">
          {collaborativeUsers.length > 0 && (
            <div className="flex items-center space-x-2">
              <span className="text-sm text-gray-600">Collaborators:</span>
              <div className="flex -space-x-2">
                {collaborativeUsers.slice(0, 3).map(user => (
                  <div
                    key={user.id}
                    className="w-8 h-8 rounded-full border-2 border-white flex items-center justify-center text-xs font-medium text-white"
                    style={{ backgroundColor: user.color }}
                    title={user.name}
                  >
                    {user.avatar ? (
                      <img src={user.avatar} alt={user.name} className="w-full h-full rounded-full" />
                    ) : (
                      user.name.charAt(0).toUpperCase()
                    )}
                  </div>
                ))}
                {collaborativeUsers.length > 3 && (
                  <div className="w-8 h-8 rounded-full border-2 border-white bg-gray-400 flex items-center justify-center text-xs font-medium text-white">
                    +{collaborativeUsers.length - 3}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center space-x-2">
            <button
              onClick={handleSave}
              className="btn-primary text-sm"
              disabled={isReadOnly}
            >
              Save
            </button>
            
            <div className="relative">
              <button
                onClick={() => setShowTemplateSelector(!showTemplateSelector)}
                className="btn-secondary text-sm"
              >
                Export
              </button>
              {showTemplateSelector && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
                  <button
                    onClick={() => handleExport('pdf')}
                    className="w-full px-4 py-2 text-left hover:bg-gray-50 first:rounded-t-lg"
                  >
                    Export as PDF
                  </button>
                  <button
                    onClick={() => handleExport('docx')}
                    className="w-full px-4 py-2 text-left hover:bg-gray-50"
                  >
                    Export as Word
                  </button>
                  <button
                    onClick={() => handleExport('md')}
                    className="w-full px-4 py-2 text-left hover:bg-gray-50 last:rounded-b-lg"
                  >
                    Export as Markdown
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderSection = (section: DocumentSection) => {
    const isActive = activeSection === section.id;
    const hasComments = comments[section.id]?.length > 0;

    return (
      <div
        key={section.id}
        className={`relative group ${isActive ? 'ring-2 ring-blue-500 ring-opacity-50' : ''}`}
        onClick={() => setActiveSection(section.id)}
      >
        {/* Section Controls */}
        {!isReadOnly && (
          <div className="absolute -left-12 top-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <div className="flex flex-col space-y-1">
              <button
                onClick={() => moveSection(section.id, 'up')}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
                title="Move Up"
              >
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z"/>
                </svg>
              </button>
              <button
                onClick={() => moveSection(section.id, 'down')}
                className="p-1 text-gray-400 hover:text-gray-600 rounded"
                title="Move Down"
              >
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"/>
                </svg>
              </button>
              <button
                onClick={() => removeSection(section.id)}
                className="p-1 text-red-400 hover:text-red-600 rounded"
                title="Delete Section"
              >
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"/>
                </svg>
              </button>
            </div>
          </div>
        )}

        {/* Comment Indicator */}
        {hasComments && (
          <div className="absolute -right-8 top-2">
            <div className="w-4 h-4 bg-yellow-400 rounded-full flex items-center justify-center">
              <span className="text-xs text-white font-bold">{comments[section.id].length}</span>
            </div>
          </div>
        )}

        {/* Section Content */}
        <div className="mb-6">
          {section.type === 'heading' && (
            <div className="mb-4">
              {React.createElement(
                `h${section.level || 2}`,
                {
                  className: `font-bold ${
                    section.level === 1 ? 'text-3xl' :
                    section.level === 2 ? 'text-2xl' :
                    section.level === 3 ? 'text-xl' :
                    'text-lg'
                  }`,
                  style: documentTheme ? { color: documentTheme.primary } : undefined,
                  contentEditable: !isReadOnly,
                  suppressContentEditableWarning: true,
                  onBlur: (e) => handleSectionChange(section.id, e.currentTarget.textContent || ''),
                },
                section.content || 'Heading'
              )}
            </div>
          )}

          {section.type === 'paragraph' && (
            <div
              className="prose max-w-none mb-4 min-h-[2rem] p-2 rounded border-2 border-transparent focus:border-blue-300"
              contentEditable={!isReadOnly}
              suppressContentEditableWarning={true}
              onBlur={(e) => handleSectionChange(section.id, e.currentTarget.textContent || '')}
              dangerouslySetInnerHTML={{ __html: section.content || 'Start typing...' }}
            />
          )}

          {section.type === 'list' && (
            <ul className="list-disc list-inside mb-4 space-y-1">
              {(section.items || ['New item']).map((item, index) => (
                <li
                  key={index}
                  className="p-1 rounded border-2 border-transparent focus:border-blue-300"
                  contentEditable={!isReadOnly}
                  suppressContentEditableWarning={true}
                  onBlur={(e) => {
                    const newItems = [...(section.items || [])];
                    newItems[index] = e.currentTarget.textContent || '';
                    setSections(prev => prev.map(s => 
                      s.id === section.id ? { ...s, items: newItems } : s
                    ));
                  }}
                >
                  {item}
                </li>
              ))}
            </ul>
          )}

          {section.type === 'table' && (
            <div className="overflow-x-auto mb-4">
              <table className="min-w-full border border-gray-300">
                <tbody>
                  {(section.rows || [['Cell 1', 'Cell 2'], ['Cell 3', 'Cell 4']]).map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => (
                        <td
                          key={cellIndex}
                          className="border border-gray-300 p-2 min-w-[100px]"
                          contentEditable={!isReadOnly}
                          suppressContentEditableWarning={true}
                          onBlur={(e) => {
                            const newRows = [...(section.rows || [])];
                            newRows[rowIndex][cellIndex] = e.currentTarget.textContent || '';
                            setSections(prev => prev.map(s => 
                              s.id === section.id ? { ...s, rows: newRows } : s
                            ));
                          }}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {section.type === 'code' && (
            <pre className="bg-gray-100 p-4 rounded-lg mb-4 overflow-x-auto">
              <code
                contentEditable={!isReadOnly}
                suppressContentEditableWarning={true}
                onBlur={(e) => handleSectionChange(section.id, e.currentTarget.textContent || '')}
              >
                {section.content || '// Code here'}
              </code>
            </pre>
          )}
        </div>

        {/* Add Comment Button */}
        {showComments && !isReadOnly && (
          <button
            onClick={() => addComment(section.id)}
            className="absolute -right-16 top-2 p-1 text-gray-400 hover:text-blue-600 rounded"
            title="Add Comment"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clipRule="evenodd"/>
            </svg>
          </button>
        )}
      </div>
    );
  };

  const renderOutline = () => {
    if (!showOutline) return null;

    const headings = sections.filter(s => s.type === 'heading');
    
    return (
      <div className="w-64 bg-gray-50 border-r border-gray-200 p-4">
        <h3 className="font-semibold text-gray-900 mb-4">Document Outline</h3>
        <nav className="space-y-2">
          {headings.map(heading => (
            <button
              key={heading.id}
              onClick={() => {
                setActiveSection(heading.id);
                document.getElementById(heading.id)?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`block w-full text-left px-2 py-1 rounded text-sm ${
                activeSection === heading.id
                  ? 'bg-blue-100 text-blue-900'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
              style={{ paddingLeft: `${(heading.level || 2) * 8}px` }}
            >
              {heading.content || 'Untitled Heading'}
            </button>
          ))}
        </nav>
      </div>
    );
  };

  return (
    <div className={`flex h-full bg-white ${className}`}>
      {renderOutline()}
      
      <div className="flex-1 flex flex-col">
        {renderToolbar()}
        
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto p-8">
            {/* Document Title */}
            <div className="mb-8">
              <input
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className="w-full text-4xl font-bold border-none outline-none bg-transparent"
                style={documentTheme ? { color: documentTheme.primary } : undefined}
                placeholder="Document Title"
                readOnly={isReadOnly}
              />
              {document?.type && (
                <div className="mt-2 flex items-center space-x-2">
                  <span
                    className="px-3 py-1 rounded-full text-sm font-medium text-white"
                    style={documentTheme ? { backgroundColor: documentTheme.primary } : undefined}
                  >
                    {document.type}
                  </span>
                  <span className="text-gray-500 text-sm">
                    {sections.length} section{sections.length !== 1 ? 's' : ''}
                  </span>
                </div>
              )}
            </div>

            {/* Document Sections */}
            <div ref={editorRef} className="relative">
              {sections.map(renderSection)}
              
              {sections.length === 0 && (
                <div className="text-center py-12 text-gray-500">
                  <p className="mb-4">No content yet. Start by adding a section.</p>
                  {!isReadOnly && (
                    <button
                      onClick={() => addSection('paragraph')}
                      className="btn-primary"
                    >
                      Add First Section
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Comments Sidebar */}
      {showComments && (
        <div className="w-80 bg-gray-50 border-l border-gray-200 p-4">
          <h3 className="font-semibold text-gray-900 mb-4">Comments</h3>
          <div className="space-y-4">
            {Object.entries(comments).map(([sectionId, sectionComments]) => (
              <div key={sectionId} className="bg-white p-3 rounded-lg shadow-sm">
                <h4 className="font-medium text-sm text-gray-700 mb-2">
                  Section Comments
                </h4>
                {sectionComments.map((comment, index) => (
                  <div key={index} className="text-sm text-gray-600 mb-1">
                    {comment}
                  </div>
                ))}
              </div>
            ))}
            {Object.keys(comments).length === 0 && (
              <p className="text-gray-500 text-sm">No comments yet.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default DocumentEditor;