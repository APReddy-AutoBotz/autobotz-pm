import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { DocumentEditor, FileUpload, Button, Modal, Drawer } from '@autobotz-pm/ui';
import { DocsPage } from './_templates/DocsPage';
import { Card, Badge, Input, Select, Tabs } from '../components/ui';
import { useApi } from '../hooks/useApi';
import { validateHost } from '../modules/docs/host-guard';
import type { 
  Document, 
  DocumentTemplate, 
  MeetingTranscript, 
  DocumentType,
  DocumentStatus,
  Project 
} from '@autobotz-pm/types';

interface DocumentTypeOption {
  type: DocumentType;
  name: string;
  description: string;
  color: string;
  icon: string;
  preview: string;
  features: string[];
  sampleSections: string[];
}

interface DocumentVersion {
  id: string;
  version: string;
  content: any;
  changes: string;
  createdAt: string;
  createdBy: string;
  author?: { name: string };
}

interface ExportProgress {
  format: 'pdf' | 'docx' | 'md';
  progress: number;
  status: 'preparing' | 'generating' | 'complete' | 'error';
  downloadUrl?: string;
  error?: string;
}

const DOCUMENT_TYPES: DocumentTypeOption[] = [
  {
    type: 'PDD',
    name: 'Process Definition Document',
    description: 'For RPA and automation projects',
    color: '#3B82F6',
    icon: '⚙️',
    preview: 'Structured process documentation with step-by-step automation workflows',
    features: ['Process mapping', 'Automation steps', 'Exception handling', 'Testing scenarios'],
    sampleSections: ['Executive Summary', 'Process Overview', 'Detailed Steps', 'Exception Handling', 'Testing Plan']
  },
  {
    type: 'BRD',
    name: 'Business Requirements Document',
    description: 'For traditional business projects',
    color: '#10B981',
    icon: '📋',
    preview: 'Comprehensive business requirements with stakeholder analysis',
    features: ['Stakeholder analysis', 'Functional requirements', 'Non-functional requirements', 'Acceptance criteria'],
    sampleSections: ['Business Context', 'Stakeholder Analysis', 'Functional Requirements', 'Non-Functional Requirements', 'Acceptance Criteria']
  },
  {
    type: 'PRD',
    name: 'Product Requirements Document',
    description: 'For agentic and AI-powered projects',
    color: '#8B5CF6',
    icon: '🤖',
    preview: 'Product specifications with AI capabilities and user stories',
    features: ['User stories', 'AI capabilities', 'Technical specifications', 'Success metrics'],
    sampleSections: ['Product Vision', 'User Stories', 'AI Features', 'Technical Requirements', 'Success Metrics']
  }
];

export function DocumentStudioPage() {
  const navigate = useNavigate();
  const { documentId } = useParams();
  const [searchParams] = useSearchParams();
  const { api } = useApi();

  // State management
  const [document, setDocument] = useState<Document | null>(null);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [transcripts, setTranscripts] = useState<MeetingTranscript[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modal states
  const [showTypeSelector, setShowTypeSelector] = useState(false);
  const [showTranscriptUpload, setShowTranscriptUpload] = useState(false);
  const [showTemplateSelector, setShowTemplateSelector] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showVersionComparison, setShowVersionComparison] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);

  // Form states
  const [selectedType, setSelectedType] = useState<DocumentType | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<DocumentTemplate | null>(null);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [documentTitle, setDocumentTitle] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Version control states
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [selectedVersion, setSelectedVersion] = useState<DocumentVersion | null>(null);
  const [compareVersion, setCompareVersion] = useState<DocumentVersion | null>(null);
  
  // Export states
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [selectedExportFormat, setSelectedExportFormat] = useState<'pdf' | 'docx' | 'md'>('pdf');
  
  // Real-time editing states
  const [isAutoSaving, setIsAutoSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [collaborators, setCollaborators] = useState<any[]>([]);
  
  // Toast notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<'success' | 'error' | 'info'>('info');
  
  // Refs
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout>();
  const exportProgressRef = useRef<NodeJS.Timeout>();

  // Load initial data
  useEffect(() => {
    // Validate host before initializing
    if (!validateHost()) {
      console.warn('Host validation failed, continuing with limited functionality');
    }
    loadInitialData();
  }, [documentId]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      // Check if api is available
      if (!api) {
        throw new Error('API not available');
      }

      // Load projects with fallback
      try {
        const projectsResponse = await api.get('/projects');
        setProjects(projectsResponse.data || []);
      } catch (err) {
        console.warn('Failed to load projects:', err);
        setProjects([]);
      }

      // Load templates with fallback
      try {
        const templatesResponse = await api.get('/templates');
        setTemplates(templatesResponse.data?.templates || []);
      } catch (err) {
        console.warn('Failed to load templates:', err);
        setTemplates([]);
      }

      // Load transcripts with fallback
      try {
        const transcriptsResponse = await api.get('/transcripts');
        setTranscripts(transcriptsResponse.data?.data || []);
      } catch (err) {
        console.warn('Failed to load transcripts:', err);
        setTranscripts([]);
      }

      // If editing existing document, load it
      if (documentId) {
        const docResponse = await api.get(`/documents/${documentId}`);
        const docData = docResponse.data;
        setDocument(docData);
        setDocumentTitle(typeof docData.title === 'string' ? docData.title : String(docData.title || ''));
        setSelectedType(docData.type as DocumentType);
        setSelectedProject(typeof docData.projectId === 'string' ? docData.projectId : String(docData.projectId || ''));
      } else {
        // Check if we should start with transcript generation
        const transcriptId = searchParams.get('transcriptId');
        const type = searchParams.get('type') as DocumentType;
        
        if (transcriptId && type) {
          setSelectedType(type);
          await generateFromTranscript(transcriptId, type);
        } else {
          setShowTypeSelector(true);
        }
      }
    } catch (err) {
      setError('Failed to load data');
      console.error('Error loading initial data:', err);
    } finally {
      setLoading(false);
    }
  };

  const generateFromTranscript = async (transcriptId: string, documentType: DocumentType) => {
    setIsGenerating(true);
    try {
      const response = await api.post('/documents/generate-from-transcript', {
        transcriptId,
        documentType,
        title: documentTitle || `New ${documentType}`,
        templateId: selectedTemplate?.id,
        projectId: selectedProject,
        generateTasks: true
      });

      setDocument(response.data);
      setDocumentTitle(response.data.title);
      navigate(`/documents/studio/${response.data.id}`, { replace: true });
    } catch (err) {
      setError('Failed to generate document from transcript');
      console.error('Error generating document:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const createNewDocument = async (type: DocumentType) => {
    setLoading(true);
    try {
      const response = await api.post('/documents', {
        title: documentTitle || `New ${type}`,
        type,
        content: JSON.stringify({ sections: [] }),
        status: 'DRAFT',
        templateId: selectedTemplate?.id,
        projectId: selectedProject
      });

      setDocument(response.data);
      setSelectedType(type);
      navigate(`/documents/studio/${response.data.id}`, { replace: true });
      setShowTypeSelector(false);
    } catch (err) {
      setError('Failed to create document');
      console.error('Error creating document:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDocumentChange = useCallback(async (sections: any[]) => {
    if (!document) return;

    // Clear existing timeout
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    // Set auto-save timeout
    autoSaveTimeoutRef.current = setTimeout(async () => {
      setIsAutoSaving(true);
      try {
        await api.put(`/documents/${document.id}`, {
          content: JSON.stringify({ sections })
        });
        setLastSaved(new Date());
        showToast('Document auto-saved', 'success');
      } catch (err) {
        console.error('Error auto-saving document:', err);
        showToast('Auto-save failed', 'error');
      } finally {
        setIsAutoSaving(false);
      }
    }, 2000); // Auto-save after 2 seconds of inactivity
  }, [document, api]);

  const handleTitleChange = useCallback(async (newTitle: string) => {
    // Ensure newTitle is always a string
    const safeTitle = typeof newTitle === 'string' ? newTitle : String(newTitle || '');
    setDocumentTitle(safeTitle);
    
    if (!document) return;

    try {
      await api.put(`/documents/${document.id}`, {
        title: safeTitle
      });
    } catch (err) {
      console.error('Error updating document title:', err);
    }
  }, [document, api]);

  const handleSave = useCallback(async (documentData: { title: string; sections: any[] }) => {
    if (!document) return;

    try {
      await api.put(`/documents/${document.id}`, {
        title: documentData.title,
        content: JSON.stringify({ sections: documentData.sections })
      });
      
      // Create new version
      await api.post(`/documents/${document.id}/versions`, {
        changes: 'Manual save'
      });
    } catch (err) {
      setError('Failed to save document');
      console.error('Error saving document:', err);
    }
  }, [document, api]);

  const handleExport = useCallback(async (format: 'pdf' | 'docx' | 'md') => {
    if (!document) return;

    try {
      const response = await api.post(`/documents/${document.id}/export`, {
        format,
        includeMetadata: true
      });

      // Handle download
      const blob = new Blob([response.data.content], { 
        type: response.data.mimeType 
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${document.title}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError('Failed to export document');
      console.error('Error exporting document:', err);
    }
  }, [document, api]);

  const handleTranscriptUpload = async (file: File) => {
    setLoading(true);
    try {
      const content = await file.text();
      const response = await api.post('/transcripts', {
        filename: file.name,
        content
      });

      setTranscripts(prev => [response.data, ...prev]);
      setShowTranscriptUpload(false);
      showToast('Transcript uploaded successfully', 'success');
      
      // Optionally start document generation
      if (selectedType) {
        await generateFromTranscript(response.data.id, selectedType);
      }
    } catch (err) {
      setError('Failed to upload transcript');
      showToast('Failed to upload transcript', 'error');
      console.error('Error uploading transcript:', err);
    } finally {
      setLoading(false);
    }
  };

  // Utility function to show toast notifications
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToastMessage(message);
    setToastType(type);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Load document versions
  const loadVersions = async () => {
    if (!document) return;
    
    try {
      const response = await api.get(`/documents/${document.id}/versions`);
      setVersions(response.data || []);
    } catch (err) {
      console.error('Error loading versions:', err);
      showToast('Failed to load document versions', 'error');
    }
  };

  // Create new version
  const createVersion = async (changes: string) => {
    if (!document) return;

    try {
      const response = await api.post(`/documents/${document.id}/versions`, {
        changes
      });
      setVersions(prev => [response.data, ...prev]);
      showToast('New version created', 'success');
    } catch (err) {
      console.error('Error creating version:', err);
      showToast('Failed to create version', 'error');
    }
  };

  // Restore version
  const restoreVersion = async (version: DocumentVersion) => {
    if (!document) return;

    try {
      await api.put(`/documents/${document.id}`, {
        content: JSON.stringify(version.content)
      });
      
      // Reload document
      const docResponse = await api.get(`/documents/${document.id}`);
      setDocument(docResponse.data);
      showToast(`Restored to version ${version.version}`, 'success');
      setShowVersionHistory(false);
    } catch (err) {
      console.error('Error restoring version:', err);
      showToast('Failed to restore version', 'error');
    }
  };

  // Enhanced export with progress tracking
  const handleExportWithProgress = async (format: 'pdf' | 'docx' | 'md') => {
    if (!document) return;

    setExportProgress({
      format,
      progress: 0,
      status: 'preparing'
    });

    try {
      // Start export
      const response = await api.post(`/documents/${document.id}/export`, {
        format,
        includeMetadata: true,
        includeComments: true,
        includeVersionInfo: true
      });

      // Simulate progress updates
      setExportProgress(prev => prev ? { ...prev, progress: 25, status: 'generating' } : null);
      
      await new Promise(resolve => setTimeout(resolve, 1000));
      setExportProgress(prev => prev ? { ...prev, progress: 75 } : null);
      
      await new Promise(resolve => setTimeout(resolve, 500));
      setExportProgress(prev => prev ? { ...prev, progress: 100, status: 'complete', downloadUrl: response.data.downloadUrl } : null);

      // Handle download
      if (response.data.content) {
        const blob = new Blob([response.data.content], { 
          type: response.data.mimeType 
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${document.title}.${format}`;
        a.click();
        URL.revokeObjectURL(url);
      }

      showToast(`Document exported as ${format.toUpperCase()}`, 'success');
      
      // Clear progress after 2 seconds
      setTimeout(() => setExportProgress(null), 2000);
    } catch (err) {
      setExportProgress(prev => prev ? { ...prev, status: 'error', error: 'Export failed' } : null);
      showToast('Failed to export document', 'error');
      console.error('Error exporting document:', err);
    }
  };

  const renderTypeSelector = () => (
    <Modal
      isOpen={showTypeSelector}
      onClose={() => setShowTypeSelector(false)}
      title="Choose Document Type"
      size="large"
    >
      <div className="space-y-6">
        <p className="text-gray-600">
          Select the type of document you want to create. Each type has specialized templates and features.
        </p>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {DOCUMENT_TYPES.map((docType) => (
            <div
              key={docType.type}
              className={`relative p-6 border-2 rounded-xl cursor-pointer transition-all duration-200 hover:shadow-xl hover:scale-105 ${
                selectedType === docType.type
                  ? 'border-blue-500 bg-blue-50 shadow-lg'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
              onClick={() => setSelectedType(docType.type)}
            >
              {selectedType === docType.type && (
                <div className="absolute -top-2 -right-2 w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
                  </svg>
                </div>
              )}
              
              <div className="text-center">
                <div 
                  className="w-20 h-20 mx-auto mb-4 rounded-2xl flex items-center justify-center text-3xl text-white shadow-lg"
                  style={{ backgroundColor: docType.color }}
                >
                  {docType.icon}
                </div>
                <h3 className="text-xl font-bold mb-2 text-gray-900">{docType.name}</h3>
                <p className="text-sm text-gray-600 mb-4">{docType.description}</p>
                
                {/* Features */}
                <div className="mb-4">
                  <h4 className="text-xs font-semibold text-gray-700 mb-2">Key Features:</h4>
                  <div className="flex flex-wrap gap-1 justify-center">
                    {docType.features.map((feature, index) => (
                      <span 
                        key={index}
                        className="px-2 py-1 bg-gray-100 text-xs rounded-full text-gray-600"
                      >
                        {feature}
                      </span>
                    ))}
                  </div>
                </div>
                
                {/* Sample sections preview */}
                <div className="text-xs text-gray-500 bg-gray-50 p-3 rounded-lg border">
                  <div className="font-medium mb-2">Sample Sections:</div>
                  <div className="space-y-1">
                    {docType.sampleSections.slice(0, 3).map((section, index) => (
                      <div key={index} className="flex items-center">
                        <div className="w-1 h-1 bg-gray-400 rounded-full mr-2"></div>
                        {section}
                      </div>
                    ))}
                    {docType.sampleSections.length > 3 && (
                      <div className="text-gray-400">+{docType.sampleSections.length - 3} more</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {selectedType && (
          <div className="space-y-6 pt-6 border-t border-gray-200">
            <div className="bg-blue-50 p-4 rounded-lg">
              <h4 className="font-semibold text-blue-900 mb-2">
                {DOCUMENT_TYPES.find(t => t.type === selectedType)?.name} Selected
              </h4>
              <p className="text-sm text-blue-700">
                {DOCUMENT_TYPES.find(t => t.type === selectedType)?.preview}
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Document Title *
                </label>
                <Input
                  value={documentTitle}
                  onChange={(e) => setDocumentTitle(e.currentTarget.value)}
                  placeholder={`New ${selectedType}`}
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Project (Optional)
                </label>
                <select
                  value={selectedProject || ''}
                  onChange={(e) => setSelectedProject(e.currentTarget.value || null)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">No project</option>
                  {Array.isArray(projects) ? projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project?.name || 'Unnamed Project'}
                    </option>
                  )) : null}
                </select>
              </div>
            </div>

            <div className="flex justify-between items-center">
              <Button
                variant="secondary"
                onClick={() => setShowTranscriptUpload(true)}
                className="flex items-center space-x-2"
              >
                <span>📄</span>
                <span>Generate from Transcript</span>
              </Button>
              
              <div className="flex space-x-3">
                <Button
                  variant="secondary"
                  onClick={() => setShowTypeSelector(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={() => createNewDocument(selectedType)}
                  disabled={!documentTitle.trim()}
                  className="flex items-center space-x-2"
                >
                  <span>✨</span>
                  <span>Create Document</span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );

  const renderTranscriptUpload = () => (
    <Modal
      isOpen={showTranscriptUpload}
      onClose={() => setShowTranscriptUpload(false)}
      title="Upload Meeting Transcript"
      size="medium"
    >
      <div className="space-y-4">
        <p className="text-gray-600">
          Upload a meeting transcript to automatically generate a structured document.
        </p>
        
        <FileUpload
          accept=".txt,.md,.docx"
          onFileSelect={handleTranscriptUpload}
          maxSize={10 * 1024 * 1024} // 10MB
          className="border-2 border-dashed border-gray-300 rounded-lg p-8"
        >
          <div className="text-center">
            <div className="text-4xl mb-4">📄</div>
            <p className="text-lg font-medium mb-2">Drop transcript file here</p>
            <p className="text-sm text-gray-500">or click to browse</p>
            <p className="text-xs text-gray-400 mt-2">Supports .txt, .md, .docx files up to 10MB</p>
          </div>
        </FileUpload>

        {transcripts.length > 0 && (
          <div className="mt-6">
            <h4 className="text-sm font-medium text-gray-700 mb-2">Recent Transcripts</h4>
            <div className="max-h-40 overflow-y-auto space-y-2">
              {transcripts.slice(0, 5).map((transcript) => (
                <div
                  key={transcript.id}
                  className="p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50"
                  onClick={() => {
                    if (selectedType) {
                      generateFromTranscript(transcript.id, selectedType);
                      setShowTranscriptUpload(false);
                    }
                  }}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-sm font-medium">{transcript.filename}</p>
                      <p className="text-xs text-gray-500">
                        {new Date(transcript.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Button size="small" variant="secondary">
                      Use
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );

  const renderVersionHistory = () => (
    <Modal
      isOpen={showVersionHistory}
      onClose={() => setShowVersionHistory(false)}
      title="Document Version History"
      size="large"
    >
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <p className="text-gray-600">
            View and manage document versions. You can restore any previous version or compare changes.
          </p>
          <Button
            variant="primary"
            onClick={() => {
              const changes = prompt('Describe the changes for this version:');
              if (changes) {
                createVersion(changes);
              }
            }}
          >
            Create Version
          </Button>
        </div>

        <div className="max-h-96 overflow-y-auto">
          {versions.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="text-4xl mb-4">📚</div>
              <p>No versions yet. Create your first version to track changes.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {versions.map((version) => (
                <div
                  key={version.id}
                  className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <Badge variant="secondary">v{version.version}</Badge>
                        <span className="text-sm text-gray-500">
                          {new Date(version.createdAt).toLocaleString()}
                        </span>
                        <span className="text-sm text-gray-600">
                          by {version.author?.name || 'Unknown'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-700 mb-2">{version.changes}</p>
                    </div>
                    
                    <div className="flex space-x-2">
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={() => {
                          setCompareVersion(version);
                          setShowVersionComparison(true);
                        }}
                      >
                        Compare
                      </Button>
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={() => {
                          if (confirm(`Restore to version ${version.version}? This will overwrite the current document.`)) {
                            restoreVersion(version);
                          }
                        }}
                      >
                        Restore
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );

  const renderVersionComparison = () => (
    <Modal
      isOpen={showVersionComparison}
      onClose={() => setShowVersionComparison(false)}
      title="Compare Document Versions"
      size="large"
    >
      <div className="space-y-4">
        <div className="flex items-center space-x-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Compare Version
            </label>
            <select
              value={compareVersion?.id || ''}
              onChange={(e) => {
                const version = versions.find(v => v.id === e.currentTarget.value);
                setCompareVersion(version || null);
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select version to compare</option>
              {versions.map((version) => (
                <option key={version.id} value={version.id}>
                  v{version.version} - {new Date(version.createdAt).toLocaleDateString()}
                </option>
              ))}
            </select>
          </div>
          <div className="text-sm text-gray-600">
            vs Current Version
          </div>
        </div>

        {compareVersion && (
          <div className="grid grid-cols-2 gap-4 h-96">
            <div className="border border-gray-200 rounded-lg">
              <div className="p-3 bg-gray-50 border-b border-gray-200">
                <h4 className="font-medium">Version {compareVersion.version}</h4>
                <p className="text-sm text-gray-600">{compareVersion.changes}</p>
              </div>
              <div className="p-4 h-80 overflow-y-auto">
                <pre className="text-sm whitespace-pre-wrap">
                  {JSON.stringify(compareVersion.content, null, 2)}
                </pre>
              </div>
            </div>
            
            <div className="border border-gray-200 rounded-lg">
              <div className="p-3 bg-gray-50 border-b border-gray-200">
                <h4 className="font-medium">Current Version</h4>
                <p className="text-sm text-gray-600">Latest changes</p>
              </div>
              <div className="p-4 h-80 overflow-y-auto">
                <pre className="text-sm whitespace-pre-wrap">
                  {document ? JSON.stringify(JSON.parse(document.content), null, 2) : ''}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );

  const renderExportDialog = () => (
    <Modal
      isOpen={showExportDialog}
      onClose={() => setShowExportDialog(false)}
      title="Export Document"
      size="medium"
    >
      <div className="space-y-6">
        <p className="text-gray-600">
          Choose your export format and options. The export will include all content, formatting, and metadata.
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Export Format
            </label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { format: 'pdf' as const, name: 'PDF', icon: '📄', description: 'Portable Document Format' },
                { format: 'docx' as const, name: 'Word', icon: '📝', description: 'Microsoft Word Document' },
                { format: 'md' as const, name: 'Markdown', icon: '📋', description: 'Markdown Format' }
              ].map((option) => (
                <div
                  key={option.format}
                  className={`p-4 border-2 rounded-lg cursor-pointer transition-all ${
                    selectedExportFormat === option.format
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedExportFormat(option.format)}
                >
                  <div className="text-center">
                    <div className="text-2xl mb-2">{option.icon}</div>
                    <div className="font-medium">{option.name}</div>
                    <div className="text-xs text-gray-500">{option.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {exportProgress && (
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">
                  Exporting as {exportProgress.format.toUpperCase()}...
                </span>
                <span className="text-sm text-gray-600">
                  {exportProgress.progress}%
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${exportProgress.progress}%` }}
                ></div>
              </div>
              <div className="mt-2 text-sm text-gray-600">
                {exportProgress.status === 'preparing' && 'Preparing document...'}
                {exportProgress.status === 'generating' && 'Generating export...'}
                {exportProgress.status === 'complete' && 'Export complete!'}
                {exportProgress.status === 'error' && `Error: ${exportProgress.error}`}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end space-x-3">
          <Button
            variant="secondary"
            onClick={() => setShowExportDialog(false)}
            disabled={exportProgress?.status === 'generating'}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => handleExportWithProgress(selectedExportFormat)}
            disabled={exportProgress?.status === 'generating'}
          >
            {exportProgress?.status === 'generating' ? 'Exporting...' : 'Export Document'}
          </Button>
        </div>
      </div>
    </Modal>
  );

  if (loading && !document) {
    return (
      <div className="flex items-center justify-center h-64 bg-gradient-to-br from-gray-50 to-blue-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">
            {isGenerating ? 'Generating document...' : 'Loading...'}
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64 bg-gradient-to-br from-gray-50 to-blue-50">
        <div className="text-center">
          <div className="text-red-500 text-4xl mb-4">⚠️</div>
          <p className="text-red-600 mb-4">{error}</p>
          <Button onClick={() => window.location.reload()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  // Prepare breadcrumbs
  const breadcrumbs = [
    { label: 'Documents', href: '/app/documents' },
    { label: document ? document.title : 'New Document' }
  ];

  // Prepare toolbar content
  const toolbar = document && (
    <div className="flex items-center justify-between">
      <div className="flex items-center space-x-4">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            loadVersions();
            setShowVersionHistory(true);
          }}
        >
          📚 History
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowTemplateSelector(true)}
        >
          📋 Templates
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowExportDialog(true)}
        >
          📤 Export
        </Button>
      </div>
      
      <div className="flex items-center space-x-4">
        {/* Collaborators */}
        {collaborators.length > 0 && (
          <div className="flex items-center space-x-2">
            <div className="flex -space-x-2">
              {collaborators.slice(0, 3).map((collaborator, index) => (
                <div
                  key={index}
                  className="w-6 h-6 rounded-full bg-blue-500 border-2 border-white flex items-center justify-center text-xs text-white font-medium"
                  title={collaborator.name}
                >
                  {collaborator.name.charAt(0)}
                </div>
              ))}
              {collaborators.length > 3 && (
                <div className="w-6 h-6 rounded-full bg-gray-400 border-2 border-white flex items-center justify-center text-xs text-white font-medium">
                  +{collaborators.length - 3}
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* Auto-save status */}
        <div className="flex items-center space-x-2 text-sm text-gray-600">
          {isAutoSaving ? (
            <>
              <div className="animate-spin h-3 w-3 border border-blue-500 border-t-transparent rounded-full"></div>
              <span>Saving...</span>
            </>
          ) : lastSaved ? (
            <>
              <div className="h-2 w-2 bg-green-500 rounded-full"></div>
              <span>Saved {lastSaved.toLocaleTimeString()}</span>
            </>
          ) : (
            <>
              <div className="h-2 w-2 bg-green-500 rounded-full"></div>
              <span>Auto-save enabled</span>
            </>
          )}
        </div>
      </div>
    </div>
  );

  // Prepare sidebar content
  const sidebar = document && (
    <div className="space-y-6">
      {/* Document Info */}
      <Card>
        <div className="p-4">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Document Info</h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Type:</span>
              <Badge 
                variant="secondary"
                className="text-white border-0"
                style={{ 
                  backgroundColor: DOCUMENT_TYPES.find(t => t.type === document.type)?.color || '#6B7280' 
                }}
              >
                {document.type}
              </Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Version:</span>
              <span className="font-medium">{document.version}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Status:</span>
              <Badge variant="secondary">{document.status}</Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">Sections:</span>
              <span className="font-medium">
                {JSON.parse(document.content).sections?.length || 0}
              </span>
            </div>
            {document.createdAt && (
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Created:</span>
                <span className="font-medium">
                  {new Date(document.createdAt).toLocaleDateString()}
                </span>
              </div>
            )}
            {document.updatedAt && (
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Modified:</span>
                <span className="font-medium">
                  {new Date(document.updatedAt).toLocaleDateString()}
                </span>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Quick Actions */}
      <Card>
        <div className="p-4">
          <h3 className="text-sm font-semibold text-gray-900 mb-3">Quick Actions</h3>
          <div className="space-y-2">
            <Button
              variant="secondary"
              size="sm"
              className="w-full justify-start"
              onClick={() => {
                const changes = prompt('Describe the changes for this version:');
                if (changes) {
                  createVersion(changes);
                }
              }}
            >
              📚 Create Version
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="w-full justify-start"
              onClick={() => setShowExportDialog(true)}
            >
              📤 Export Document
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="w-full justify-start"
              onClick={() => setShowVersionComparison(true)}
            >
              🔍 Compare Versions
            </Button>
          </div>
        </div>
      </Card>

      {/* Recent Versions */}
      {versions.length > 0 && (
        <Card>
          <div className="p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Recent Versions</h3>
            <div className="space-y-2">
              {versions.slice(0, 3).map((version) => (
                <div
                  key={version.id}
                  className="p-2 border border-gray-200 rounded cursor-pointer hover:bg-gray-50"
                  onClick={() => {
                    setSelectedVersion(version);
                    setShowVersionComparison(true);
                  }}
                >
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">v{version.version}</span>
                    <span className="text-xs text-gray-500">
                      {new Date(version.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 truncate">{version.changes}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Recent Transcripts */}
      {transcripts.length > 0 && (
        <Card>
          <div className="p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Recent Transcripts</h3>
            <div className="space-y-2">
              {transcripts.slice(0, 3).map((transcript) => (
                <div
                  key={transcript.id}
                  className="p-2 border border-gray-200 rounded cursor-pointer hover:bg-gray-50"
                  onClick={() => {
                    if (selectedType) {
                      generateFromTranscript(transcript.id, selectedType);
                    }
                  }}
                >
                  <p className="text-sm font-medium truncate">{transcript.filename}</p>
                  <p className="text-xs text-gray-500">
                    {new Date(transcript.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );

  return (
    <DocsPage
      title={document ? document.title : 'Document Studio'}
      subtitle={document ? 'Edit and collaborate on your document' : 'Create professional documents from transcripts or templates'}
      breadcrumbs={breadcrumbs}
      documentType={document?.type as 'BRD' | 'PDD' | 'PRD'}
      status={document?.status?.toLowerCase() as 'draft' | 'review' | 'approved' | 'archived'}
      lastModified={document?.updatedAt ? new Date(document.updatedAt) : undefined}
      author="Test User"
      version={document?.version?.toString()}
      toolbar={toolbar}
      sidebar={sidebar}
      isEditing={!!document}
      onEdit={() => {/* Already in edit mode */}}
      onSave={() => {
        if (document) {
          handleSave({
            title: document.title,
            sections: JSON.parse(document.content).sections || []
          });
        }
      }}
      onExport={(format) => handleExportWithProgress(format)}
      onShare={() => {/* Implement share functionality */}}
      loading={loading}
      content={
        document ? (
          <DocumentEditor
            document={{
              id: document.id,
              title: document.title,
              type: document.type as any,
              sections: JSON.parse(document.content).sections || []
            }}
            template={selectedTemplate ? {
              ...selectedTemplate,
              sections: []
            } : undefined}
            isReadOnly={false}
            showToolbar={true}
            showOutline={true}
            showComments={true}
            autoSave={true}
            onDocumentChange={handleDocumentChange}
            onTitleChange={handleTitleChange}
            onSave={handleSave}
            onExport={(format) => handleExportWithProgress(format)}
            className="h-full"
          />
        ) : (
          <div className="text-center py-12">
            <div className="text-6xl mb-6">📝</div>
            <h2 className="text-2xl font-bold text-brand-primary mb-4">
              Document Generation Studio
            </h2>
            <p className="text-brand-gray mb-8 max-w-md mx-auto">
              Create professional documents from meeting transcripts or start from scratch with our intelligent templates.
            </p>
            <Button
              variant="primary"
              onClick={() => setShowTypeSelector(true)}
            >
              Create New Document
            </Button>
          </div>
        )
      }
    >
      {/* Modals */}
      {renderTypeSelector()}
      {renderTranscriptUpload()}
      {renderVersionHistory()}
      {renderVersionComparison()}
      {renderExportDialog()}
      
      {/* Toast Notifications */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50">
          <div className={`p-4 rounded-lg shadow-lg max-w-sm ${
            toastType === 'success' ? 'bg-green-100 text-green-800 border border-green-200' :
            toastType === 'error' ? 'bg-red-100 text-red-800 border border-red-200' :
            'bg-blue-100 text-blue-800 border border-blue-200'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{toastMessage}</span>
              <button
                onClick={() => setToastMessage(null)}
                className="ml-3 text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </DocsPage>
  );
}

export default DocumentStudioPage;