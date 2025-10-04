import React, { useState, useEffect } from 'react';
import { Button } from '@autobotz-pm/ui';
import { useApi } from '../hooks/useApi';
import { Download, FileText, Database, AlertCircle, CheckCircle, Loader } from 'lucide-react';

interface ExportOptions {
  format: 'csv' | 'json';
  includeProjects?: boolean;
  includeBoards?: boolean;
  includeTasks?: boolean;
  includeComments?: boolean;
  includeAttachments?: boolean;
  projectIds?: string[];
  boardIds?: string[];
}

interface Project {
  id: string;
  name: string;
  boards: Board[];
}

interface Board {
  id: string;
  name: string;
  projectId: string;
}

export const ExportInterface: React.FC = () => {
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    format: 'json',
    includeProjects: true,
    includeBoards: true,
    includeTasks: true,
    includeComments: true,
    includeAttachments: false
  });
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [selectedBoards, setSelectedBoards] = useState<string[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);

  const { apiCall } = useApi();

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      setIsLoadingProjects(true);
      const response = await apiCall('/projects');
      
      if (response.ok) {
        const projectsData = await response.json();
        
        // Load boards for each project
        const projectsWithBoards = await Promise.all(
          projectsData.map(async (project: any) => {
            const boardsResponse = await apiCall(`/projects/${project.id}/boards`);
            const boards = boardsResponse.ok ? await boardsResponse.json() : [];
            return { ...project, boards };
          })
        );
        
        setProjects(projectsWithBoards);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
    } finally {
      setIsLoadingProjects(false);
    }
  };

  const handleProjectSelection = (projectId: string, selected: boolean) => {
    if (selected) {
      setSelectedProjects(prev => [...prev, projectId]);
      // Auto-select all boards in the project
      const project = projects.find(p => p.id === projectId);
      if (project) {
        const projectBoardIds = project.boards.map(b => b.id);
        setSelectedBoards(prev => [...prev, ...projectBoardIds.filter(id => !prev.includes(id))]);
      }
    } else {
      setSelectedProjects(prev => prev.filter(id => id !== projectId));
      // Deselect all boards in the project
      const project = projects.find(p => p.id === projectId);
      if (project) {
        const projectBoardIds = project.boards.map(b => b.id);
        setSelectedBoards(prev => prev.filter(id => !projectBoardIds.includes(id)));
      }
    }
  };

  const handleBoardSelection = (boardId: string, selected: boolean) => {
    if (selected) {
      setSelectedBoards(prev => [...prev, boardId]);
    } else {
      setSelectedBoards(prev => prev.filter(id => id !== boardId));
      
      // If no boards are selected for a project, deselect the project
      const board = projects.flatMap(p => p.boards).find(b => b.id === boardId);
      if (board) {
        const project = projects.find(p => p.id === board.projectId);
        if (project) {
          const remainingBoardsInProject = selectedBoards.filter(id => 
            id !== boardId && project.boards.some(b => b.id === id)
          );
          if (remainingBoardsInProject.length === 0) {
            setSelectedProjects(prev => prev.filter(id => id !== board.projectId));
          }
        }
      }
    }
  };

  const handleExport = async () => {
    setIsExporting(true);
    setExportStatus('idle');
    setError(null);

    try {
      const options: ExportOptions = {
        ...exportOptions,
        projectIds: selectedProjects.length > 0 ? selectedProjects : undefined,
        boardIds: selectedBoards.length > 0 ? selectedBoards : undefined
      };

      const response = await apiCall('/export', {
        method: 'POST',
        body: JSON.stringify({ options })
      });

      if (response.ok) {
        // Get the filename from the Content-Disposition header
        const contentDisposition = response.headers.get('Content-Disposition');
        const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
        const filename = filenameMatch ? filenameMatch[1] : `export_${Date.now()}.${options.format}`;

        // Create blob and download
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);

        setExportStatus('success');
      } else {
        const errorData = await response.json();
        setError(errorData.error?.message || 'Export failed');
        setExportStatus('error');
      }
    } catch (err) {
      setError('Export failed');
      setExportStatus('error');
    } finally {
      setIsExporting(false);
    }
  };

  const getSelectedProjectsCount = () => selectedProjects.length;
  const getSelectedBoardsCount = () => selectedBoards.length;
  const getTotalTasksEstimate = () => {
    // This is a rough estimate - in a real app you might want to fetch actual counts
    return selectedBoards.length * 10; // Assume ~10 tasks per board
  };

  return (
    <div className="space-y-8">
      {/* Export Format Selection */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Export Format</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            className={`border-2 rounded-lg p-4 cursor-pointer transition-colors ${
              exportOptions.format === 'json'
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
            onClick={() => setExportOptions(prev => ({ ...prev, format: 'json' }))}
          >
            <div className="flex items-center space-x-3">
              <Database className="w-6 h-6 text-blue-500" />
              <div>
                <h4 className="font-medium text-gray-900">JSON Export</h4>
                <p className="text-sm text-gray-600">Complete data structure with all relationships</p>
              </div>
            </div>
          </div>
          
          <div
            className={`border-2 rounded-lg p-4 cursor-pointer transition-colors ${
              exportOptions.format === 'csv'
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
            onClick={() => setExportOptions(prev => ({ ...prev, format: 'csv' }))}
          >
            <div className="flex items-center space-x-3">
              <FileText className="w-6 h-6 text-green-500" />
              <div>
                <h4 className="font-medium text-gray-900">CSV Export</h4>
                <p className="text-sm text-gray-600">Flattened task data for spreadsheet analysis</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Data Selection */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">What to Include</h3>
        <div className="space-y-3">
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={exportOptions.includeProjects}
              onChange={(e) => setExportOptions(prev => ({
                ...prev,
                includeProjects: e.target.checked
              }))}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <span className="ml-2 text-sm text-gray-700">Project information</span>
          </label>
          
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={exportOptions.includeBoards}
              onChange={(e) => setExportOptions(prev => ({
                ...prev,
                includeBoards: e.target.checked
              }))}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <span className="ml-2 text-sm text-gray-700">Board and list structure</span>
          </label>
          
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={exportOptions.includeTasks}
              onChange={(e) => setExportOptions(prev => ({
                ...prev,
                includeTasks: e.target.checked
              }))}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <span className="ml-2 text-sm text-gray-700">Tasks and subtasks</span>
          </label>
          
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={exportOptions.includeComments}
              onChange={(e) => setExportOptions(prev => ({
                ...prev,
                includeComments: e.target.checked
              }))}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <span className="ml-2 text-sm text-gray-700">Comments and discussions</span>
          </label>
          
          <label className="flex items-center">
            <input
              type="checkbox"
              checked={exportOptions.includeAttachments}
              onChange={(e) => setExportOptions(prev => ({
                ...prev,
                includeAttachments: e.target.checked
              }))}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <span className="ml-2 text-sm text-gray-700">Attachment metadata (file content not included)</span>
          </label>
        </div>
      </div>

      {/* Project and Board Selection */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Filter by Projects and Boards</h3>
        <p className="text-sm text-gray-600 mb-4">
          Leave unselected to export all data, or select specific projects and boards to export.
        </p>
        
        {isLoadingProjects ? (
          <div className="flex items-center justify-center py-8">
            <Loader className="w-6 h-6 animate-spin text-gray-400" />
            <span className="ml-2 text-sm text-gray-600">Loading projects...</span>
          </div>
        ) : (
          <div className="space-y-4 max-h-96 overflow-y-auto border border-gray-200 rounded-lg p-4">
            {projects.map(project => (
              <div key={project.id} className="space-y-2">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={selectedProjects.includes(project.id)}
                    onChange={(e) => handleProjectSelection(project.id, e.target.checked)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 font-medium text-gray-900">{project.name}</span>
                  <span className="ml-2 text-sm text-gray-500">({project.boards.length} boards)</span>
                </label>
                
                {project.boards.length > 0 && (
                  <div className="ml-6 space-y-1">
                    {project.boards.map(board => (
                      <label key={board.id} className="flex items-center">
                        <input
                          type="checkbox"
                          checked={selectedBoards.includes(board.id)}
                          onChange={(e) => handleBoardSelection(board.id, e.target.checked)}
                          className="h-3 w-3 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                        <span className="ml-2 text-sm text-gray-700">{board.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
            
            {projects.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-4">
                No projects found. Create some projects first to export data.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Export Summary */}
      <div className="bg-gray-50 rounded-lg p-4">
        <h4 className="text-sm font-medium text-gray-900 mb-3">Export Summary</h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div>
            <span className="text-gray-600">Format:</span>
            <span className="ml-1 font-medium text-gray-900 uppercase">{exportOptions.format}</span>
          </div>
          <div>
            <span className="text-gray-600">Projects:</span>
            <span className="ml-1 font-medium text-gray-900">
              {getSelectedProjectsCount() || 'All'}
            </span>
          </div>
          <div>
            <span className="text-gray-600">Boards:</span>
            <span className="ml-1 font-medium text-gray-900">
              {getSelectedBoardsCount() || 'All'}
            </span>
          </div>
          <div>
            <span className="text-gray-600">Est. Tasks:</span>
            <span className="ml-1 font-medium text-gray-900">
              {selectedBoards.length > 0 ? getTotalTasksEstimate() : 'All'}
            </span>
          </div>
        </div>
      </div>

      {/* Status Messages */}
      {exportStatus === 'success' && (
        <div className="flex items-center space-x-2 text-green-600 text-sm bg-green-50 border border-green-200 rounded-md p-3">
          <CheckCircle className="w-4 h-4" />
          <span>Export completed successfully! Your download should start automatically.</span>
        </div>
      )}

      {exportStatus === 'error' && error && (
        <div className="flex items-center space-x-2 text-red-600 text-sm bg-red-50 border border-red-200 rounded-md p-3">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {/* Export Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleExport}
          disabled={isExporting || isLoadingProjects}
          className="flex items-center space-x-2"
        >
          {isExporting ? (
            <>
              <Loader className="w-4 h-4 animate-spin" />
              <span>Exporting...</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" />
              <span>Export Data</span>
            </>
          )}
        </Button>
      </div>
    </div>
  );
};