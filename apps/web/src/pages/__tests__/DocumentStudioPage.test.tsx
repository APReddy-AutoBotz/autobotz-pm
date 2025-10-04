import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { DocumentStudioPage } from '../DocumentStudioPage';
import { useApi } from '../../hooks/useApi';

// Mock the hooks and components
jest.mock('../../hooks/useApi');
jest.mock('@autobotz-pm/ui', () => ({
  DocumentEditor: ({ document, onDocumentChange, onTitleChange, onSave, onExport }: any) => (
    <div data-testid="document-editor">
      <div>Document: {document?.title || 'No document'}</div>
      <button onClick={() => onDocumentChange([])}>Change Document</button>
      <button onClick={() => onTitleChange('New Title')}>Change Title</button>
      <button onClick={() => onSave({ title: 'Test', sections: [] })}>Save</button>
      <button onClick={() => onExport('pdf')}>Export PDF</button>
    </div>
  ),
  FileUpload: ({ onFileSelect, children }: any) => (
    <div data-testid="file-upload" onClick={() => onFileSelect(new File(['test'], 'test.txt'))}>
      {children}
    </div>
  ),
  Button: ({ children, onClick, variant, disabled }: any) => (
    <button 
      onClick={onClick} 
      disabled={disabled}
      data-variant={variant}
      data-testid={`button-${children?.toString().toLowerCase().replace(/\s+/g, '-')}`}
    >
      {children}
    </button>
  ),
  Modal: ({ isOpen, children, title, onClose }: any) => 
    isOpen ? (
      <div data-testid="modal">
        <div>{title}</div>
        <button onClick={onClose}>Close</button>
        {children}
      </div>
    ) : null,
  Drawer: ({ isOpen, children }: any) => 
    isOpen ? <div data-testid="drawer">{children}</div> : null,
}));

const mockApi = {
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
};

const mockUseApi = useApi as jest.MockedFunction<typeof useApi>;

const renderWithRouter = (component: React.ReactElement) => {
  return render(
    <BrowserRouter>
      {component}
    </BrowserRouter>
  );
};

describe('DocumentStudioPage', () => {
  beforeEach(() => {
    mockUseApi.mockReturnValue({ api: mockApi });
    mockApi.get.mockClear();
    mockApi.post.mockClear();
    mockApi.put.mockClear();
    mockApi.delete.mockClear();
  });

  it('renders loading state initially', async () => {
    mockApi.get.mockImplementation(() => new Promise(() => {})); // Never resolves

    renderWithRouter(<DocumentStudioPage />);

    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('loads initial data on mount', async () => {
    mockApi.get.mockImplementation((url) => {
      if (url === '/projects') {
        return Promise.resolve({ data: [{ id: '1', name: 'Test Project' }] });
      }
      if (url === '/templates') {
        return Promise.resolve({ data: { templates: [{ id: '1', name: 'Test Template' }] } });
      }
      if (url === '/transcripts') {
        return Promise.resolve({ data: { data: [{ id: '1', filename: 'test.txt' }] } });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithRouter(<DocumentStudioPage />);

    await waitFor(() => {
      expect(mockApi.get).toHaveBeenCalledWith('/projects');
      expect(mockApi.get).toHaveBeenCalledWith('/templates');
      expect(mockApi.get).toHaveBeenCalledWith('/transcripts');
    });
  });

  it('shows document type selector when no document exists', async () => {
    mockApi.get.mockImplementation((url) => {
      if (url === '/projects') {
        return Promise.resolve({ data: [] });
      }
      if (url === '/templates') {
        return Promise.resolve({ data: { templates: [] } });
      }
      if (url === '/transcripts') {
        return Promise.resolve({ data: { data: [] } });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithRouter(<DocumentStudioPage />);

    await waitFor(() => {
      expect(screen.getByText('Document Generation Studio')).toBeInTheDocument();
      expect(screen.getByText('Create New Document')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Create New Document'));

    await waitFor(() => {
      expect(screen.getByTestId('modal')).toBeInTheDocument();
      expect(screen.getByText('Choose Document Type')).toBeInTheDocument();
    });
  });

  it('displays document types with correct information', async () => {
    mockApi.get.mockResolvedValue({ data: [] });

    renderWithRouter(<DocumentStudioPage />);

    await waitFor(() => {
      fireEvent.click(screen.getByText('Create New Document'));
    });

    await waitFor(() => {
      expect(screen.getByText('Process Definition Document')).toBeInTheDocument();
      expect(screen.getByText('Business Requirements Document')).toBeInTheDocument();
      expect(screen.getByText('Product Requirements Document')).toBeInTheDocument();
      expect(screen.getByText('For RPA and automation projects')).toBeInTheDocument();
      expect(screen.getByText('For traditional business projects')).toBeInTheDocument();
      expect(screen.getByText('For agentic and AI-powered projects')).toBeInTheDocument();
    });
  });

  it('creates new document when type is selected', async () => {
    mockApi.get.mockResolvedValue({ data: [] });
    mockApi.post.mockResolvedValue({ 
      data: { 
        id: 'doc1', 
        title: 'New PDD', 
        type: 'PDD',
        content: '{"sections":[]}',
        version: 1
      } 
    });

    renderWithRouter(<DocumentStudioPage />);

    await waitFor(() => {
      fireEvent.click(screen.getByText('Create New Document'));
    });

    await waitFor(() => {
      // Select PDD type
      const pddOption = screen.getByText('Process Definition Document').closest('div');
      fireEvent.click(pddOption!);
    });

    // Enter title
    const titleInput = screen.getByPlaceholderText('New PDD');
    fireEvent.change(titleInput, { target: { value: 'Test Document' } });

    // Click create
    fireEvent.click(screen.getByTestId('button-create-document'));

    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalledWith('/documents', {
        title: 'Test Document',
        type: 'PDD',
        content: '{"sections":[]}',
        status: 'DRAFT',
        templateId: undefined,
        projectId: null
      });
    });
  });

  it('handles transcript upload', async () => {
    mockApi.get.mockResolvedValue({ data: [] });
    mockApi.post.mockResolvedValue({ 
      data: { 
        id: 'transcript1', 
        filename: 'test.txt',
        content: 'Meeting transcript content'
      } 
    });

    renderWithRouter(<DocumentStudioPage />);

    await waitFor(() => {
      fireEvent.click(screen.getByText('Create New Document'));
    });

    await waitFor(() => {
      fireEvent.click(screen.getByText('Generate from Transcript'));
    });

    await waitFor(() => {
      expect(screen.getByText('Upload Meeting Transcript')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('file-upload'));

    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalledWith('/transcripts', {
        filename: 'test.txt',
        content: 'test'
      });
    });
  });

  it('renders document editor when document exists', async () => {
    const mockDocument = {
      id: 'doc1',
      title: 'Test Document',
      type: 'PDD',
      content: '{"sections":[{"id":"1","content":"Test content"}]}',
      version: 1,
      projectId: 'proj1'
    };

    mockApi.get.mockImplementation((url) => {
      if (url === '/documents/doc1') {
        return Promise.resolve({ data: mockDocument });
      }
      return Promise.resolve({ data: [] });
    });

    // Mock useParams to return documentId
    jest.doMock('react-router-dom', () => ({
      ...jest.requireActual('react-router-dom'),
      useParams: () => ({ documentId: 'doc1' }),
      useSearchParams: () => [new URLSearchParams()],
    }));

    const { DocumentStudioPage: DocumentStudioPageWithMock } = await import('../DocumentStudioPage');
    
    renderWithRouter(<DocumentStudioPageWithMock />);

    await waitFor(() => {
      expect(screen.getByTestId('document-editor')).toBeInTheDocument();
      expect(screen.getByText('Document: Test Document')).toBeInTheDocument();
    });
  });

  it('handles document auto-save', async () => {
    const mockDocument = {
      id: 'doc1',
      title: 'Test Document',
      type: 'PDD',
      content: '{"sections":[]}',
      version: 1
    };

    mockApi.get.mockResolvedValue({ data: mockDocument });
    mockApi.put.mockResolvedValue({ data: mockDocument });

    jest.doMock('react-router-dom', () => ({
      ...jest.requireActual('react-router-dom'),
      useParams: () => ({ documentId: 'doc1' }),
      useSearchParams: () => [new URLSearchParams()],
    }));

    const { DocumentStudioPage: DocumentStudioPageWithMock } = await import('../DocumentStudioPage');
    
    renderWithRouter(<DocumentStudioPageWithMock />);

    await waitFor(() => {
      expect(screen.getByTestId('document-editor')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Change Document'));

    await waitFor(() => {
      expect(mockApi.put).toHaveBeenCalledWith('/documents/doc1', {
        content: '{"sections":[]}'
      });
    });
  });

  it('handles document export', async () => {
    const mockDocument = {
      id: 'doc1',
      title: 'Test Document',
      type: 'PDD',
      content: '{"sections":[]}',
      version: 1
    };

    mockApi.get.mockResolvedValue({ data: mockDocument });
    mockApi.post.mockResolvedValue({ 
      data: { 
        content: 'PDF content',
        mimeType: 'application/pdf'
      } 
    });

    // Mock URL.createObjectURL and document.createElement
    global.URL.createObjectURL = jest.fn(() => 'blob:url');
    global.URL.revokeObjectURL = jest.fn();
    
    const mockClick = jest.fn();
    const mockCreateElement = jest.spyOn(document, 'createElement').mockReturnValue({
      href: '',
      download: '',
      click: mockClick,
    } as any);

    jest.doMock('react-router-dom', () => ({
      ...jest.requireActual('react-router-dom'),
      useParams: () => ({ documentId: 'doc1' }),
      useSearchParams: () => [new URLSearchParams()],
    }));

    const { DocumentStudioPage: DocumentStudioPageWithMock } = await import('../DocumentStudioPage');
    
    renderWithRouter(<DocumentStudioPageWithMock />);

    await waitFor(() => {
      expect(screen.getByTestId('document-editor')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Export PDF'));

    await waitFor(() => {
      expect(mockApi.post).toHaveBeenCalledWith('/documents/doc1/export', {
        format: 'pdf',
        includeMetadata: true
      });
      expect(mockClick).toHaveBeenCalled();
    });

    mockCreateElement.mockRestore();
  });

  it('displays error state when API calls fail', async () => {
    mockApi.get.mockRejectedValue(new Error('API Error'));

    renderWithRouter(<DocumentStudioPage />);

    await waitFor(() => {
      expect(screen.getByText('Failed to load data')).toBeInTheDocument();
      expect(screen.getByText('Retry')).toBeInTheDocument();
    });
  });

  it('shows generating state during document generation', async () => {
    mockApi.get.mockResolvedValue({ data: [] });
    mockApi.post.mockImplementation(() => new Promise(() => {})); // Never resolves

    jest.doMock('react-router-dom', () => ({
      ...jest.requireActual('react-router-dom'),
      useParams: () => ({}),
      useSearchParams: () => [new URLSearchParams('transcriptId=t1&type=PDD')],
    }));

    const { DocumentStudioPage: DocumentStudioPageWithMock } = await import('../DocumentStudioPage');
    
    renderWithRouter(<DocumentStudioPageWithMock />);

    await waitFor(() => {
      expect(screen.getByText('Generating document...')).toBeInTheDocument();
    });
  });
});