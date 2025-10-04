import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Button, 
  Modal, 
  DataTable, 
  TemplateBuilder,
  Form,
  Drawer
} from '@autobotz-pm/ui';
import { ConfirmDialog } from '../components/ui';
import { PageHeader } from '../components/ui/PageHeader';
import { useApi } from '../hooks/useApi';

import type { 
  DocumentTemplate, 
  DocumentType,
  Organization 
} from '@autobotz-pm/types';

interface TemplateFormData {
  name: string;
  type: DocumentType;
  structure: any;
  styling: any;
  isDefault: boolean;
}

interface BrandingSettings {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  logoUrl?: string;
  fontFamily: string;
  headerStyle: string;
}

const DOCUMENT_TYPES: { value: DocumentType; label: string; description: string }[] = [
  { 
    value: 'PDD', 
    label: 'Process Definition Document', 
    description: 'For RPA and automation projects' 
  },
  { 
    value: 'BRD', 
    label: 'Business Requirements Document', 
    description: 'For traditional business projects' 
  },
  { 
    value: 'PRD', 
    label: 'Product Requirements Document', 
    description: 'For agentic and AI-powered projects' 
  },
  { 
    value: 'SRS', 
    label: 'Software Requirements Specification', 
    description: 'Technical software requirements' 
  },
  { 
    value: 'FRD', 
    label: 'Functional Requirements Document', 
    description: 'Detailed functional specifications' 
  },
  { 
    value: 'TRD', 
    label: 'Technical Requirements Document', 
    description: 'Technical implementation requirements' 
  }
];

const DEFAULT_BRANDING: BrandingSettings = {
  primaryColor: 'var(--brand-primary)',
  secondaryColor: 'var(--brand-secondary)',
  accentColor: 'var(--brand-accent)',
  fontFamily: 'Inter, sans-serif',
  headerStyle: 'modern'
};

export function TemplatesPage() {
  const navigate = useNavigate();
  const { api } = useApi();

  // State management
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showBrandingModal, setShowBrandingModal] = useState(false);
  const [showTemplateBuilder, setShowTemplateBuilder] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // Form states
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(null);
  const [templateForm, setTemplateForm] = useState<TemplateFormData>({
    name: '',
    type: 'PDD',
    structure: {},
    styling: DEFAULT_BRANDING,
    isDefault: false
  });
  const [brandingSettings, setBrandingSettings] = useState<BrandingSettings>(DEFAULT_BRANDING);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<DocumentType | 'all'>('all');

  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    variant?: 'danger' | 'warning' | 'default';
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  // Load initial data
  useEffect(() => {
    loadTemplates();
    loadOrganization();
    loadBrandingSettings();
  }, []);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const response = await api.get('/templates');
      setTemplates(response.data || []);
    } catch (err) {
      setError('Failed to load templates');
      console.error('Error loading templates:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadOrganization = async () => {
    try {
      const response = await api.get('/organizations/current');
      setOrganization(response.data);
    } catch (err) {
      console.error('Error loading organization:', err);
    }
  };

  const loadBrandingSettings = async () => {
    try {
      const response = await api.get('/branding');
      if (response.data) {
        setBrandingSettings(response.data);
      }
    } catch (err) {
      console.error('Error loading branding settings:', err);
    }
  };

  const handleCreateTemplate = async (formData: TemplateFormData) => {
    try {
      const response = await api.post('/templates', {
        name: formData.name,
        type: formData.type,
        structure: formData.structure,
        styling: formData.styling,
        isDefault: formData.isDefault
      });

      setTemplates(prev => [response.data, ...prev]);
      setShowCreateModal(false);
      resetForm();
    } catch (err) {
      setError('Failed to create template');
      console.error('Error creating template:', err);
    }
  };

  const handleUpdateTemplate = async (templateId: string, formData: Partial<TemplateFormData>) => {
    try {
      const response = await api.put(`/templates/${templateId}`, formData);
      
      setTemplates(prev => prev.map(t => 
        t.id === templateId ? response.data : t
      ));
      setShowEditModal(false);
      setSelectedTemplate(null);
      resetForm();
    } catch (err) {
      setError('Failed to update template');
      console.error('Error updating template:', err);
    }
  };

  const handleDeleteTemplate = (templateId: string) => {
    const template = templates.find(t => t.id === templateId);
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Template',
      message: `Are you sure you want to delete the "${template?.name || 'template'}"? This action cannot be undone.`,
      variant: 'danger',
      onConfirm: async () => {
        try {
          await api.delete(`/templates/${templateId}`);
          setTemplates(prev => prev.filter(t => t.id !== templateId));
          setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          setError('Failed to delete template');
          console.error('Error deleting template:', err);
        }
      }
    });
  };

  const handleCloneTemplate = async (templateId: string, newName: string) => {
    try {
      const response = await api.post(`/templates/${templateId}/clone`, { name: newName });

      setTemplates(prev => [response.data, ...prev]);
    } catch (err) {
      setError('Failed to clone template');
      console.error('Error cloning template:', err);
    }
  };

  const handleApplyBranding = async (templateId?: string) => {
    try {
      if (templateId) {
        await api.post(`/templates/${templateId}/apply-branding`);
        loadTemplates(); // Reload to get updated template
      } else {
        await api.post('/templates/refresh-branding');
        loadTemplates(); // Reload all templates
      }
    } catch (err) {
      setError('Failed to apply branding');
      console.error('Error applying branding:', err);
    }
  };

  const handleSaveBranding = async (settings: BrandingSettings) => {
    try {
      await api.put('/branding', settings);
      setBrandingSettings(settings);
      setShowBrandingModal(false);
    } catch (err) {
      setError('Failed to save branding settings');
      console.error('Error saving branding:', err);
    }
  };

  const resetForm = () => {
    setTemplateForm({
      name: '',
      type: 'PDD',
      structure: {},
      styling: brandingSettings,
      isDefault: false
    });
  };

  const openEditModal = (template: DocumentTemplate) => {
    setSelectedTemplate(template);
    setTemplateForm({
      name: template.name,
      type: template.type as DocumentType,
      structure: template.structure,
      styling: template.styling,
      isDefault: template.isDefault
    });
    setShowEditModal(true);
  };

  const openTemplateBuilder = (template?: DocumentTemplate) => {
    if (template) {
      setSelectedTemplate(template);
      setTemplateForm({
        name: template.name,
        type: template.type as DocumentType,
        structure: template.structure,
        styling: template.styling,
        isDefault: template.isDefault
      });
    } else {
      resetForm();
      setSelectedTemplate(null);
    }
    setShowTemplateBuilder(true);
  };

  // Filter templates based on search and type
  const filteredTemplates = templates.filter(template => {
    const matchesSearch = template.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         template.type.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' || template.type === filterType;
    return matchesSearch && matchesType;
  });

  const tableColumns = [
    {
      key: 'name',
      label: 'Template Name',
      render: (template: DocumentTemplate) => (
        <div>
          <div className="font-medium">{template.name}</div>
          <div className="text-sm text-gray-500">
            {DOCUMENT_TYPES.find(t => t.value === template.type)?.label}
          </div>
        </div>
      )
    },
    {
      key: 'type',
      label: 'Type',
      render: (template: DocumentTemplate) => (
        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
          template.type === 'PDD' ? 'bg-orange-100 text-orange-800' :
          template.type === 'BRD' ? 'bg-blue-100 text-blue-800' :
          template.type === 'PRD' ? 'bg-purple-100 text-purple-800' :
          'bg-gray-100 text-gray-800'
        }`}>
          {template.type}
        </span>
      )
    },
    {
      key: 'isDefault',
      label: 'Default',
      render: (template: DocumentTemplate) => (
        template.isDefault ? (
          <span className="text-green-600 font-medium">✓ Default</span>
        ) : (
          <span className="text-gray-400">—</span>
        )
      )
    },
    {
      key: 'creator',
      label: 'Created By',
      render: (template: DocumentTemplate) => (
        <div>
          <div className="text-sm">{template.creator?.name || 'Unknown'}</div>
          <div className="text-xs text-gray-500">
            {new Date(template.createdAt).toLocaleDateString()}
          </div>
        </div>
      )
    },
    {
      key: 'usage',
      label: 'Usage',
      render: (template: DocumentTemplate) => (
        <div className="text-sm text-gray-600">
          {template.documentCount || 0} documents
        </div>
      )
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (template: DocumentTemplate) => (
        <div className="flex space-x-2">
          <Button
            size="small"
            variant="secondary"
            onClick={() => setSelectedTemplate(template) || setShowPreviewModal(true)}
          >
            Preview
          </Button>
          <Button
            size="small"
            variant="secondary"
            onClick={() => openTemplateBuilder(template)}
          >
            Edit
          </Button>
          <Button
            size="small"
            variant="secondary"
            onClick={() => {
              const newName = prompt('Enter name for cloned template:', `${template.name} (Copy)`);
              if (newName) handleCloneTemplate(template.id, newName);
            }}
          >
            Clone
          </Button>
          <Button
            size="small"
            variant="secondary"
            onClick={() => handleApplyBranding(template.id)}
          >
            Apply Branding
          </Button>
          <Button
            size="small"
            variant="danger"
            onClick={() => handleDeleteTemplate(template.id)}
          >
            Delete
          </Button>
        </div>
      )
    }
  ];

  const renderCreateModal = () => (
    <Modal
      isOpen={showCreateModal}
      onClose={() => setShowCreateModal(false)}
      title="Create New Template"
      size="medium"
    >
      <Form
        onSubmit={(data) => handleCreateTemplate(data as TemplateFormData)}
        className="space-y-4"
      >
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Template Name
          </label>
          <input
            type="text"
            value={templateForm.name ?? ''}
            onChange={(e) => setTemplateForm(prev => ({ ...prev, name: e.currentTarget.value }))}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Enter template name"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Document Type
          </label>
          <select
            value={templateForm.type ?? ''}
            onChange={(e) => setTemplateForm(prev => ({ ...prev, type: e.currentTarget.value as DocumentType }))}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {DOCUMENT_TYPES.map(type => (
              <option key={`doc-type-${type.value}`} value={type.value}>
                {type.label} - {type.description}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center">
          <input
            type="checkbox"
            id="isDefault"
            checked={templateForm.isDefault}
            onChange={(e) => setTemplateForm(prev => ({ ...prev, isDefault: e.target.checked }))}
            className="mr-2"
          />
          <label htmlFor="isDefault" className="text-sm text-gray-700">
            Set as default template for this document type
          </label>
        </div>

        <div className="flex justify-end space-x-2 pt-4">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setShowCreateModal(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setShowCreateModal(false);
              openTemplateBuilder();
            }}
          >
            Open Template Builder
          </Button>
          <Button
            type="submit"
            variant="primary"
          >
            Create Template
          </Button>
        </div>
      </Form>
    </Modal>
  );

  const renderBrandingModal = () => (
    <Modal
      isOpen={showBrandingModal}
      onClose={() => setShowBrandingModal(false)}
      title="Organization Branding"
      size="large"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-lg font-medium mb-4">Color Scheme</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Primary Color
                </label>
                <div className="flex items-center space-x-2">
                  <input
                    type="color"
                    value={brandingSettings.primaryColor ?? ''}
                    onChange={(e) => setBrandingSettings(prev => ({ ...prev, primaryColor: e.currentTarget.value }))}
                    className="w-12 h-10 border border-gray-300 rounded"
                  />
                  <input
                    type="text"
                    value={brandingSettings.primaryColor ?? ''}
                    onChange={(e) => setBrandingSettings(prev => ({ ...prev, primaryColor: e.currentTarget.value }))}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-md"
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
                    value={brandingSettings.secondaryColor ?? ''}
                    onChange={(e) => setBrandingSettings(prev => ({ ...prev, secondaryColor: e.currentTarget.value }))}
                    className="w-12 h-10 border border-gray-300 rounded"
                  />
                  <input
                    type="text"
                    value={brandingSettings.secondaryColor ?? ''}
                    onChange={(e) => setBrandingSettings(prev => ({ ...prev, secondaryColor: e.currentTarget.value }))}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-md"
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
                    value={brandingSettings.accentColor ?? ''}
                    onChange={(e) => setBrandingSettings(prev => ({ ...prev, accentColor: e.currentTarget.value }))}
                    className="w-12 h-10 border border-gray-300 rounded"
                  />
                  <input
                    type="text"
                    value={brandingSettings.accentColor ?? ''}
                    onChange={(e) => setBrandingSettings(prev => ({ ...prev, accentColor: e.currentTarget.value }))}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-md"
                  />
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-medium mb-4">Typography & Style</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Font Family
                </label>
                <select
                  value={brandingSettings.fontFamily ?? ''}
                  onChange={(e) => setBrandingSettings(prev => ({ ...prev, fontFamily: e.currentTarget.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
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
                  value={brandingSettings.headerStyle ?? ''}
                  onChange={(e) => setBrandingSettings(prev => ({ ...prev, headerStyle: e.currentTarget.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                >
                  <option value="modern">Modern</option>
                  <option value="classic">Classic</option>
                  <option value="minimal">Minimal</option>
                  <option value="corporate">Corporate</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Logo URL (Optional)
                </label>
                <input
                  type="url"
                  value={brandingSettings.logoUrl ?? ''}
                  onChange={(e) => setBrandingSettings(prev => ({ ...prev, logoUrl: e.currentTarget.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  placeholder="https://example.com/logo.png"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="border-t pt-6">
          <h3 className="text-lg font-medium mb-4">Preview</h3>
          <div 
            className="p-6 border rounded-lg"
            style={{ 
              backgroundColor: brandingSettings.primaryColor + '10',
              fontFamily: brandingSettings.fontFamily 
            }}
          >
            <h1 
              className="text-2xl font-bold mb-2"
              style={{ color: brandingSettings.primaryColor }}
            >
              Sample Document Header
            </h1>
            <h2 
              className="text-lg font-semibold mb-2"
              style={{ color: brandingSettings.secondaryColor }}
            >
              Section Title
            </h2>
            <p className="text-gray-700 mb-2">
              This is how your document content will appear with the selected branding.
            </p>
            <span 
              className="inline-block px-3 py-1 rounded text-white text-sm"
              style={{ backgroundColor: brandingSettings.accentColor }}
            >
              Accent Element
            </span>
          </div>
        </div>

        <div className="flex justify-between pt-4">
          <Button
            variant="secondary"
            onClick={() => handleApplyBranding()}
          >
            Apply to All Templates
          </Button>
          
          <div className="space-x-2">
            <Button
              variant="secondary"
              onClick={() => setShowBrandingModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => handleSaveBranding(brandingSettings)}
            >
              Save Branding
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );

  const renderTemplateBuilderDrawer = () => (
    <Drawer
      isOpen={showTemplateBuilder}
      onClose={() => setShowTemplateBuilder(false)}
      title={selectedTemplate ? `Edit Template: ${selectedTemplate.name}` : 'Create New Template'}
      size="large"
    >
      <TemplateBuilder
        template={selectedTemplate ? {
          id: selectedTemplate.id,
          name: selectedTemplate.name,
          type: selectedTemplate.type as any,
          sections: selectedTemplate.structure?.sections || [],
          styling: selectedTemplate.styling || brandingSettings
        } : undefined}
        documentType={templateForm.type as any}
        branding={brandingSettings}
        onSave={(templateData) => {
          if (selectedTemplate) {
            handleUpdateTemplate(selectedTemplate.id, {
              name: templateData.name,
              structure: { sections: templateData.sections },
              styling: templateData.styling
            });
          } else {
            handleCreateTemplate({
              name: templateData.name,
              type: templateForm.type,
              structure: { sections: templateData.sections },
              styling: templateData.styling,
              isDefault: templateForm.isDefault
            });
          }
          setShowTemplateBuilder(false);
        }}
        onCancel={() => setShowTemplateBuilder(false)}
      />
    </Drawer>
  );

  if (loading && templates.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 bg-gradient-to-br from-gray-50 to-blue-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading templates...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex justify-between items-start">
          <PageHeader
            title="Document Templates"
            subtitle="Manage and customize document templates for your organization"
          />
          
          <div className="flex space-x-2">
            <Button
              variant="secondary"
              onClick={() => setShowBrandingModal(true)}
            >
              Organization Branding
            </Button>
            <Button
              variant="primary"
              onClick={() => setShowCreateModal(true)}
            >
              Create Template
            </Button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 flex items-center space-x-4">
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search templates..."
            value={searchTerm ?? ''}
            onChange={(e) => setSearchTerm(e.currentTarget.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        
        <select
          value={filterType ?? ''}
          onChange={(e) => setFilterType(e.currentTarget.value as DocumentType | 'all')}
          className="px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All Types</option>
          {DOCUMENT_TYPES.map(type => (
            <option key={`filter-type-${type.value}`} value={type.value}>
              {type.label}
            </option>
          ))}
        </select>
      </div>

      {/* Error Display */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-600">{error}</p>
          <button
            onClick={() => setError(null)}
            className="text-red-500 hover:text-red-700 text-sm mt-1"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Templates Table */}
      <div className="bg-white rounded-lg shadow">
        <DataTable
          data={filteredTemplates}
          columns={tableColumns}
          loading={loading}
          emptyMessage="No templates found. Create your first template to get started."
        />
      </div>

      {/* Modals and Drawers */}
      {renderCreateModal()}
      {renderBrandingModal()}
      {renderTemplateBuilderDrawer()}

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        onClose={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmDialog.onConfirm}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        loading={loading}
      />
    </div>
  );
}

export default TemplatesPage;