import React, { useState, useCallback, useRef } from 'react';
import { Upload, X, AlertTriangle, RefreshCw, CheckCircle, FileText } from 'lucide-react';
import { apiPost } from '../lib/enhanced-http';
import { useErrorRecovery } from '../hooks/useErrorRecovery';

interface FileUploadProps {
  endpoint: string;
  accept?: string;
  maxSize?: number; // in bytes
  maxFiles?: number;
  onSuccess?: (result: any) => void;
  onError?: (error: Error) => void;
  className?: string;
  disabled?: boolean;
}

interface UploadFile {
  file: File;
  id: string;
  status: 'pending' | 'uploading' | 'success' | 'error';
  progress: number;
  error?: string;
  result?: any;
}

export function FileUploadWithRecovery({
  endpoint,
  accept = '*/*',
  maxSize = 10 * 1024 * 1024, // 10MB default
  maxFiles = 5,
  onSuccess,
  onError,
  className = '',
  disabled = false
}: FileUploadProps) {
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadControllers = useRef<Map<string, AbortController>>(new Map());

  const errorRecovery = useErrorRecovery({
    maxRetries: 3,
    retryDelay: 2000,
    preserveData: true,
    onError: (error) => {
      console.error('File upload error:', error);
      if (onError) onError(error);
    }
  });

  const generateFileId = () => `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const validateFile = (file: File): string | null => {
    if (file.size > maxSize) {
      return `File size exceeds ${Math.round(maxSize / 1024 / 1024)}MB limit`;
    }

    if (accept !== '*/*') {
      const acceptedTypes = accept.split(',').map(type => type.trim());
      const fileType = file.type;
      const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
      
      const isAccepted = acceptedTypes.some(acceptedType => {
        if (acceptedType.startsWith('.')) {
          return acceptedType === fileExtension;
        }
        if (acceptedType.includes('*')) {
          const baseType = acceptedType.split('/')[0];
          return fileType.startsWith(baseType);
        }
        return acceptedType === fileType;
      });

      if (!isAccepted) {
        return `File type not accepted. Allowed: ${accept}`;
      }
    }

    return null;
  };

  const addFiles = useCallback((newFiles: FileList | File[]) => {
    const fileArray = Array.from(newFiles);
    
    if (files.length + fileArray.length > maxFiles) {
      errorRecovery.handleError(new Error(`Maximum ${maxFiles} files allowed`));
      return;
    }

    const validFiles: UploadFile[] = [];
    const errors: string[] = [];

    fileArray.forEach(file => {
      const error = validateFile(file);
      if (error) {
        errors.push(`${file.name}: ${error}`);
      } else {
        validFiles.push({
          file,
          id: generateFileId(),
          status: 'pending',
          progress: 0
        });
      }
    });

    if (errors.length > 0) {
      errorRecovery.handleError(new Error(`File validation errors:\n${errors.join('\n')}`));
    }

    if (validFiles.length > 0) {
      setFiles(prev => [...prev, ...validFiles]);
    }
  }, [files.length, maxFiles, maxSize, accept, errorRecovery]);

  const uploadFile = useCallback(async (uploadFile: UploadFile) => {
    const controller = new AbortController();
    uploadControllers.current.set(uploadFile.id, controller);

    setFiles(prev => prev.map(f => 
      f.id === uploadFile.id 
        ? { ...f, status: 'uploading', progress: 0 }
        : f
    ));

    try {
      const formData = new FormData();
      formData.append('file', uploadFile.file);

      // Create a custom fetch with progress tracking
      const xhr = new XMLHttpRequest();
      
      return new Promise((resolve, reject) => {
        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            const progress = Math.round((event.loaded / event.total) * 100);
            setFiles(prev => prev.map(f => 
              f.id === uploadFile.id 
                ? { ...f, progress }
                : f
            ));
          }
        });

        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const result = JSON.parse(xhr.responseText);
              setFiles(prev => prev.map(f => 
                f.id === uploadFile.id 
                  ? { ...f, status: 'success', progress: 100, result }
                  : f
              ));
              resolve(result);
            } catch (e) {
              reject(new Error('Invalid response format'));
            }
          } else {
            let errorMessage = `Upload failed: ${xhr.status} ${xhr.statusText}`;
            try {
              const errorData = JSON.parse(xhr.responseText);
              errorMessage = errorData.error?.message || errorMessage;
            } catch (e) {
              // Use default error message
            }
            reject(new Error(errorMessage));
          }
        });

        xhr.addEventListener('error', () => {
          reject(new Error('Network error during upload'));
        });

        xhr.addEventListener('abort', () => {
          reject(new Error('Upload cancelled'));
        });

        // Handle abort signal
        controller.signal.addEventListener('abort', () => {
          xhr.abort();
        });

        xhr.open('POST', `${import.meta.env.VITE_API_BASE || '/api'}${endpoint}`);
        xhr.withCredentials = true;
        xhr.send(formData);
      });
    } catch (error: any) {
      setFiles(prev => prev.map(f => 
        f.id === uploadFile.id 
          ? { ...f, status: 'error', error: error.message }
          : f
      ));
      throw error;
    } finally {
      uploadControllers.current.delete(uploadFile.id);
    }
  }, [endpoint]);

  const uploadAllFiles = useCallback(async () => {
    const pendingFiles = files.filter(f => f.status === 'pending');
    if (pendingFiles.length === 0) return;

    try {
      const results = await Promise.allSettled(
        pendingFiles.map(file => uploadFile(file))
      );

      const successResults = results
        .filter((result, index) => result.status === 'fulfilled')
        .map((result, index) => (result as PromiseFulfilledResult<any>).value);

      const errors = results
        .filter((result, index) => result.status === 'rejected')
        .map((result, index) => (result as PromiseRejectedResult).reason);

      if (successResults.length > 0 && onSuccess) {
        onSuccess(successResults);
      }

      if (errors.length > 0) {
        errorRecovery.handleError(new Error(`${errors.length} file(s) failed to upload`));
      }
    } catch (error) {
      errorRecovery.handleError(error as Error);
    }
  }, [files, uploadFile, onSuccess, errorRecovery]);

  const retryFile = useCallback(async (fileId: string) => {
    const file = files.find(f => f.id === fileId);
    if (!file) return;

    try {
      await uploadFile(file);
    } catch (error) {
      errorRecovery.handleError(error as Error);
    }
  }, [files, uploadFile, errorRecovery]);

  const removeFile = useCallback((fileId: string) => {
    // Cancel upload if in progress
    const controller = uploadControllers.current.get(fileId);
    if (controller) {
      controller.abort();
      uploadControllers.current.delete(fileId);
    }

    setFiles(prev => prev.filter(f => f.id !== fileId));
  }, []);

  const clearAllFiles = useCallback(() => {
    // Cancel all uploads
    uploadControllers.current.forEach(controller => controller.abort());
    uploadControllers.current.clear();
    
    setFiles([]);
    errorRecovery.reset();
  }, [errorRecovery]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!disabled) {
      setIsDragOver(true);
    }
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    if (disabled) return;

    const droppedFiles = e.dataTransfer.files;
    if (droppedFiles.length > 0) {
      addFiles(droppedFiles);
    }
  }, [disabled, addFiles]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (selectedFiles && selectedFiles.length > 0) {
      addFiles(selectedFiles);
    }
    // Reset input value to allow selecting the same file again
    e.target.value = '';
  }, [addFiles]);

  const openFileDialog = useCallback(() => {
    if (!disabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, [disabled]);

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStatusIcon = (status: UploadFile['status']) => {
    switch (status) {
      case 'uploading':
        return <RefreshCw className="h-4 w-4 animate-spin text-blue-500" />;
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'error':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      default:
        return <FileText className="h-4 w-4 text-gray-500" />;
    }
  };

  const pendingCount = files.filter(f => f.status === 'pending').length;
  const uploadingCount = files.filter(f => f.status === 'uploading').length;
  const successCount = files.filter(f => f.status === 'success').length;
  const errorCount = files.filter(f => f.status === 'error').length;

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Error Recovery Display */}
      {errorRecovery.error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <AlertTriangle className="h-5 w-5 text-red-500 mr-2" />
              <div>
                <h3 className="text-sm font-medium text-red-800">Upload Error</h3>
                <p className="text-sm text-red-600 mt-1">{errorRecovery.error.message}</p>
              </div>
            </div>
            <div className="flex space-x-2">
              {errorRecovery.canRecover && (
                <button
                  onClick={errorRecovery.recover}
                  className="text-red-600 hover:text-red-800 text-sm underline"
                  disabled={errorRecovery.isRecovering}
                >
                  {errorRecovery.isRecovering ? 'Retrying...' : 'Retry'}
                </button>
              )}
              <button
                onClick={errorRecovery.reset}
                className="text-red-600 hover:text-red-800 text-sm underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Area */}
      <div
        className={`
          border-2 border-dashed rounded-lg p-8 text-center transition-colors
          ${isDragOver 
            ? 'border-blue-400 bg-blue-50' 
            : 'border-gray-300 hover:border-gray-400'
          }
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        `}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={openFileDialog}
      >
        <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
        <p className="text-lg font-medium text-gray-900 mb-2">
          Drop files here or click to browse
        </p>
        <p className="text-sm text-gray-500">
          Maximum {maxFiles} files, {formatFileSize(maxSize)} each
        </p>
        {accept !== '*/*' && (
          <p className="text-xs text-gray-400 mt-1">
            Accepted types: {accept}
          </p>
        )}
        
        <input
          ref={fileInputRef}
          type="file"
          multiple={maxFiles > 1}
          accept={accept}
          onChange={handleFileSelect}
          className="hidden"
          disabled={disabled}
        />
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-gray-900">
              Files ({files.length}/{maxFiles})
            </h3>
            <div className="flex space-x-2">
              {pendingCount > 0 && (
                <button
                  onClick={uploadAllFiles}
                  disabled={disabled || uploadingCount > 0}
                  className="text-sm bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 disabled:opacity-50"
                >
                  Upload All ({pendingCount})
                </button>
              )}
              <button
                onClick={clearAllFiles}
                disabled={disabled || uploadingCount > 0}
                className="text-sm bg-gray-200 text-gray-700 px-3 py-1 rounded hover:bg-gray-300 disabled:opacity-50"
              >
                Clear All
              </button>
            </div>
          </div>

          {/* Status Summary */}
          {(successCount > 0 || errorCount > 0 || uploadingCount > 0) && (
            <div className="text-xs text-gray-500 flex space-x-4">
              {uploadingCount > 0 && <span>Uploading: {uploadingCount}</span>}
              {successCount > 0 && <span className="text-green-600">Success: {successCount}</span>}
              {errorCount > 0 && <span className="text-red-600">Failed: {errorCount}</span>}
            </div>
          )}

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {files.map(file => (
              <div key={file.id} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                {getStatusIcon(file.status)}
                
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {file.file.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatFileSize(file.file.size)}
                  </p>
                  {file.error && (
                    <p className="text-xs text-red-600 mt-1">{file.error}</p>
                  )}
                </div>

                {file.status === 'uploading' && (
                  <div className="flex-shrink-0">
                    <div className="w-16 bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${file.progress}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-500 mt-1 text-center">
                      {file.progress}%
                    </p>
                  </div>
                )}

                <div className="flex-shrink-0 flex space-x-1">
                  {file.status === 'error' && (
                    <button
                      onClick={() => retryFile(file.id)}
                      className="text-blue-600 hover:text-blue-800 text-xs underline"
                      disabled={disabled}
                    >
                      Retry
                    </button>
                  )}
                  
                  <button
                    onClick={() => removeFile(file.id)}
                    className="text-red-600 hover:text-red-800"
                    disabled={disabled || file.status === 'uploading'}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}