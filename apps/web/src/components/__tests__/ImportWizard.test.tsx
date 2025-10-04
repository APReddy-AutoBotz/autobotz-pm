import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { ImportWizard } from '../ImportWizard';

// Mock the useApi hook
const mockApiCall = vi.fn();
vi.mock('../../hooks/useApi', () => ({
  useApi: () => ({
    apiCall: mockApiCall
  })
}));

// Mock FileReader
const mockFileReader = {
  readAsText: vi.fn(),
  result: '',
  onload: null as any,
  onerror: null as any
};

Object.defineProperty(global, 'FileReader', {
  writable: true,
  value: vi.fn(() => mockFileReader)
});

describe('ImportWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFileReader.result = '';
  });

  it('renders upload step initially', () => {
    render(<ImportWizard />);
    
    expect(screen.getByText('Upload File')).toBeInTheDocument();
    expect(screen.getByText('Drop files here or click to browse')).toBeInTheDocument();
  });

  it('shows step indicator with correct steps', () => {
    render(<ImportWizard />);
    
    expect(screen.getByText('Upload File')).toBeInTheDocument();
    expect(screen.getByText('Field Mapping')).toBeInTheDocument();
    expect(screen.getByText('Preview')).toBeInTheDocument();
    expect(screen.getByText('Import')).toBeInTheDocument();
    expect(screen.getByText('Complete')).toBeInTheDocument();
  });

  it('handles CSV file selection and moves to mapping step', async () => {
    const csvContent = 'Title,Description,Status\nTask 1,Description 1,TODO\nTask 2,Description 2,DONE';
    
    // Mock successful field mapping API call
    mockApiCall.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        suggestedMapping: {
          'Title': 'title',
          'Description': 'description',
          'Status': 'status'
        },
        availableFields: ['title', 'description', 'status', 'priority', 'dueDate', 'assigneeEmail', 'projectName', 'boardName', 'listName']
      })
    });

    render(<ImportWizard />);
    
    // Create a mock file
    const file = new File([csvContent], 'test.csv', { type: 'text/csv' });
    
    // Mock file.text() method
    vi.spyOn(file, 'text').mockResolvedValue(csvContent);
    
    // Find file input and trigger file selection
    const fileInput = screen.getByRole('button', { name: /drop files here or click to browse/i }).querySelector('input[type="file"]') as HTMLInputElement;
    
    // Simulate file selection
    Object.defineProperty(fileInput, 'files', {
      value: [file],
      writable: false,
    });
    
    fireEvent.change(fileInput);
    
    await waitFor(() => {
      expect(screen.getByText('Map CSV Fields')).toBeInTheDocument();
    });
    
    expect(mockApiCall).toHaveBeenCalledWith('/import/field-mapping', {
      method: 'POST',
      body: JSON.stringify({ headers: ['Title', 'Description', 'Status'] })
    });
  });

  it('handles Trello JSON file selection and skips mapping step', async () => {
    const trelloContent = JSON.stringify({
      name: 'Test Board',
      lists: [{ id: '1', name: 'To Do', pos: 1, closed: false }],
      cards: [{ id: '1', name: 'Test Card', idList: '1', pos: 1, closed: false }]
    });
    
    render(<ImportWizard />);
    
    // Create a mock file
    const file = new File([trelloContent], 'test.json', { type: 'application/json' });
    
    // Mock file.text() method
    vi.spyOn(file, 'text').mockResolvedValue(trelloContent);
    
    // Find file input and trigger file selection
    const fileInput = screen.getByRole('button', { name: /drop files here or click to browse/i }).querySelector('input[type="file"]') as HTMLInputElement;
    
    // Simulate file selection
    Object.defineProperty(fileInput, 'files', {
      value: [file],
      writable: false,
    });
    
    fireEvent.change(fileInput);
    
    await waitFor(() => {
      expect(screen.getByText('Preview Import Data')).toBeInTheDocument();
    });
  });

  it('shows field mapping options for CSV', async () => {
    const csvContent = 'Title,Description,Status\nTask 1,Description 1,TODO';
    
    mockApiCall.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        suggestedMapping: {
          'Title': 'title',
          'Description': 'description',
          'Status': 'status'
        },
        availableFields: ['title', 'description', 'status', 'priority', 'dueDate', 'assigneeEmail', 'projectName', 'boardName', 'listName']
      })
    });

    render(<ImportWizard />);
    
    const file = new File([csvContent], 'test.csv', { type: 'text/csv' });
    vi.spyOn(file, 'text').mockResolvedValue(csvContent);
    
    const fileInput = screen.getByRole('button', { name: /drop files here or click to browse/i }).querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(fileInput, 'files', { value: [file], writable: false });
    fireEvent.change(fileInput);
    
    await waitFor(() => {
      expect(screen.getByText('Map CSV Fields')).toBeInTheDocument();
    });
    
    // Check that field mapping dropdowns are present
    expect(screen.getByText('CSV Column: "Title"')).toBeInTheDocument();
    expect(screen.getByText('CSV Column: "Description"')).toBeInTheDocument();
    expect(screen.getByText('CSV Column: "Status"')).toBeInTheDocument();
    
    // Check import options
    expect(screen.getByText('Create missing projects')).toBeInTheDocument();
    expect(screen.getByText('Create missing boards')).toBeInTheDocument();
    expect(screen.getByText('Create missing lists')).toBeInTheDocument();
  });

  it('handles preview generation', async () => {
    const csvContent = 'Title,Description,Status\nTask 1,Description 1,TODO';
    
    // Mock field mapping API call
    mockApiCall.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        suggestedMapping: { 'Title': 'title', 'Description': 'description', 'Status': 'status' },
        availableFields: ['title', 'description', 'status']
      })
    });
    
    // Mock preview API call
    mockApiCall.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        preview: [
          { title: 'Task 1', description: 'Description 1', status: 'TODO', projectName: 'Default Project' }
        ],
        errors: []
      })
    });

    render(<ImportWizard />);
    
    const file = new File([csvContent], 'test.csv', { type: 'text/csv' });
    vi.spyOn(file, 'text').mockResolvedValue(csvContent);
    
    const fileInput = screen.getByRole('button', { name: /drop files here or click to browse/i }).querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(fileInput, 'files', { value: [file], writable: false });
    fireEvent.change(fileInput);
    
    await waitFor(() => {
      expect(screen.getByText('Map CSV Fields')).toBeInTheDocument();
    });
    
    // Click preview button
    const previewButton = screen.getByText('Preview Import');
    fireEvent.click(previewButton);
    
    await waitFor(() => {
      expect(screen.getByText('Preview Import Data')).toBeInTheDocument();
    });
    
    expect(mockApiCall).toHaveBeenCalledWith('/import/preview', {
      method: 'POST',
      body: JSON.stringify({
        data: csvContent,
        options: {
          format: 'csv',
          preview: true,
          fieldMapping: { 'Title': 'title', 'Description': 'description', 'Status': 'status' },
          createMissingProjects: true,
          createMissingBoards: true,
          createMissingLists: true
        }
      })
    });
  });

  it('handles import execution', async () => {
    const csvContent = 'Title,Description,Status\nTask 1,Description 1,TODO';
    
    // Mock field mapping API call
    mockApiCall.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        suggestedMapping: { 'Title': 'title', 'Description': 'description', 'Status': 'status' },
        availableFields: ['title', 'description', 'status']
      })
    });
    
    // Mock preview API call
    mockApiCall.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        preview: [{ title: 'Task 1', description: 'Description 1', status: 'TODO' }],
        errors: []
      })
    });
    
    // Mock import API call
    mockApiCall.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        message: 'Data imported successfully',
        result: {
          success: true,
          imported: { projects: 1, boards: 1, lists: 1, tasks: 1, comments: 0 },
          errors: []
        }
      })
    });

    render(<ImportWizard />);
    
    const file = new File([csvContent], 'test.csv', { type: 'text/csv' });
    vi.spyOn(file, 'text').mockResolvedValue(csvContent);
    
    const fileInput = screen.getByRole('button', { name: /drop files here or click to browse/i }).querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(fileInput, 'files', { value: [file], writable: false });
    fireEvent.change(fileInput);
    
    await waitFor(() => {
      expect(screen.getByText('Map CSV Fields')).toBeInTheDocument();
    });
    
    // Click preview button
    fireEvent.click(screen.getByText('Preview Import'));
    
    await waitFor(() => {
      expect(screen.getByText('Preview Import Data')).toBeInTheDocument();
    });
    
    // Click import button
    fireEvent.click(screen.getByText('Start Import'));
    
    await waitFor(() => {
      expect(screen.getByText('Import Completed Successfully!')).toBeInTheDocument();
    });
    
    expect(mockApiCall).toHaveBeenCalledWith('/import', {
      method: 'POST',
      body: JSON.stringify({
        data: csvContent,
        options: {
          format: 'csv',
          preview: false,
          fieldMapping: { 'Title': 'title', 'Description': 'description', 'Status': 'status' },
          createMissingProjects: true,
          createMissingBoards: true,
          createMissingLists: true
        }
      })
    });
  });

  it('displays import results with statistics', async () => {
    const csvContent = 'Title,Description,Status\nTask 1,Description 1,TODO';
    
    mockApiCall
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          suggestedMapping: { 'Title': 'title' },
          availableFields: ['title']
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          preview: [{ title: 'Task 1' }],
          errors: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          message: 'Data imported successfully',
          result: {
            success: true,
            imported: { projects: 2, boards: 3, lists: 5, tasks: 10, comments: 0 },
            errors: [{ message: 'Warning: Some data was skipped' }]
          }
        })
      });

    render(<ImportWizard />);
    
    const file = new File([csvContent], 'test.csv', { type: 'text/csv' });
    vi.spyOn(file, 'text').mockResolvedValue(csvContent);
    
    const fileInput = screen.getByRole('button', { name: /drop files here or click to browse/i }).querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(fileInput, 'files', { value: [file], writable: false });
    fireEvent.change(fileInput);
    
    await waitFor(() => fireEvent.click(screen.getByText('Preview Import')));
    await waitFor(() => fireEvent.click(screen.getByText('Start Import')));
    
    await waitFor(() => {
      expect(screen.getByText('Import Completed Successfully!')).toBeInTheDocument();
      expect(screen.getByText('Projects: 2')).toBeInTheDocument();
      expect(screen.getByText('Boards: 3')).toBeInTheDocument();
      expect(screen.getByText('Lists: 5')).toBeInTheDocument();
      expect(screen.getByText('Tasks: 10')).toBeInTheDocument();
      expect(screen.getByText('Import completed with 1 warnings:')).toBeInTheDocument();
    });
  });

  it('handles import errors gracefully', async () => {
    const csvContent = 'Title,Description,Status\nTask 1,Description 1,TODO';
    
    mockApiCall
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          suggestedMapping: { 'Title': 'title' },
          availableFields: ['title']
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          preview: [{ title: 'Task 1' }],
          errors: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: false,
          message: 'Import failed',
          result: {
            success: false,
            imported: { projects: 0, boards: 0, lists: 0, tasks: 0, comments: 0 },
            errors: [{ message: 'Database connection failed' }]
          }
        })
      });

    render(<ImportWizard />);
    
    const file = new File([csvContent], 'test.csv', { type: 'text/csv' });
    vi.spyOn(file, 'text').mockResolvedValue(csvContent);
    
    const fileInput = screen.getByRole('button', { name: /drop files here or click to browse/i }).querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(fileInput, 'files', { value: [file], writable: false });
    fireEvent.change(fileInput);
    
    await waitFor(() => fireEvent.click(screen.getByText('Preview Import')));
    await waitFor(() => fireEvent.click(screen.getByText('Start Import')));
    
    await waitFor(() => {
      expect(screen.getByText('Import Failed')).toBeInTheDocument();
      expect(screen.getByText('Database connection failed')).toBeInTheDocument();
    });
  });

  it('allows resetting the wizard', async () => {
    const csvContent = 'Title,Description,Status\nTask 1,Description 1,TODO';
    
    mockApiCall
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          suggestedMapping: { 'Title': 'title' },
          availableFields: ['title']
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          preview: [{ title: 'Task 1' }],
          errors: []
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          success: true,
          result: {
            success: true,
            imported: { projects: 1, boards: 1, lists: 1, tasks: 1, comments: 0 },
            errors: []
          }
        })
      });

    render(<ImportWizard />);
    
    const file = new File([csvContent], 'test.csv', { type: 'text/csv' });
    vi.spyOn(file, 'text').mockResolvedValue(csvContent);
    
    const fileInput = screen.getByRole('button', { name: /drop files here or click to browse/i }).querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(fileInput, 'files', { value: [file], writable: false });
    fireEvent.change(fileInput);
    
    await waitFor(() => fireEvent.click(screen.getByText('Preview Import')));
    await waitFor(() => fireEvent.click(screen.getByText('Start Import')));
    
    await waitFor(() => {
      expect(screen.getByText('Import Completed Successfully!')).toBeInTheDocument();
    });
    
    // Click reset button
    fireEvent.click(screen.getByText('Import Another File'));
    
    // Should be back to upload step
    expect(screen.getByText('Drop files here or click to browse')).toBeInTheDocument();
  });
});