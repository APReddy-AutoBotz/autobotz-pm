/**
 * RichTextDocumentEditor Component
 * Enhanced document editor with formatting toolbar and rich text features
 * Implements Requirement 5.3 - Complete rich text editing with H1-H4, lists, tables, callouts, code blocks, and Mermaid diagrams
 */

import React, { useState, useCallback, useEffect } from 'react';
import { FormattingToolbar, FormattingAction } from './FormattingToolbar';
import { MermaidDiagram, MermaidTemplates } from './MermaidDiagram';
import { Callout, CalloutType } from './Callout';
import { DocumentSection } from './DocumentEditor';
import { FormattingValidator, FormattingValidationResult } from '../utils/formattingValidator';

export interface RichTextSection extends DocumentSection {
  calloutType?: CalloutType;
  mermaidCode?: string;
}

export interface RichTextDocumentEditorProps {
  documentId: string;
  title: string;
  sections: RichTextSection[];
  onDocumentChange?: (sections: RichTextSection[]) => void;
  onTitleChange?: (title: string) => void;
  showValidation?: boolean;
  autoValidate?: boolean;
  className?: string;
}

export function RichTextDocumentEditor({
  documentId,
  title: initialTitle,
  sections: initialSections,
  onDocumentChange,
  onTitleChange,
  showValidation = true,
  autoValidate = true,
  className = '',
}: RichTextDocumentEditorProps) {
  const [title, setTitle] = useState(initialTitle);
  const [sections, setSections] = useState<RichTextSection[]>(initialSections);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [validationResult, setValidationResult] = useState<FormattingValidationResult | null>(null);
  const [showValidationPanel, setShowValidationPanel] = useState(false);

  // Validate formatting when sections change
  useEffect(() => {
    if (autoValidate && sections.length > 0) {
      const validator = new FormattingValidator(sections);
      const result = validator.validate();
      setValidationResult(result);
    }
  }, [sections, autoValidate]);

  // Handle title change
  const handleTitleChange = useCallback((newTitle: string) => {
    setTitle(newTitle);
    onTitleChange?.(newTitle);
  }, [onTitleChange]);

  // Handle section content change
  const handleSectionChange = useCallback((sectionId: string, newContent: string) => {
    setSections(prev => {
      const updated = prev.map(section =>
        section.id === sectionId ? { ...section, content: newContent } : section
      );
      onDocumentChange?.(updated);
      return updated;
    });
  }, [onDocumentChange]);

  // Handle formatting actions
  const handleFormat = useCallback((action: FormattingAction, value?: any) => {
    const newSection: RichTextSection = {
      id: `section-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: 'paragraph',
      content: '',
    };

    switch (action) {
      case 'heading1':
        newSection.type = 'heading';
        newSection.level = 1;
        newSection.content = 'Heading 1';
        break;
      case 'heading2':
        newSection.type = 'heading';
        newSection.level = 2;
        newSection.content = 'Heading 2';
        break;
      case 'heading3':
        newSection.type = 'heading';
        newSection.level = 3;
        newSection.content = 'Heading 3';
        break;
      case 'heading4':
        newSection.type = 'heading';
        newSection.level = 4;
        newSection.content = 'Heading 4';
        break;
      case 'bulletList':
        newSection.type = 'list';
        newSection.items = ['Item 1', 'Item 2', 'Item 3'];
        break;
      case 'numberedList':
        newSection.type = 'list';
        newSection.items = ['First item', 'Second item', 'Third item'];
        newSection.metadata = { ordered: true };
        break;
      case 'table':
        newSection.type = 'table';
        const { rows = 2, cols = 2 } = value || {};
        newSection.rows = Array(rows).fill(null).map((_, i) =>
          Array(cols).fill(null).map((_, j) => 
            i === 0 ? `Header ${j + 1}` : `Cell ${i}-${j + 1}`
          )
        );
        break;
      case 'callout':
        newSection.type = 'paragraph';
        newSection.calloutType = value?.type || 'info';
        newSection.content = 'Callout content...';
        newSection.metadata = { isCallout: true };
        break;
      case 'codeBlock':
        newSection.type = 'code';
        newSection.content = '// Your code here\n';
        break;
      case 'mermaidDiagram':
        newSection.type = 'paragraph';
        newSection.metadata = { type: 'mermaid' };
        newSection.mermaidCode = MermaidTemplates[value?.type as keyof typeof MermaidTemplates] || MermaidTemplates.flowchart;
        break;
      case 'divider':
        newSection.type = 'paragraph';
        newSection.metadata = { type: 'divider' };
        newSection.content = '---';
        break;
      default:
        newSection.content = 'New content';
    }

    // Insert after active section or at the end
    setSections(prev => {
      if (activeSection) {
        const index = prev.findIndex(s => s.id === activeSection);
        const updated = [...prev];
        updated.splice(index + 1, 0, newSection);
        return updated;
      }
      return [...prev, newSection];
    });

    setActiveSection(newSection.id);
  }, [activeSection]);

  // Remove section
  const removeSection = useCallback((sectionId: string) => {
    setSections(prev => {
      const updated = prev.filter(s => s.id !== sectionId);
      onDocumentChange?.(updated);
      return updated;
    });
  }, [onDocumentChange]);

  // Render section based on type
  const renderSection = (section: RichTextSection) => {
    const isActive = activeSection === section.id;

    // Mermaid diagram
    if (section.metadata?.type === 'mermaid' && section.mermaidCode) {
      return (
        <div
          key={section.id}
          className={`mb-6 p-4 rounded-lg border-2 transition-colors ${
            isActive ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-white'
          }`}
          onClick={() => setActiveSection(section.id)}
        >
          <MermaidDiagram
            code={section.mermaidCode}
            onCodeChange={(code) => {
              setSections(prev => prev.map(s =>
                s.id === section.id ? { ...s, mermaidCode: code } : s
              ));
            }}
            editable={true}
          />
          {renderSectionControls(section.id)}
        </div>
      );
    }

    // Divider
    if (section.metadata?.type === 'divider') {
      return (
        <div
          key={section.id}
          className={`mb-6 p-4 rounded-lg border-2 transition-colors ${
            isActive ? 'border-blue-400 bg-blue-50' : 'border-transparent'
          }`}
          onClick={() => setActiveSection(section.id)}
        >
          <hr className="border-t-2 border-gray-300" />
          {renderSectionControls(section.id)}
        </div>
      );
    }

    // Callout
    if (section.metadata?.isCallout && section.calloutType) {
      return (
        <div
          key={section.id}
          className={`mb-6 rounded-lg border-2 transition-colors ${
            isActive ? 'border-blue-400' : 'border-transparent'
          }`}
          onClick={() => setActiveSection(section.id)}
        >
          <Callout type={section.calloutType}>
            <div
              contentEditable={true}
              suppressContentEditableWarning={true}
              onBlur={(e) => handleSectionChange(section.id, e.currentTarget.textContent || '')}
              className="focus:outline-none"
            >
              {section.content}
            </div>
          </Callout>
          {renderSectionControls(section.id)}
        </div>
      );
    }

    // Heading
    if (section.type === 'heading') {
      const HeadingTag = `h${section.level || 2}` as keyof JSX.IntrinsicElements;
      return (
        <div
          key={section.id}
          className={`mb-6 p-2 rounded-lg border-2 transition-colors ${
            isActive ? 'border-blue-400 bg-blue-50' : 'border-transparent'
          }`}
          onClick={() => setActiveSection(section.id)}
        >
          <HeadingTag
            className={`font-bold ${
              section.level === 1 ? 'text-3xl' :
              section.level === 2 ? 'text-2xl' :
              section.level === 3 ? 'text-xl' :
              'text-lg'
            } focus:outline-none`}
            contentEditable={true}
            suppressContentEditableWarning={true}
            onBlur={(e) => handleSectionChange(section.id, e.currentTarget.textContent || '')}
          >
            {section.content || 'Heading'}
          </HeadingTag>
          {renderSectionControls(section.id)}
        </div>
      );
    }

    // Paragraph
    if (section.type === 'paragraph') {
      return (
        <div
          key={section.id}
          className={`mb-6 p-4 rounded-lg border-2 transition-colors ${
            isActive ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-white'
          }`}
          onClick={() => setActiveSection(section.id)}
        >
          <div
            className="prose max-w-none min-h-[2rem] focus:outline-none"
            contentEditable={true}
            suppressContentEditableWarning={true}
            onBlur={(e) => handleSectionChange(section.id, e.currentTarget.textContent || '')}
            dangerouslySetInnerHTML={{ __html: section.content || 'Start typing...' }}
          />
          {renderSectionControls(section.id)}
        </div>
      );
    }

    // List
    if (section.type === 'list') {
      const ListTag = section.metadata?.ordered ? 'ol' : 'ul';
      const listClass = section.metadata?.ordered ? 'list-decimal' : 'list-disc';
      
      return (
        <div
          key={section.id}
          className={`mb-6 p-4 rounded-lg border-2 transition-colors ${
            isActive ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-white'
          }`}
          onClick={() => setActiveSection(section.id)}
        >
          <ListTag className={`${listClass} list-inside space-y-1`}>
            {(section.items || []).map((item, index) => (
              <li
                key={index}
                className="focus:outline-none"
                contentEditable={true}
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
          </ListTag>
          {renderSectionControls(section.id)}
        </div>
      );
    }

    // Table
    if (section.type === 'table') {
      return (
        <div
          key={section.id}
          className={`mb-6 p-4 rounded-lg border-2 transition-colors overflow-x-auto ${
            isActive ? 'border-blue-400 bg-blue-50' : 'border-gray-200 bg-white'
          }`}
          onClick={() => setActiveSection(section.id)}
        >
          <table className="min-w-full border-collapse border border-gray-300">
            <tbody>
              {(section.rows || []).map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className="border border-gray-300 p-2 min-w-[100px] focus:outline-none focus:bg-blue-50"
                      contentEditable={true}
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
          {renderSectionControls(section.id)}
        </div>
      );
    }

    // Code block
    if (section.type === 'code') {
      return (
        <div
          key={section.id}
          className={`mb-6 rounded-lg border-2 transition-colors ${
            isActive ? 'border-blue-400' : 'border-gray-200'
          }`}
          onClick={() => setActiveSection(section.id)}
        >
          <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto">
            <code
              className="focus:outline-none"
              contentEditable={true}
              suppressContentEditableWarning={true}
              onBlur={(e) => handleSectionChange(section.id, e.currentTarget.textContent || '')}
            >
              {section.content || '// Code here'}
            </code>
          </pre>
          {renderSectionControls(section.id)}
        </div>
      );
    }

    return null;
  };

  // Render section controls
  const renderSectionControls = (sectionId: string) => (
    <div className="flex justify-end mt-2 pt-2 border-t border-gray-200">
      <button
        onClick={(e) => {
          e.stopPropagation();
          removeSection(sectionId);
        }}
        className="text-xs text-red-600 hover:text-red-800 px-2 py-1 rounded hover:bg-red-50"
      >
        Remove
      </button>
    </div>
  );

  // Render validation panel
  const renderValidationPanel = () => {
    if (!showValidation || !validationResult) return null;

    const { score, issues, summary } = validationResult;
    const scoreColor = score >= 80 ? 'text-green-600' : score >= 60 ? 'text-yellow-600' : 'text-red-600';

    return (
      <div className="w-80 bg-gray-50 border-l border-gray-200 overflow-y-auto">
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Formatting Quality</h3>
            <button
              onClick={() => setShowValidationPanel(!showValidationPanel)}
              className="text-gray-500 hover:text-gray-700"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"/>
              </svg>
            </button>
          </div>

          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600">Score</span>
              <span className={`text-2xl font-bold ${scoreColor}`}>{score}/100</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full ${
                  score >= 80 ? 'bg-green-600' : score >= 60 ? 'bg-yellow-600' : 'bg-red-600'
                }`}
                style={{ width: `${score}%` }}
              />
            </div>
          </div>

          <div className="mb-6">
            <h4 className="text-sm font-medium text-gray-700 mb-2">Summary</h4>
            <div className="space-y-1 text-sm text-gray-600">
              <div className="flex justify-between">
                <span>Total Sections:</span>
                <span className="font-medium">{summary.totalSections}</span>
              </div>
              <div className="flex justify-between">
                <span>Headings:</span>
                <span className="font-medium">{summary.headingCount}</span>
              </div>
              <div className="flex justify-between">
                <span>Paragraphs:</span>
                <span className="font-medium">{summary.paragraphCount}</span>
              </div>
              <div className="flex justify-between">
                <span>Lists:</span>
                <span className="font-medium">{summary.listCount}</span>
              </div>
              <div className="flex justify-between">
                <span>Tables:</span>
                <span className="font-medium">{summary.tableCount}</span>
              </div>
              <div className="flex justify-between">
                <span>Code Blocks:</span>
                <span className="font-medium">{summary.codeBlockCount}</span>
              </div>
            </div>
          </div>

          {issues.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-2">Issues ({issues.length})</h4>
              <div className="space-y-2">
                {issues.map((issue, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded-lg text-sm ${
                      issue.type === 'error' ? 'bg-red-50 border border-red-200' :
                      issue.type === 'warning' ? 'bg-yellow-50 border border-yellow-200' :
                      'bg-blue-50 border border-blue-200'
                    }`}
                  >
                    <div className="flex items-start space-x-2">
                      <span className={`flex-shrink-0 ${
                        issue.type === 'error' ? 'text-red-600' :
                        issue.type === 'warning' ? 'text-yellow-600' :
                        'text-blue-600'
                      }`}>
                        {issue.type === 'error' ? '⚠️' : issue.type === 'warning' ? '⚡' : 'ℹ️'}
                      </span>
                      <div className="flex-1">
                        <p className="font-medium mb-1">{issue.message}</p>
                        {issue.suggestion && (
                          <p className="text-xs text-gray-600">{issue.suggestion}</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={`flex h-full bg-gray-100 ${className}`}>
      <div className="flex-1 flex flex-col">
        {/* Formatting Toolbar */}
        <div className="bg-white border-b border-gray-200 p-4">
          <FormattingToolbar
            onFormat={handleFormat}
            activeFormats={new Set()}
          />
        </div>

        {/* Document Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-4xl mx-auto p-8">
            {/* Title */}
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              className="w-full text-4xl font-bold border-none outline-none bg-transparent mb-8 focus:ring-2 focus:ring-blue-300 rounded px-2"
              placeholder="Document Title"
            />

            {/* Sections */}
            {sections.map(renderSection)}

            {sections.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                <p className="mb-4">No content yet. Use the toolbar above to add content.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Validation Panel */}
      {showValidationPanel && renderValidationPanel()}

      {/* Validation Toggle Button */}
      {showValidation && !showValidationPanel && validationResult && (
        <button
          onClick={() => setShowValidationPanel(true)}
          className="fixed bottom-4 right-4 bg-white border-2 border-gray-300 rounded-full p-3 shadow-lg hover:shadow-xl transition-shadow"
          title="Show validation"
        >
          <div className="flex items-center space-x-2">
            <span className={`text-lg font-bold ${
              validationResult.score >= 80 ? 'text-green-600' :
              validationResult.score >= 60 ? 'text-yellow-600' :
              'text-red-600'
            }`}>
              {validationResult.score}
            </span>
            <svg className="w-5 h-5 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd"/>
            </svg>
          </div>
        </button>
      )}
    </div>
  );
}

export default RichTextDocumentEditor;
