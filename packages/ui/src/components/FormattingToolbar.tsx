/**
 * FormattingToolbar Component
 * Rich text formatting toolbar with H1-H4 headings, lists, tables, callouts, code blocks, and Mermaid diagrams
 * Implements Requirement 5.3
 */

import React, { useState, useCallback } from 'react';

export type FormattingAction =
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'heading4'
  | 'bold'
  | 'italic'
  | 'underline'
  | 'bulletList'
  | 'numberedList'
  | 'table'
  | 'callout'
  | 'codeBlock'
  | 'mermaidDiagram'
  | 'link'
  | 'image'
  | 'quote'
  | 'divider';

export interface FormattingToolbarProps {
  onFormat: (action: FormattingAction, value?: any) => void;
  activeFormats?: Set<FormattingAction>;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

export function FormattingToolbar({
  onFormat,
  activeFormats = new Set(),
  disabled = false,
  compact = false,
  className = '',
}: FormattingToolbarProps) {
  const [showHeadingMenu, setShowHeadingMenu] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [showCalloutMenu, setShowCalloutMenu] = useState(false);
  const [showMermaidMenu, setShowMermaidMenu] = useState(false);

  const handleFormat = useCallback((action: FormattingAction, value?: any) => {
    onFormat(action, value);
    // Close menus after action
    setShowHeadingMenu(false);
    setShowTableMenu(false);
    setShowCalloutMenu(false);
    setShowMermaidMenu(false);
  }, [onFormat]);

  const isActive = (action: FormattingAction) => activeFormats.has(action);

  const buttonClass = (action: FormattingAction) =>
    `p-2 rounded transition-colors ${
      disabled
        ? 'text-gray-300 cursor-not-allowed'
        : isActive(action)
        ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
        : 'text-gray-700 hover:bg-gray-100'
    }`;

  return (
    <div className={`flex items-center space-x-1 bg-white border border-gray-200 rounded-lg p-2 ${className}`}>
      {/* Heading Dropdown */}
      <div className="relative">
        <button
          onClick={() => !disabled && setShowHeadingMenu(!showHeadingMenu)}
          className={buttonClass('heading1')}
          disabled={disabled}
          title="Headings"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path d="M3 4h2v5h6V4h2v12h-2v-5H5v5H3V4zm14 0h-2v12h2V4z"/>
          </svg>
        </button>
        
        {showHeadingMenu && !disabled && (
          <div className="absolute top-full left-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
            <button
              onClick={() => handleFormat('heading1')}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 first:rounded-t-lg flex items-center space-x-2"
            >
              <span className="text-2xl font-bold">H1</span>
              <span className="text-sm text-gray-600">Heading 1</span>
            </button>
            <button
              onClick={() => handleFormat('heading2')}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-2"
            >
              <span className="text-xl font-bold">H2</span>
              <span className="text-sm text-gray-600">Heading 2</span>
            </button>
            <button
              onClick={() => handleFormat('heading3')}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-2"
            >
              <span className="text-lg font-bold">H3</span>
              <span className="text-sm text-gray-600">Heading 3</span>
            </button>
            <button
              onClick={() => handleFormat('heading4')}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 last:rounded-b-lg flex items-center space-x-2"
            >
              <span className="text-base font-bold">H4</span>
              <span className="text-sm text-gray-600">Heading 4</span>
            </button>
          </div>
        )}
      </div>

      <div className="w-px h-6 bg-gray-300" />

      {/* Text Formatting */}
      {!compact && (
        <>
          <button
            onClick={() => handleFormat('bold')}
            className={buttonClass('bold')}
            disabled={disabled}
            title="Bold (Ctrl+B)"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M5 3h5a4 4 0 014 4 4 4 0 01-2.5 3.7A4.5 4.5 0 0114 15a4.5 4.5 0 01-4.5 4.5H5V3zm5 7a2 2 0 100-4H7v4h3zm.5 7a2.5 2.5 0 100-5H7v5h3.5z"/>
            </svg>
          </button>

          <button
            onClick={() => handleFormat('italic')}
            className={buttonClass('italic')}
            disabled={disabled}
            title="Italic (Ctrl+I)"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M8 3h8v2h-3l-3 10h3v2H5v-2h3l3-10H8V3z"/>
            </svg>
          </button>

          <button
            onClick={() => handleFormat('underline')}
            className={buttonClass('underline')}
            disabled={disabled}
            title="Underline (Ctrl+U)"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M5 3v7a5 5 0 0010 0V3h-2v7a3 3 0 01-6 0V3H5zm-2 15h14v2H3v-2z"/>
            </svg>
          </button>

          <div className="w-px h-6 bg-gray-300" />
        </>
      )}

      {/* Lists */}
      <button
        onClick={() => handleFormat('bulletList')}
        className={buttonClass('bulletList')}
        disabled={disabled}
        title="Bullet List"
      >
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path d="M3 4a1 1 0 000 2h1a1 1 0 000-2H3zM3 8a1 1 0 000 2h1a1 1 0 000-2H3zM3 12a1 1 0 000 2h1a1 1 0 000-2H3zM7 4a1 1 0 000 2h10a1 1 0 000-2H7zM7 8a1 1 0 000 2h10a1 1 0 000-2H7zM7 12a1 1 0 000 2h10a1 1 0 000-2H7z"/>
        </svg>
      </button>

      <button
        onClick={() => handleFormat('numberedList')}
        className={buttonClass('numberedList')}
        disabled={disabled}
        title="Numbered List"
      >
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path d="M3 4h1v3H3V4zm0 5h1v3H3V9zm0 5h1v3H3v-3zM7 4h10v2H7V4zm0 5h10v2H7V9zm0 5h10v2H7v-2z"/>
        </svg>
      </button>

      <div className="w-px h-6 bg-gray-300" />

      {/* Table */}
      <div className="relative">
        <button
          onClick={() => !disabled && setShowTableMenu(!showTableMenu)}
          className={buttonClass('table')}
          disabled={disabled}
          title="Insert Table"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path d="M3 3h14a1 1 0 011 1v12a1 1 0 01-1 1H3a1 1 0 01-1-1V4a1 1 0 011-1zm1 2v2h12V5H4zm0 4v2h4V9H4zm6 0v2h6V9h-6zm-6 4v2h4v-2H4zm6 0v2h6v-2h-6z"/>
          </svg>
        </button>

        {showTableMenu && !disabled && (
          <div className="absolute top-full left-0 mt-1 w-56 bg-white rounded-lg shadow-lg border border-gray-200 z-10 p-3">
            <p className="text-sm font-medium text-gray-700 mb-2">Insert Table</p>
            <div className="space-y-2">
              <button
                onClick={() => handleFormat('table', { rows: 2, cols: 2 })}
                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 rounded"
              >
                2×2 Table
              </button>
              <button
                onClick={() => handleFormat('table', { rows: 3, cols: 3 })}
                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 rounded"
              >
                3×3 Table
              </button>
              <button
                onClick={() => handleFormat('table', { rows: 4, cols: 4 })}
                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 rounded"
              >
                4×4 Table
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Callout */}
      <div className="relative">
        <button
          onClick={() => !disabled && setShowCalloutMenu(!showCalloutMenu)}
          className={buttonClass('callout')}
          disabled={disabled}
          title="Insert Callout"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd"/>
          </svg>
        </button>

        {showCalloutMenu && !disabled && (
          <div className="absolute top-full left-0 mt-1 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
            <button
              onClick={() => handleFormat('callout', { type: 'info' })}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 first:rounded-t-lg flex items-center space-x-2"
            >
              <div className="w-3 h-3 rounded-full bg-blue-500" />
              <span className="text-sm">Info</span>
            </button>
            <button
              onClick={() => handleFormat('callout', { type: 'success' })}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-2"
            >
              <div className="w-3 h-3 rounded-full bg-green-500" />
              <span className="text-sm">Success</span>
            </button>
            <button
              onClick={() => handleFormat('callout', { type: 'warning' })}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 flex items-center space-x-2"
            >
              <div className="w-3 h-3 rounded-full bg-yellow-500" />
              <span className="text-sm">Warning</span>
            </button>
            <button
              onClick={() => handleFormat('callout', { type: 'error' })}
              className="w-full px-4 py-2 text-left hover:bg-gray-50 last:rounded-b-lg flex items-center space-x-2"
            >
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <span className="text-sm">Error</span>
            </button>
          </div>
        )}
      </div>

      {/* Code Block */}
      <button
        onClick={() => handleFormat('codeBlock')}
        className={buttonClass('codeBlock')}
        disabled={disabled}
        title="Code Block"
      >
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd"/>
        </svg>
      </button>

      {/* Mermaid Diagram */}
      <div className="relative">
        <button
          onClick={() => !disabled && setShowMermaidMenu(!showMermaidMenu)}
          className={buttonClass('mermaidDiagram')}
          disabled={disabled}
          title="Insert Mermaid Diagram"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zM3 10a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H4a1 1 0 01-1-1v-6zM14 9a1 1 0 00-1 1v6a1 1 0 001 1h2a1 1 0 001-1v-6a1 1 0 00-1-1h-2z"/>
          </svg>
        </button>

        {showMermaidMenu && !disabled && (
          <div className="absolute top-full left-0 mt-1 w-56 bg-white rounded-lg shadow-lg border border-gray-200 z-10 p-3">
            <p className="text-sm font-medium text-gray-700 mb-2">Diagram Type</p>
            <div className="space-y-1">
              <button
                onClick={() => handleFormat('mermaidDiagram', { type: 'flowchart' })}
                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 rounded"
              >
                Flowchart
              </button>
              <button
                onClick={() => handleFormat('mermaidDiagram', { type: 'sequence' })}
                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 rounded"
              >
                Sequence Diagram
              </button>
              <button
                onClick={() => handleFormat('mermaidDiagram', { type: 'gantt' })}
                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 rounded"
              >
                Gantt Chart
              </button>
              <button
                onClick={() => handleFormat('mermaidDiagram', { type: 'class' })}
                className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 rounded"
              >
                Class Diagram
              </button>
            </div>
          </div>
        )}
      </div>

      {!compact && (
        <>
          <div className="w-px h-6 bg-gray-300" />

          {/* Additional Formatting */}
          <button
            onClick={() => handleFormat('link')}
            className={buttonClass('link')}
            disabled={disabled}
            title="Insert Link"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M12.586 4.586a2 2 0 112.828 2.828l-3 3a2 2 0 01-2.828 0 1 1 0 00-1.414 1.414 4 4 0 005.656 0l3-3a4 4 0 00-5.656-5.656l-1.5 1.5a1 1 0 101.414 1.414l1.5-1.5zm-5 5a2 2 0 012.828 0 1 1 0 101.414-1.414 4 4 0 00-5.656 0l-3 3a4 4 0 105.656 5.656l1.5-1.5a1 1 0 10-1.414-1.414l-1.5 1.5a2 2 0 11-2.828-2.828l3-3z" clipRule="evenodd"/>
            </svg>
          </button>

          <button
            onClick={() => handleFormat('quote')}
            className={buttonClass('quote')}
            disabled={disabled}
            title="Quote"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zM6.293 6.707a1 1 0 010-1.414l3-3a1 1 0 011.414 0l3 3a1 1 0 01-1.414 1.414L11 5.414V13a1 1 0 11-2 0V5.414L7.707 6.707a1 1 0 01-1.414 0z" clipRule="evenodd"/>
            </svg>
          </button>

          <button
            onClick={() => handleFormat('divider')}
            className={buttonClass('divider')}
            disabled={disabled}
            title="Horizontal Divider"
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
              <path d="M3 10h14v2H3v-2z"/>
            </svg>
          </button>
        </>
      )}
    </div>
  );
}

export default FormattingToolbar;
