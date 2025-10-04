import { render, screen, fireEvent } from '@testing-library/react';
import { vi, describe, it, expect } from 'vitest';
import { ImportExportPage } from '../ImportExportPage';

// Mock the child components
vi.mock('../../components/ImportWizard', () => ({
  ImportWizard: () => <div data-testid="import-wizard">Import Wizard Component</div>
}));

vi.mock('../../components/ExportInterface', () => ({
  ExportInterface: () => <div data-testid="export-interface">Export Interface Component</div>
}));

describe('ImportExportPage', () => {
  it('renders page title and description', () => {
    render(<ImportExportPage />);
    
    expect(screen.getByText('Import & Export')).toBeInTheDocument();
    expect(screen.getByText('Import data from other tools or export your organization\'s data for backup or migration.')).toBeInTheDocument();
  });

  it('renders tab navigation', () => {
    render(<ImportExportPage />);
    
    expect(screen.getAllByText('Import Data')).toHaveLength(2); // Tab and heading
    expect(screen.getAllByText('Export Data')).toHaveLength(1); // Just tab
  });

  it('shows import tab by default', () => {
    render(<ImportExportPage />);
    
    const importTab = screen.getAllByText('Import Data')[0].closest('button');
    const exportTab = screen.getAllByText('Export Data')[0].closest('button');
    
    expect(importTab).toHaveClass('border-blue-500', 'text-blue-600');
    expect(exportTab).toHaveClass('border-transparent', 'text-gray-500');
    
    expect(screen.getByTestId('import-wizard')).toBeInTheDocument();
    expect(screen.queryByTestId('export-interface')).not.toBeInTheDocument();
  });

  it('switches to export tab when clicked', () => {
    render(<ImportExportPage />);
    
    const exportTab = screen.getAllByText('Export Data')[0].closest('button');
    fireEvent.click(exportTab!);
    
    const importTab = screen.getAllByText('Import Data')[0].closest('button');
    
    expect(exportTab).toHaveClass('border-blue-500', 'text-blue-600');
    expect(importTab).toHaveClass('border-transparent', 'text-gray-500');
    
    expect(screen.getByTestId('export-interface')).toBeInTheDocument();
    expect(screen.queryByTestId('import-wizard')).not.toBeInTheDocument();
  });

  it('switches back to import tab', () => {
    render(<ImportExportPage />);
    
    // Switch to export first
    const exportTab = screen.getAllByText('Export Data')[0].closest('button');
    fireEvent.click(exportTab!);
    
    // Switch back to import
    const importTab = screen.getAllByText('Import Data')[0].closest('button');
    fireEvent.click(importTab!);
    
    expect(importTab).toHaveClass('border-blue-500', 'text-blue-600');
    expect(exportTab).toHaveClass('border-transparent', 'text-gray-500');
    
    expect(screen.getByTestId('import-wizard')).toBeInTheDocument();
    expect(screen.queryByTestId('export-interface')).not.toBeInTheDocument();
  });

  it('renders import information cards', () => {
    render(<ImportExportPage />);
    
    expect(screen.getByText('CSV Import')).toBeInTheDocument();
    expect(screen.getByText('Import tasks from a CSV file with customizable field mapping.')).toBeInTheDocument();
    expect(screen.getByText('• Supports task title, description, status, priority')).toBeInTheDocument();
    
    expect(screen.getByText('Trello Import')).toBeInTheDocument();
    expect(screen.getByText('Import boards, lists, and cards from Trello JSON export.')).toBeInTheDocument();
    expect(screen.getByText('• Complete board structure')).toBeInTheDocument();
  });

  it('renders export information when on export tab', () => {
    render(<ImportExportPage />);
    
    // Switch to export tab
    const exportTab = screen.getAllByText('Export Data')[0].closest('button');
    fireEvent.click(exportTab!);
    
    expect(screen.getAllByText('Export Data')).toHaveLength(2); // Tab and heading
    expect(screen.getByText('Export your organization\'s data in CSV or JSON format. You can filter by projects and boards.')).toBeInTheDocument();
  });

  it('has proper tab styling and icons', () => {
    render(<ImportExportPage />);
    
    // Check for icons in tabs
    const importTab = screen.getAllByText('Import Data')[0].closest('button');
    const exportTab = screen.getAllByText('Export Data')[0].closest('button');
    
    // Icons should be present (we can't easily test the actual icon components, but we can check the structure)
    expect(importTab?.querySelector('svg')).toBeInTheDocument();
    expect(exportTab?.querySelector('svg')).toBeInTheDocument();
  });

  it('maintains tab state when switching', () => {
    render(<ImportExportPage />);
    
    // Start on import tab
    expect(screen.getByTestId('import-wizard')).toBeInTheDocument();
    
    // Switch to export
    fireEvent.click(screen.getAllByText('Export Data')[0]);
    expect(screen.getByTestId('export-interface')).toBeInTheDocument();
    
    // Switch back to import
    fireEvent.click(screen.getAllByText('Import Data')[0]);
    expect(screen.getByTestId('import-wizard')).toBeInTheDocument();
    
    // Switch to export again
    fireEvent.click(screen.getAllByText('Export Data')[0]);
    expect(screen.getByTestId('export-interface')).toBeInTheDocument();
  });

  it('renders with proper layout structure', () => {
    render(<ImportExportPage />);
    
    // Check main container structure
    const mainContainer = screen.getByText('Import & Export').closest('div')?.parentElement;
    expect(mainContainer).toHaveClass('px-4', 'py-6', 'sm:px-0');
    
    // Check tab content container
    const tabContent = screen.getByTestId('import-wizard').closest('div');
    expect(tabContent?.parentElement?.parentElement).toHaveClass('bg-white', 'rounded-lg', 'shadow');
  });
});