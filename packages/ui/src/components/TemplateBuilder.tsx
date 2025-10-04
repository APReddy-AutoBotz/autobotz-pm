/**
 * TemplateBuilder Component
 * Visual template designer with branding controls
 */

import React, { useState, useRef, useCallback } from 'react';
import { useTheme, useThemeStyles, documentColors, type DocumentType } from '../theme';

export interface TemplateSection {
  id: string;
  type: 'header' | 'paragraph' | 'list' | 'table' | 'image' | 'divider' | 'signature';
  title: string;
  content: string;
  required: boolean;
  placeholder?: string;
  options?: {
    level?: number; // For headers
    listType?: 'bullet' | 'numbered';
    columns?: string[]; // For tables
    imageSize?: 'small' | 'medium' | 'large';
  };
  styling?: {
    fontSize?: string;
    fontWeight?: string;
    color?: string;
    backgroundColor?: string;
    padding?: string;
    margin?: string;
  };
}

export interface BrandingConfig {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  logo?: string;
  companyName: string;
  fontFamily: string;
  headerStyle: 'modern' | 'classic' | 'minimal';
  colorScheme: 'light' | 'dark' | 'auto';
}

export interface DocumentTemplate {
  id: string;
  name: string;
  description: string;
  type: DocumentType;
  category: 'business' | 'technical' | 'process' | 'custom';
  sections: TemplateSection[];
  branding: BrandingConfig;
  isPublic: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface TemplateBuilderProps {
  template?: DocumentTemplate;
  availableTemplates?: DocumentTemplate[];
  onSave?: (template: DocumentTemplate) => void;
  onPreview?: (template: DocumentTemplate) => void;
  onPublish?: (template: DocumentTemplate) => void;
  onDelete?: (templateId: string) => void;
  className?: string;
}

const defaultBranding: BrandingConfig = {
  primaryColor: '#1B365D',
  secondaryColor: '#4A90E2',
  accentColor: '#FF8C42',
  companyName: 'Your Company',
  fontFamily: 'Inter, sans-serif',
  headerStyle: 'modern',
  colorScheme: 'light',
};

const sectionTypes = [
  { type: 'header', label: 'Header', icon: '📝' },
  { type: 'paragraph', label: 'Paragraph', icon: '📄' },
  { type: 'list', label: 'List', icon: '📋' },
  { type: 'table', label: 'Table', icon: '📊' },
  { type: 'image', label: 'Image', icon: '🖼️' },
  { type: 'divider', label: 'Divider', icon: '➖' },
  { type: 'signature', label: 'Signature', icon: '✍️' },
] as const;

export function TemplateBuilder({
  template,
  availableTemplates = [],
  onSave,
  onPreview,
  onPublish,
  onDelete,
  className = '',
}: TemplateBuilderProps) {
  const { config } = useTheme();
  const styles = useThemeStyles();

  const [currentTemplate, setCurrentTemplate] = useState<DocumentTemplate>(
    template || {
      id: `template-${Date.now()}`,
      name: 'New Template',
      description: '',
      type: 'PDD',
      category: 'custom',
      sections: [],
      branding: defaultBranding,
      isPublic: false,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    }
  );

  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [showBrandingPanel, setShowBrandingPanel] = useState(false);
  const [showTemplateLibrary, setShowTemplateLibrary] = useState(false);
  const [draggedSection, setDraggedSection] = useState<TemplateSection | null>(null);

  const previewRef = useRef<HTMLDivElement>(null);

  const updateTemplate = useCallback((updates: Partial<DocumentTemplate>) => {
    setCurrentTemplate(prev => ({
      ...prev,
      ...updates,
      updatedAt: new Date(),
    }));
  }, []);

  const updateSection = useCallback((sectionId: string, updates: Partial<TemplateSection>) => {
    setCurrentTemplate(prev => ({
      ...prev,
      sections: prev.sections.map(section =>
        section.id === sectionId ? { ...section, ...updates } : section
      ),
      updatedAt: new Date(),
    }));
  }, []);

  const addSection = useCallback((type: TemplateSection['type'], afterId?: string) => {
    const newSection: TemplateSection = {
      id: `section-${Date.now()}`,
      type,
      title: `New ${type.charAt(0).toUpperCase() + type.slice(1)}`,
      content: '',
      required: false,
      placeholder: `Enter ${type} content...`,
      options: type === 'header' ? { level: 2 } : 
               type === 'list' ? { listType: 'bullet' } :
               type === 'table' ? { columns: ['Column 1', 'Column 2'] } :
               type === 'image' ? { imageSize: 'medium' } : undefined,
    };

    setCurrentTemplate(prev => {
      const sections = [...prev.sections];
      if (afterId) {
        const index = sections.findIndex(s => s.id === afterId);
        sections.splice(index + 1, 0, newSection);
      } else {
        sections.push(newSection);
      }
      return {
        ...prev,
        sections,
        updatedAt: new Date(),
      };
    });

    setActiveSection(newSection.id);
  }, []);

  const removeSection = useCallback((sectionId: string) => {
    setCurrentTemplate(prev => ({
      ...prev,
      sections: prev.sections.filter(s => s.id !== sectionId),
      updatedAt: new Date(),
    }));
    
    if (activeSection === sectionId) {
      setActiveSection(null);
    }
  }, [activeSection]);

  const moveSection = useCallback((sectionId: string, direction: 'up' | 'down') => {
    setCurrentTemplate(prev => {
      const sections = [...prev.sections];
      const index = sections.findIndex(s => s.id === sectionId);
      
      if (index === -1) return prev;
      
      const newIndex = direction === 'up' ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= sections.length) return prev;
      
      [sections[index], sections[newIndex]] = [sections[newIndex], sections[index]];
      
      return {
        ...prev,
        sections,
        updatedAt: new Date(),
      };
    });
  }, []);

  const duplicateSection = useCallback((sectionId: string) => {
    const section = currentTemplate.sections.find(s => s.id === sectionId);
    if (!section) return;

    const duplicatedSection: TemplateSection = {
      ...section,
      id: `section-${Date.now()}`,
      title: `${section.title} (Copy)`,
    };

    setCurrentTemplate(prev => {
      const sections = [...prev.sections];
      const index = sections.findIndex(s => s.id === sectionId);
      sections.splice(index + 1, 0, duplicatedSection);
      return {
        ...prev,
        sections,
        updatedAt: new Date(),
      };
    });
  }, [currentTemplate.sections]);

  const handleSave = useCallback(() => {
    onSave?.(currentTemplate);
  }, [currentTemplate, onSave]);

  const handlePreview = useCallback(() => {
    onPreview?.(currentTemplate);
  }, [currentTemplate, onPreview]);

  const handlePublish = useCallback(() => {
    const publishedTemplate = {
      ...currentTemplate,
      isPublic: true,
      version: currentTemplate.version + 1,
    };
    setCurrentTemplate(publishedTemplate);
    onPublish?.(publishedTemplate);
  }, [currentTemplate, onPublish]);

  const loadTemplate = useCallback((templateToLoad: DocumentTemplate) => {
    setCurrentTemplate({
      ...templateToLoad,
      id: `template-${Date.now()}`,
      name: `${templateToLoad.name} (Copy)`,
      isPublic: false,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    setShowTemplateLibrary(false);
  }, []);

  const renderSectionEditor = (section: TemplateSection) => {
    const isActive = activeSection === section.id;

    return (
      <div
        key={section.id}
        className={`
          border-2 rounded-lg p-4 mb-4 cursor-pointer transition-all duration-200
          ${isActive ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'}
        `}
        onClick={() => setActiveSection(section.id)}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <span className="text-lg">
              {sectionTypes.find(t => t.type === section.type)?.icon}
            </span>
            <input
              type="text"
              value={section.title}
              onChange={(e) => updateSection(section.id, { title: e.target.value })}
              className="font-medium text-gray-900 bg-transparent border-none outline-none"
              placeholder="Section title"
            />
            {section.required && (
              <span className="text-red-500 text-sm">*</span>
            )}
          </div>

          <div className="flex items-center space-x-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                moveSection(section.id, 'up');
              }}
              className="p-1 text-gray-400 hover:text-gray-600 rounded"
              title="Move Up"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z"/>
              </svg>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                moveSection(section.id, 'down');
              }}
              className="p-1 text-gray-400 hover:text-gray-600 rounded"
              title="Move Down"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"/>
              </svg>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                duplicateSection(section.id);
              }}
              className="p-1 text-gray-400 hover:text-gray-600 rounded"
              title="Duplicate"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z"/>
                <path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z"/>
              </svg>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                removeSection(section.id);
              }}
              className="p-1 text-red-400 hover:text-red-600 rounded"
              title="Delete"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Section Content Editor */}
        <div className="space-y-3">
          <textarea
            value={section.content}
            onChange={(e) => updateSection(section.id, { content: e.target.value })}
            placeholder={section.placeholder}
            className="w-full p-2 border border-gray-300 rounded resize-none"
            rows={3}
          />

          {/* Section Options */}
          {section.type === 'header' && (
            <div className="flex items-center space-x-4">
              <label className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">Level:</span>
                <select
                  value={section.options?.level || 2}
                  onChange={(e) => updateSection(section.id, {
                    options: { ...section.options, level: parseInt(e.target.value) }
                  })}
                  className="border border-gray-300 rounded px-2 py-1 text-sm"
                >
                  <option value={1}>H1</option>
                  <option value={2}>H2</option>
                  <option value={3}>H3</option>
                  <option value={4}>H4</option>
                </select>
              </label>
            </div>
          )}

          {section.type === 'list' && (
            <div className="flex items-center space-x-4">
              <label className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">Type:</span>
                <select
                  value={section.options?.listType || 'bullet'}
                  onChange={(e) => updateSection(section.id, {
                    options: { ...section.options, listType: e.target.value as 'bullet' | 'numbered' }
                  })}
                  className="border border-gray-300 rounded px-2 py-1 text-sm"
                >
                  <option value="bullet">Bullet</option>
                  <option value="numbered">Numbered</option>
                </select>
              </label>
            </div>
          )}

          {section.type === 'image' && (
            <div className="flex items-center space-x-4">
              <label className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">Size:</span>
                <select
                  value={section.options?.imageSize || 'medium'}
                  onChange={(e) => updateSection(section.id, {
                    options: { ...section.options, imageSize: e.target.value as 'small' | 'medium' | 'large' }
                  })}
                  className="border border-gray-300 rounded px-2 py-1 text-sm"
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </label>
            </div>
          )}

          <div className="flex items-center space-x-4">
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={section.required}
                onChange={(e) => updateSection(section.id, { required: e.target.checked })}
                className="rounded"
              />
              <span className="text-sm text-gray-600">Required field</span>
            </label>
          </div>
        </div>
      </div>
    );
  };

  const renderBrandingPanel = () => {
    if (!showBrandingPanel) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between p-6 border-b border-gray-200">
            <h2 className="text-xl font-semibold text-gray-900">Branding Settings</h2>
            <button
              onClick={() => setShowBrandingPanel(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"/>
              </svg>
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Company Information */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Company Information</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={currentTemplate.branding.companyName}
                    onChange={(e) => updateTemplate({
                      branding: { ...currentTemplate.branding, companyName: e.target.value }
                    })}
                    className="input-base"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Logo URL
                  </label>
                  <input
                    type="url"
                    value={currentTemplate.branding.logo || ''}
                    onChange={(e) => updateTemplate({
                      branding: { ...currentTemplate.branding, logo: e.target.value }
                    })}
                    className="input-base"
                    placeholder="https://example.com/logo.png"
                  />
                </div>
              </div>
            </div>

            {/* Color Scheme */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Color Scheme</h3>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Primary Color
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      value={currentTemplate.branding.primaryColor}
                      onChange={(e) => updateTemplate({
                        branding: { ...currentTemplate.branding, primaryColor: e.target.value }
                      })}
                      className="w-12 h-8 rounded border border-gray-300"
                    />
                    <input
                      type="text"
                      value={currentTemplate.branding.primaryColor}
                      onChange={(e) => updateTemplate({
                        branding: { ...currentTemplate.branding, primaryColor: e.target.value }
                      })}
                      className="flex-1 input-base"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Secondary Color
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      value={currentTemplate.branding.secondaryColor}
                      onChange={(e) => updateTemplate({
                        branding: { ...currentTemplate.branding, secondaryColor: e.target.value }
                      })}
                      className="w-12 h-8 rounded border border-gray-300"
                    />
                    <input
                      type="text"
                      value={currentTemplate.branding.secondaryColor}
                      onChange={(e) => updateTemplate({
                        branding: { ...currentTemplate.branding, secondaryColor: e.target.value }
                      })}
                      className="flex-1 input-base"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Accent Color
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      value={currentTemplate.branding.accentColor}
                      onChange={(e) => updateTemplate({
                        branding: { ...currentTemplate.branding, accentColor: e.target.value }
                      })}
                      className="w-12 h-8 rounded border border-gray-300"
                    />
                    <input
                      type="text"
                      value={currentTemplate.branding.accentColor}
                      onChange={(e) => updateTemplate({
                        branding: { ...currentTemplate.branding, accentColor: e.target.value }
                      })}
                      className="flex-1 input-base"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Typography */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Typography</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Font Family
                  </label>
                  <select
                    value={currentTemplate.branding.fontFamily}
                    onChange={(e) => updateTemplate({
                      branding: { ...currentTemplate.branding, fontFamily: e.target.value }
                    })}
                    className="input-base"
                  >
                    <option value="Inter, sans-serif">Inter</option>
                    <option value="Roboto, sans-serif">Roboto</option>
                    <option value="Open Sans, sans-serif">Open Sans</option>
                    <option value="Lato, sans-serif">Lato</option>
                    <option value="Montserrat, sans-serif">Montserrat</option>
                    <option value="Georgia, serif">Georgia</option>
                    <option value="Times New Roman, serif">Times New Roman</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Header Style
                  </label>
                  <select
                    value={currentTemplate.branding.headerStyle}
                    onChange={(e) => updateTemplate({
                      branding: { ...currentTemplate.branding, headerStyle: e.target.value as 'modern' | 'classic' | 'minimal' }
                    })}
                    className="input-base"
                  >
                    <option value="modern">Modern</option>
                    <option value="classic">Classic</option>
                    <option value="minimal">Minimal</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Quick Presets */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Presets</h3>
              <div className="grid grid-cols-3 gap-3">
                {Object.entries(documentColors).map(([type, colors]) => (
                  <button
                    key={type}
                    onClick={() => updateTemplate({
                      branding: {
                        ...currentTemplate.branding,
                        primaryColor: colors.primary,
                        secondaryColor: colors.secondary,
                        accentColor: colors.accent,
                      }
                    })}
                    className="p-3 border border-gray-200 rounded-lg hover:border-gray-300 transition-colors"
                  >
                    <div className="flex items-center space-x-2 mb-2">
                      <div
                        className="w-4 h-4 rounded-full"
                        style={{ backgroundColor: colors.primary }}
                      />
                      <span className="text-sm font-medium">{type}</span>
                    </div>
                    <div className="flex space-x-1">
                      <div
                        className="w-3 h-3 rounded"
                        style={{ backgroundColor: colors.primary }}
                      />
                      <div
                        className="w-3 h-3 rounded"
                        style={{ backgroundColor: colors.secondary }}
                      />
                      <div
                        className="w-3 h-3 rounded"
                        style={{ backgroundColor: colors.accent }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-3 p-6 border-t border-gray-200">
            <button
              onClick={() => setShowBrandingPanel(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              onClick={() => setShowBrandingPanel(false)}
              className="btn-primary"
            >
              Apply Branding
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className={`h-full flex ${className}`}>
      {/* Left Panel - Template Editor */}
      <div className="w-1/2 border-r border-gray-200 flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 bg-white">
          <div className="flex items-center justify-between mb-4">
            <div>
              <input
                type="text"
                value={currentTemplate.name}
                onChange={(e) => updateTemplate({ name: e.target.value })}
                className="text-xl font-semibold text-gray-900 bg-transparent border-none outline-none"
                placeholder="Template Name"
              />
              <div className="flex items-center space-x-4 mt-2">
                <select
                  value={currentTemplate.type}
                  onChange={(e) => updateTemplate({ type: e.target.value as DocumentType })}
                  className="text-sm border border-gray-300 rounded px-2 py-1"
                >
                  <option value="PDD">PDD - Process Definition</option>
                  <option value="BRD">BRD - Business Requirements</option>
                  <option value="PRD">PRD - Product Requirements</option>
                </select>
                <select
                  value={currentTemplate.category}
                  onChange={(e) => updateTemplate({ category: e.target.value as 'business' | 'technical' | 'process' | 'custom' })}
                  className="text-sm border border-gray-300 rounded px-2 py-1"
                >
                  <option value="business">Business</option>
                  <option value="technical">Technical</option>
                  <option value="process">Process</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => setShowTemplateLibrary(true)}
                className="btn-secondary text-sm"
              >
                Load Template
              </button>
              <button
                onClick={() => setShowBrandingPanel(true)}
                className="btn-secondary text-sm"
              >
                Branding
              </button>
            </div>
          </div>

          <textarea
            value={currentTemplate.description}
            onChange={(e) => updateTemplate({ description: e.target.value })}
            placeholder="Template description..."
            className="w-full p-2 border border-gray-300 rounded resize-none"
            rows={2}
          />
        </div>

        {/* Section Types Toolbar */}
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <div className="flex flex-wrap gap-2">
            {sectionTypes.map(({ type, label, icon }) => (
              <button
                key={type}
                onClick={() => addSection(type)}
                className="flex items-center space-x-2 px-3 py-2 bg-white border border-gray-300 rounded-lg hover:border-gray-400 transition-colors text-sm"
              >
                <span>{icon}</span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Sections Editor */}
        <div className="flex-1 overflow-y-auto p-6">
          {currentTemplate.sections.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <p className="mb-4">No sections yet. Add your first section above.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {currentTemplate.sections.map(renderSectionEditor)}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t border-gray-200 bg-white">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-500">
              {currentTemplate.sections.length} section{currentTemplate.sections.length !== 1 ? 's' : ''}
            </div>
            <div className="flex items-center space-x-3">
              <button onClick={handlePreview} className="btn-secondary">
                Preview
              </button>
              <button onClick={handleSave} className="btn-primary">
                Save Template
              </button>
              <button onClick={handlePublish} className="btn-accent">
                Publish
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel - Live Preview */}
      <div className="w-1/2 bg-gray-50 flex flex-col">
        <div className="p-6 border-b border-gray-200 bg-white">
          <h2 className="text-lg font-semibold text-gray-900">Live Preview</h2>
        </div>

        <div className="flex-1 overflow-y-auto p-8">
          <div
            ref={previewRef}
            className="bg-white rounded-lg shadow-sm p-8 max-w-4xl mx-auto"
            style={{
              fontFamily: currentTemplate.branding.fontFamily,
              color: currentTemplate.branding.primaryColor,
            }}
          >
            {/* Template Header */}
            <div className="mb-8 pb-6 border-b-2" style={{ borderColor: currentTemplate.branding.accentColor }}>
              <div className="flex items-center justify-between">
                <div>
                  {currentTemplate.branding.logo && (
                    <img
                      src={currentTemplate.branding.logo}
                      alt="Company Logo"
                      className="h-12 mb-4"
                    />
                  )}
                  <h1 className="text-3xl font-bold" style={{ color: currentTemplate.branding.primaryColor }}>
                    {currentTemplate.name}
                  </h1>
                  <p className="text-gray-600 mt-2">{currentTemplate.description}</p>
                </div>
                <div className="text-right text-sm text-gray-500">
                  <div>{currentTemplate.branding.companyName}</div>
                  <div>{new Date().toLocaleDateString()}</div>
                </div>
              </div>
            </div>

            {/* Template Sections */}
            {currentTemplate.sections.map(section => (
              <div key={section.id} className="mb-6">
                {section.type === 'header' && (
                  React.createElement(
                    `h${section.options?.level || 2}`,
                    {
                      className: `font-bold mb-3 ${
                        section.options?.level === 1 ? 'text-2xl' :
                        section.options?.level === 2 ? 'text-xl' :
                        section.options?.level === 3 ? 'text-lg' :
                        'text-base'
                      }`,
                      style: { color: currentTemplate.branding.primaryColor },
                    },
                    section.title
                  )
                )}

                {section.type === 'paragraph' && (
                  <div className="mb-4">
                    <h4 className="font-medium mb-2" style={{ color: currentTemplate.branding.secondaryColor }}>
                      {section.title}
                    </h4>
                    <p className="text-gray-700 leading-relaxed">
                      {section.content || section.placeholder}
                    </p>
                  </div>
                )}

                {section.type === 'list' && (
                  <div className="mb-4">
                    <h4 className="font-medium mb-2" style={{ color: currentTemplate.branding.secondaryColor }}>
                      {section.title}
                    </h4>
                    <div className="text-gray-700">
                      {section.content || section.placeholder}
                    </div>
                  </div>
                )}

                {section.type === 'table' && (
                  <div className="mb-4">
                    <h4 className="font-medium mb-2" style={{ color: currentTemplate.branding.secondaryColor }}>
                      {section.title}
                    </h4>
                    <div className="border border-gray-300 rounded">
                      <table className="w-full">
                        <thead style={{ backgroundColor: currentTemplate.branding.accentColor + '20' }}>
                          <tr>
                            {(section.options?.columns || ['Column 1', 'Column 2']).map((col, index) => (
                              <th key={index} className="p-3 text-left font-medium">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            {(section.options?.columns || ['Column 1', 'Column 2']).map((_, index) => (
                              <td key={index} className="p-3 border-t border-gray-200">
                                Sample data
                              </td>
                            ))}
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {section.type === 'divider' && (
                  <hr className="my-6" style={{ borderColor: currentTemplate.branding.accentColor }} />
                )}

                {section.type === 'signature' && (
                  <div className="mb-4">
                    <h4 className="font-medium mb-2" style={{ color: currentTemplate.branding.secondaryColor }}>
                      {section.title}
                    </h4>
                    <div className="border-t border-gray-300 pt-4 mt-8">
                      <div className="text-gray-700">
                        Signature: _________________________ Date: _____________
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Branding Panel Modal */}
      {renderBrandingPanel()}

      {/* Template Library Modal */}
      {showTemplateLibrary && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">Template Library</h2>
              <button
                onClick={() => setShowTemplateLibrary(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"/>
                </svg>
              </button>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {availableTemplates.map(template => (
                  <div
                    key={template.id}
                    className="border border-gray-200 rounded-lg p-4 hover:border-gray-300 cursor-pointer transition-colors"
                    onClick={() => loadTemplate(template)}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-medium text-gray-900">{template.name}</h3>
                      <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded">
                        {template.type}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                      {template.description}
                    </p>
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span>{template.sections.length} sections</span>
                      <span>{template.category}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TemplateBuilder;