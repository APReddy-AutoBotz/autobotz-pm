import React, { useState, useRef, useCallback } from 'react';
import { clsx } from 'clsx';
import { Upload, X, File, Image, FileText, AlertCircle } from 'lucide-react';

export interface FileUploadProps {
  onFileSelect: (files: File[]) => void;
  onUpload?: (files: File[]) => Promise<void>;
  accept?: string;
  multiple?: boolean;
  maxSize?: number; // in bytes
  maxFiles?: number;
  disabled?: boolean;
  className?: string;
  showPreview?: boolean;
}

interface FileWithPreview extends File {
  preview?: string;
  progress?: number;
  error?: string | null;
}

export const FileUpload: React.FC<FileUploadProps> = ({
  onFileSelect,
  onUpload,
  accept,
  multiple = false,
  maxSize = 10 * 1024 * 1024, // 10MB default
  maxFiles = 5,
  disabled = false,
  className,
  showPreview = true
}) => {
  const [files, setFiles] = useState<FileWithPreview[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    if (maxSize && file.size > maxSize) {
      return `File size exceeds ${formatFileSize(maxSize)}`;
    }
    
    if (accept) {
      const acceptedTypes = accept.split(',').map(type => type.trim());
      const isAccepted = acceptedTypes.some(type => {
        if (type.startsWith('.')) {
          return file.name.toLowerCase().endsWith(type.toLowerCase());
        }
        return file.type.match(type.replace('*', '.*'));
      });
      
      if (!isAccepted) {
        return `File type not accepted. Accepted types: ${accept}`;
      }
    }
    
    return null;
  };

  const processFiles = useCallback((fileList: FileList) => {
    const newFiles: FileWithPreview[] = [];
    const validFiles: File[] = [];
    
    Array.from(fileList).forEach(file => {
      if (!multiple && files.length + newFiles.length >= 1) return;
      if (files.length + newFiles.length >= maxFiles) return;
      
      const error = validateFile(file);
      const fileWithPreview: FileWithPreview = Object.assign(file, {
        error,
        progress: 0
      });
      
      // Create preview for images
      if (showPreview && file.type.startsWith('image/')) {
        fileWithPreview.preview = URL.createObjectURL(file);
      }
      
      newFiles.push(fileWithPreview);
      
      if (!error) {
        validFiles.push(file);
      }
    });
    
    setFiles(prev => [...prev, ...newFiles]);
    
    if (validFiles.length > 0) {
      onFileSelect(validFiles);
    }
  }, [files.length, multiple, maxFiles, maxSize, accept, showPreview, onFileSelect]);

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
      processFiles(droppedFiles);
    }
  }, [disabled, processFiles]);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (selectedFiles && selectedFiles.length > 0) {
      processFiles(selectedFiles);
    }
    // Reset input value to allow selecting the same file again
    e.target.value = '';
  }, [processFiles]);

  const removeFile = (index: number) => {
    setFiles(prev => {
      const newFiles = [...prev];
      const removedFile = newFiles[index];
      
      // Revoke object URL to prevent memory leaks
      if (removedFile?.preview) {
        URL.revokeObjectURL(removedFile.preview);
      }
      
      newFiles.splice(index, 1);
      return newFiles;
    });
  };

  const handleUpload = async () => {
    if (!onUpload || isUploading) return;
    
    const validFiles = files.filter(file => !file.error);
    if (validFiles.length === 0) return;
    
    setIsUploading(true);
    
    try {
      await onUpload(validFiles);
      setFiles([]);
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setIsUploading(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) return <Image className="w-5 h-5" />;
    if (file.type.includes('text') || file.type.includes('document')) return <FileText className="w-5 h-5" />;
    return <File className="w-5 h-5" />;
  };

  return (
    <div className={clsx('space-y-4', className)}>
      {/* Drop Zone */}
      <div
        className={clsx(
          'border-2 border-dashed rounded-lg p-6 text-center transition-colors',
          isDragOver && !disabled && 'border-blue-400 bg-blue-50',
          disabled ? 'border-gray-200 bg-gray-50 cursor-not-allowed' : 'border-gray-300 hover:border-gray-400 cursor-pointer',
          files.some(f => f.error) && 'border-red-300'
        )}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={handleFileInputChange}
          disabled={disabled}
          className="hidden"
        />
        
        <Upload className={clsx('mx-auto h-12 w-12 mb-4', disabled ? 'text-gray-300' : 'text-gray-400')} />
        
        <div className="space-y-2">
          <p className={clsx('text-sm', disabled ? 'text-gray-400' : 'text-gray-600')}>
            {disabled ? 'Upload disabled' : 'Drop files here or click to browse'}
          </p>
          {accept && (
            <p className="text-xs text-gray-500">
              Accepted formats: {accept}
            </p>
          )}
          <p className="text-xs text-gray-500">
            Max size: {formatFileSize(maxSize)} • Max files: {maxFiles}
          </p>
        </div>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-gray-900">Selected Files</h4>
          <div className="space-y-2">
            {files.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className={clsx(
                  'flex items-center space-x-3 p-3 border rounded-lg',
                  file.error ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-gray-50'
                )}
              >
                {/* File Preview/Icon */}
                <div className="flex-shrink-0">
                  {file.preview ? (
                    <img
                      src={file.preview}
                      alt={file.name}
                      className="w-10 h-10 object-cover rounded"
                    />
                  ) : (
                    <div className="w-10 h-10 flex items-center justify-center bg-gray-200 rounded">
                      {getFileIcon(file)}
                    </div>
                  )}
                </div>

                {/* File Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatFileSize(file.size)}
                  </p>
                  {file.error && (
                    <div className="flex items-center space-x-1 text-xs text-red-600 mt-1">
                      <AlertCircle className="w-3 h-3" />
                      <span>{file.error}</span>
                    </div>
                  )}
                </div>

                {/* Progress Bar */}
                {file.progress !== undefined && file.progress > 0 && (
                  <div className="flex-1 max-w-xs">
                    <div className="bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${file.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Remove Button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFile(index);
                  }}
                  className="flex-shrink-0 p-1 text-gray-400 hover:text-gray-600"
                  disabled={isUploading}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Upload Button */}
          {onUpload && files.some(f => !f.error) && (
            <button
              onClick={handleUpload}
              disabled={isUploading || files.every(f => f.error)}
              className={clsx(
                'w-full py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white',
                'bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500',
                'disabled:opacity-50 disabled:cursor-not-allowed'
              )}
            >
              {isUploading ? 'Uploading...' : `Upload ${files.filter(f => !f.error).length} file(s)`}
            </button>
          )}
        </div>
      )}
    </div>
  );
};