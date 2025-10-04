import React, { useState, useCallback } from 'react';
import { FileUpload, Button } from '@autobotz-pm/ui';
import { useApi } from '../hooks/useApi';
import { AlertCircle, CheckCircle, ArrowRight } from 'lucide-react';

interface ImportOptions {
  format: 'csv' | 'trello-json' | 'jira-json';
  preview?: boolean;
  fieldMapping?: Record<string, string>;
  createMissingProjects?: boolean;
  createMissingBoards?: boolean;
  createMissingLists?: boolean;
  skipInvalidRows?: boolean;
  validateOnly?: boolean;
  batchSize?: number;
  timeout?: number;
}

interface ImportResult {
  success: boolean;
  imported: {
    projects: number;
    boards: number;
    lists: number;
    tasks: number;
    comments: number;
  };
  errors: Array<{
    row?: number;
    field?: string;
    message: string;
    data?: any;
    severity: 'error' | 'warning';
  }>;
  warnings: Array<{
    row?: number;
    field?: string;
    message: string;
    data?: any;
  }>;
  preview?: any[];
  validationSummary?: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    skippedRows: number;
  };
  processingTime?: number;
  estimatedTime?: number;
}

type WizardStep = 'upload' | 'mapping' | 'preview' | 'import' | 'complete';

interface ProgressState {
  isVisible: boolean;
  progress: number;
  message: string;
  estimatedTimeRemaining?: number;
}

export const ImportWizard: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<WizardStep>('upload');
  const [, setSelectedFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [importFormat, setImportFormat] = useState<'csv' | 'trello-json' | 'jira-json'>('csv');
  const [fieldMapping, setFieldMapping] = useState<Record<string, string>>({});
  const [, setSuggestedMapping] = useState<Record<string, string>>({});
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [previewData, setPreviewData] = useState<any>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progressState, setProgressState] = useState<ProgressState>({
    isVisible: false,
    progress: 0,
    message: ''
  });
  const [importOptions, setImportOptions] = useState({
    createMissingProjects: true,
    createMissingBoards: true,
    createMissingLists: true,
    skipInvalidRows: false,
    batchSize: 100,
    timeout: 300000
  });

  const { apiCall } = useApi();

  const availableFields = [
    { value: 'title', label: 'Task Title' },
    { value: 'description', label: 'Description' },
    { value: 'status', label: 'Status' },
    { value: 'priority', label: 'Priority' },
    { value: 'dueDate', label: 'Due Date' },
    { value: 'assigneeEmail', label: 'Assignee Email' },
    { value: 'projectName', label: 'Project Name' },
    { value: 'boardName', label: 'Board Name' },
    { value: 'listName', label: 'List Name' }
  ];

  const handleFileSelect = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    setSelectedFile(file);
    setError(null);

    // Determine format based on file extension and content
    let format: 'csv' | 'trello-json' | 'jira-json' = 'csv';
    if (file.name.toLowerCase().endsWith('.json')) {
      // Try to detect if it's Jira or Trello JSON
      try {
        const content = await file.text();
        const jsonData = JSON.parse(content);
        if (jsonData.issues && Array.isArray(jsonData.issues)) {
          format = 'jira-json';
        } else if (jsonData.name && jsonData.lists && jsonData.cards) {
          format = 'trello-json';
        }
        setFileContent(content);
      } catch {
        format = 'trello-json'; // Default to Trello if JSON parsing fails
      }
    }
    setImportFormat(format);

    try {
      const content = await file.text();
      setFileContent(content);

      if (format === 'csv') {
        // Parse CSV headers
        const lines = content.trim().split('\n');
        if (lines.length > 0) {
          const headers = parseCSVLine(lines[0]);
          setCsvHeaders(headers);
          
          // Get suggested field mapping
          const response = await apiCall('/import/field-mapping', {
            method: 'POST',
            body: JSON.stringify({ headers })
          });
          
          if (response.ok) {
            const data = await response.json();
            setSuggestedMapping(data.suggestedMapping);
            setFieldMapping(data.suggestedMapping);
          }
        }
        setCurrentStep('mapping');
      } else {
        // For Trello JSON, skip mapping step
        setCurrentStep('preview');
      }
    } catch (err) {
      setError('Failed to read file content');
    }
  }, [apiCall]);

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    let i = 0;

    while (i < line.length) {
      const char = line[i];
      
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 2;
        } else {
          inQuotes = !inQuotes;
          i++;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
        i++;
      } else {
        current += char;
        i++;
      }
    }
    
    result.push(current.trim());
    return result;
  };

  const handlePreview = async () => {
    if (!fileContent) return;

    setIsLoading(true);
    setError(null);

    try {
      const options: ImportOptions = {
        format: importFormat,
        preview: true,
        ...(importFormat === 'csv' && { fieldMapping }),
        ...importOptions
      };

      const response = await apiCall('/import/preview', {
        method: 'POST',
        body: JSON.stringify({
          data: fileContent,
          options
        })
      });

      if (response.ok) {
        const result = await response.json();
        setPreviewData(result.preview);
        setImportResult(result);
        setCurrentStep('preview');
      } else {
        const errorData = await response.json();
        setError(errorData.error?.message || 'Preview failed');
      }
    } catch (err) {
      setError('Failed to generate preview');
    } finally {
      setIsLoading(false);
    }
  };

  const handleImport = async () => {
    if (!fileContent) return;

    setIsLoading(true);
    setError(null);
    setProgressState({
      isVisible: true,
      progress: 0,
      message: 'Starting import...'
    });

    try {
      const options: ImportOptions = {
        format: importFormat,
        preview: false,
        ...(importFormat === 'csv' && { fieldMapping }),
        ...importOptions
      };

      // Estimate processing time based on preview data
      const estimatedTime = importResult?.estimatedTime || 5000;
      let progressInterval: NodeJS.Timeout;

      // Simulate progress for user feedback
      if (estimatedTime > 2000) {
        let currentProgress = 0;
        progressInterval = setInterval(() => {
          currentProgress += Math.random() * 15;
          if (currentProgress > 90) currentProgress = 90;
          
          setProgressState(prev => ({
            ...prev,
            progress: currentProgress,
            message: currentProgress < 30 ? 'Validating data...' :
                    currentProgress < 60 ? 'Creating projects and boards...' :
                    currentProgress < 90 ? 'Importing tasks...' : 'Finalizing import...',
            estimatedTimeRemaining: Math.max(0, Math.round((estimatedTime * (100 - currentProgress)) / 100 / 1000))
          }));
        }, 500);
      }

      const response = await apiCall('/import', {
        method: 'POST',
        body: JSON.stringify({
          data: fileContent,
          options
        })
      });

      if (progressInterval!) {
        clearInterval(progressInterval);
      }

      setProgressState(prev => ({
        ...prev,
        progress: 100,
        message: 'Import completed!'
      }));

      const result = await response.json();
      setImportResult(result.result || result);
      
      // Show success toast
      if (result.success || result.result?.success) {
        // You could add a toast notification here
        console.log('Import completed successfully');
      }
      
      setTimeout(() => {
        setProgressState(prev => ({ ...prev, isVisible: false }));
        setCurrentStep('complete');
      }, 1000);

    } catch (err) {
      setProgressState(prev => ({ ...prev, isVisible: false }));
      setError('Import failed: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setIsLoading(false);
    }
  };

  const resetWizard = () => {
    setCurrentStep('upload');
    setSelectedFile(null);
    setFileContent('');
    setFieldMapping({});
    setSuggestedMapping({});
    setCsvHeaders([]);
    setPreviewData(null);
    setImportResult(null);
    setError(null);
  };

  const renderStepIndicator = () => {
    const steps = [
      { key: 'upload', label: 'Upload File' },
      ...(importFormat === 'csv' ? [{ key: 'mapping', label: 'Field Mapping' }] : []),
      { key: 'preview', label: 'Preview' },
      { key: 'import', label: 'Import' },
      { key: 'complete', label: 'Complete' }
    ];

    const currentIndex = steps.findIndex(step => step.key === currentStep);

    return (
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {steps.map((step, index) => (
            <div key={step.key} className="flex items-center">
              <div
                className={`flex items-center justify-center w-8 h-8 rounded-full border-2 ${
                  index <= currentIndex
                    ? 'border-blue-500 bg-blue-500 text-white'
                    : 'border-gray-300 text-gray-500'
                }`}
              >
                {index < currentIndex ? (
                  <CheckCircle className="w-5 h-5" />
                ) : (
                  <span className="text-sm font-medium">{index + 1}</span>
                )}
              </div>
              <span
                className={`ml-2 text-sm font-medium ${
                  index <= currentIndex ? 'text-blue-600' : 'text-gray-500'
                }`}
              >
                {step.label}
              </span>
              {index < steps.length - 1 && (
                <ArrowRight className="w-4 h-4 text-gray-400 mx-4" />
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderUploadStep = () => (
    <div className="space-y-6">
      <FileUpload
        onFileSelect={handleFileSelect}
        accept=".csv,.json"
        multiple={false}
        maxSize={10 * 1024 * 1024} // 10MB
        maxFiles={1}
      />
      
      {error && (
        <div className="flex items-center space-x-2 text-red-600 text-sm">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );

  const renderMappingStep = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Map CSV Fields</h3>
        <p className="text-sm text-gray-600 mb-6">
          Map your CSV columns to the appropriate fields. Required fields are marked with *.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {csvHeaders.map((header) => (
          <div key={header} className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              CSV Column: "{header}"
            </label>
            <select
              value={fieldMapping[header] || ''}
              onChange={(e) => setFieldMapping(prev => ({
                ...prev,
                [header]: e.target.value
              }))}
              className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">-- Skip this column --</option>
              {availableFields.map(field => (
                <option key={`field-${field.value}`} value={field.value}>
                  {field.label}
                  {(field.value === 'title' || field.value === 'projectName') && ' *'}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div className="border-t pt-6">
        <h4 className="text-sm font-medium text-gray-900 mb-4">Import Options</h4>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h5 className="text-xs font-medium text-gray-700 uppercase tracking-wide">Creation Options</h5>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={importOptions.createMissingProjects}
                  onChange={(e) => setImportOptions(prev => ({
                    ...prev,
                    createMissingProjects: e.target.checked
                  }))}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <span className="ml-2 text-sm text-gray-700">Create missing projects</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={importOptions.createMissingBoards}
                  onChange={(e) => setImportOptions(prev => ({
                    ...prev,
                    createMissingBoards: e.target.checked
                  }))}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <span className="ml-2 text-sm text-gray-700">Create missing boards</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={importOptions.createMissingLists}
                  onChange={(e) => setImportOptions(prev => ({
                    ...prev,
                    createMissingLists: e.target.checked
                  }))}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <span className="ml-2 text-sm text-gray-700">Create missing lists</span>
              </label>
            </div>
            
            <div className="space-y-3">
              <h5 className="text-xs font-medium text-gray-700 uppercase tracking-wide">Error Handling</h5>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={importOptions.skipInvalidRows}
                  onChange={(e) => setImportOptions(prev => ({
                    ...prev,
                    skipInvalidRows: e.target.checked
                  }))}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <span className="ml-2 text-sm text-gray-700">Skip invalid rows</span>
              </label>
              
              <div className="space-y-2">
                <label className="block text-xs font-medium text-gray-700">
                  Batch Size (for large imports)
                </label>
                <select
                  value={importOptions.batchSize}
                  onChange={(e) => setImportOptions(prev => ({
                    ...prev,
                    batchSize: parseInt(e.target.value)
                  }))}
                  className="block w-full px-3 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value={50}>50 rows</option>
                  <option value={100}>100 rows</option>
                  <option value={250}>250 rows</option>
                  <option value={500}>500 rows</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-between">
        <Button variant="secondary" onClick={() => setCurrentStep('upload')}>
          Back
        </Button>
        <Button onClick={handlePreview} disabled={isLoading}>
          {isLoading ? 'Generating Preview...' : 'Preview Import'}
        </Button>
      </div>
    </div>
  );

  const renderPreviewStep = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Preview Import Data</h3>
        <p className="text-sm text-gray-600 mb-6">
          Review the data that will be imported. Make sure everything looks correct before proceeding.
        </p>
      </div>

      {importResult?.errors && importResult.errors.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
          <div className="flex">
            <AlertCircle className="h-5 w-5 text-yellow-400" />
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800">
                Preview Warnings ({importResult.errors.length})
              </h3>
              <div className="mt-2 text-sm text-yellow-700">
                <ul className="list-disc list-inside space-y-1">
                  {importResult.errors.slice(0, 5).map((error, index) => (
                    <li key={`error-${index}-${error.message?.slice(0, 20)}`}>
                      {error.row && `Row ${error.row}: `}
                      {error.field && `${error.field}: `}
                      {error.message}
                    </li>
                  ))}
                  {importResult.errors.length > 5 && (
                    <li>... and {importResult.errors.length - 5} more</li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-gray-50 rounded-lg p-4">
        <h4 className="text-sm font-medium text-gray-900 mb-3">Preview Data</h4>
        {importFormat === 'csv' && Array.isArray(previewData) ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Title</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Project</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Priority</th>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">Assignee</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {previewData.slice(0, 10).map((row, index) => (
                  <tr key={`preview-row-${index}-${row.title || row.projectName || index}`}>
                    <td className="px-3 py-2 text-sm text-gray-900">{row.title || '-'}</td>
                    <td className="px-3 py-2 text-sm text-gray-900">{row.projectName || '-'}</td>
                    <td className="px-3 py-2 text-sm text-gray-900">{row.status || '-'}</td>
                    <td className="px-3 py-2 text-sm text-gray-900">{row.priority || '-'}</td>
                    <td className="px-3 py-2 text-sm text-gray-900">{row.assigneeEmail || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {previewData.length > 10 && (
              <p className="text-xs text-gray-500 mt-2">
                Showing first 10 of {previewData.length} rows
              </p>
            )}
          </div>
        ) : importFormat === 'trello-json' && previewData ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="font-medium">Board Name:</span> {previewData.boardName}
              </div>
              <div>
                <span className="font-medium">Lists:</span> {previewData.listsCount}
              </div>
              <div>
                <span className="font-medium">Cards:</span> {previewData.cardsCount}
              </div>
            </div>
            
            {previewData.lists && (
              <div>
                <h5 className="text-sm font-medium text-gray-700 mb-2">Sample Lists:</h5>
                <ul className="text-sm text-gray-600 space-y-1">
                  {previewData.lists.map((list: any, index: number) => (
                    <li key={`list-${list.id || list.name || index}`}>• {list.name}</li>
                  ))}
                </ul>
              </div>
            )}
            
            {previewData.cards && (
              <div>
                <h5 className="text-sm font-medium text-gray-700 mb-2">Sample Cards:</h5>
                <ul className="text-sm text-gray-600 space-y-1">
                  {previewData.cards.map((card: any, index: number) => (
                    <li key={`card-${card.id || card.name || index}`}>• {card.name} ({card.listName})</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No preview data available</p>
        )}
      </div>

      <div className="flex justify-between">
        <Button 
          variant="secondary" 
          onClick={() => setCurrentStep(importFormat === 'csv' ? 'mapping' : 'upload')}
        >
          Back
        </Button>
        <Button onClick={handleImport} disabled={isLoading}>
          {isLoading ? 'Importing...' : 'Start Import'}
        </Button>
      </div>
    </div>
  );

  const renderProgressIndicator = () => {
    if (!progressState.isVisible) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
          <div className="text-center space-y-4">
            <div className="w-16 h-16 mx-auto">
              <svg className="w-16 h-16 animate-spin text-blue-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Importing Data</h3>
              <p className="text-sm text-gray-600 mb-4">{progressState.message}</p>
              
              <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progressState.progress}%` }}
                ></div>
              </div>
              
              <div className="flex justify-between text-xs text-gray-500">
                <span>{Math.round(progressState.progress)}% complete</span>
                {progressState.estimatedTimeRemaining && (
                  <span>{progressState.estimatedTimeRemaining}s remaining</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderCompleteStep = () => (
    <div className="text-center space-y-6">
      {importResult?.success ? (
        <div className="space-y-4">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto" />
          <h3 className="text-lg font-medium text-gray-900">Import Completed Successfully!</h3>
          
          <div className="bg-green-50 border border-green-200 rounded-md p-4">
            <div className="text-sm text-green-700 space-y-2">
              <div className="grid grid-cols-2 gap-4">
                <div>Projects: {importResult.imported.projects}</div>
                <div>Boards: {importResult.imported.boards}</div>
                <div>Lists: {importResult.imported.lists}</div>
                <div>Tasks: {importResult.imported.tasks}</div>
              </div>
              
              {importResult.validationSummary && (
                <div className="mt-3 pt-3 border-t border-green-200">
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div>Total Rows: {importResult.validationSummary.totalRows}</div>
                    <div>Valid Rows: {importResult.validationSummary.validRows}</div>
                    <div>Invalid Rows: {importResult.validationSummary.invalidRows}</div>
                    <div>Skipped Rows: {importResult.validationSummary.skippedRows}</div>
                  </div>
                </div>
              )}
              
              {importResult.processingTime && (
                <div className="text-xs text-green-600 mt-2">
                  Processing time: {(importResult.processingTime / 1000).toFixed(1)}s
                </div>
              )}
            </div>
          </div>
          
          {/* Show errors (now with severity) */}
          {importResult.errors && importResult.errors.length > 0 && (
            <div className="space-y-3">
              {importResult.errors.filter(e => e.severity === 'error').length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-md p-4">
                  <h4 className="text-sm font-medium text-red-800 mb-2">
                    Errors ({importResult.errors.filter(e => e.severity === 'error').length}):
                  </h4>
                  <ul className="text-sm text-red-700 text-left space-y-1 max-h-32 overflow-y-auto">
                    {importResult.errors.filter(e => e.severity === 'error').slice(0, 5).map((error, index) => (
                      <li key={`error-${index}-${error.message?.slice(0, 20)}`}>
                        {error.row && `Row ${error.row}: `}
                        {error.field && `${error.field}: `}
                        {error.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              
              {importResult.errors.filter(e => e.severity === 'warning').length > 0 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
                  <h4 className="text-sm font-medium text-yellow-800 mb-2">
                    Warnings ({importResult.errors.filter(e => e.severity === 'warning').length}):
                  </h4>
                  <ul className="text-sm text-yellow-700 text-left space-y-1 max-h-32 overflow-y-auto">
                    {importResult.errors.filter(e => e.severity === 'warning').slice(0, 5).map((error, index) => (
                      <li key={`warning-${index}-${error.message?.slice(0, 20)}`}>
                        {error.row && `Row ${error.row}: `}
                        {error.field && `${error.field}: `}
                        {error.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto" />
          <h3 className="text-lg font-medium text-gray-900">Import Failed</h3>
          
          {importResult?.errors && (
            <div className="bg-red-50 border border-red-200 rounded-md p-4">
              <ul className="text-sm text-red-700 text-left space-y-1 max-h-48 overflow-y-auto">
                {importResult.errors.slice(0, 10).map((error, index) => (
                  <li key={`failed-error-${index}-${error.message?.slice(0, 20)}`}>
                    {error.row && `Row ${error.row}: `}
                    {error.field && `${error.field}: `}
                    {error.message}
                  </li>
                ))}
                {importResult.errors.length > 10 && (
                  <li className="text-red-600 font-medium">
                    ... and {importResult.errors.length - 10} more errors
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}

      <Button onClick={resetWizard}>
        Import Another File
      </Button>
    </div>
  );

  return (
    <>
      <div className="max-w-4xl mx-auto">
        {renderStepIndicator()}
        
        {error && currentStep !== 'complete' && (
          <div className="mb-6 flex items-center space-x-2 text-red-600 text-sm bg-red-50 border border-red-200 rounded-md p-3">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
        )}

        {currentStep === 'upload' && renderUploadStep()}
        {currentStep === 'mapping' && renderMappingStep()}
        {currentStep === 'preview' && renderPreviewStep()}
        {currentStep === 'complete' && renderCompleteStep()}
      </div>
      
      {renderProgressIndicator()}
    </>
  );
};