import React, { useState } from 'react';
import { clsx } from 'clsx';
import { 
  Paperclip, 
  Download, 
  Trash2, 
  File, 
  Image, 
  FileText,
  Upload,
  X
} from 'lucide-react';
import { Button } from './Button';
import { FileUpload } from './FileUpload';

export interface TaskAttachmentsProps {
  attachments: Attachment[];
  onUpload: (files: File[]) => Promise<void>;
  onDownload: (attachmentId: string) => Promise<void>;
  onDelete: (attachmentId: string) => Promise<void>;
  loading?: boolean;
  maxFileSize?: number; // in MB
  allowedTypes?: string[];
  className?: string;
}

export interface Attachment {
  id: string;
  filename: string;
  mimetype: string;
  size: number;
  uploadedBy: string;
  uploadedByUser?: {
    id: string;
    name: string;
  } | undefined;
  createdAt: Date;
  downloadUrl?: string;
}

export const TaskAttachments: React.FC<TaskAttachmentsProps> = ({
  attachments,
  onUpload,
  onDownload,
  onDelete,
  loading = false,
  maxFileSize = 10, // 10MB default
  allowedTypes = ['image/*', 'application/pdf', 'text/*', '.doc', '.docx', '.xls', '.xlsx'],
  className
}) => {
  const [uploading, setUploading] = useState(false);
  const [showUpload, setShowUpload] = useState(false);

  const handleUpload = async (files: File[]) => {
    try {
      setUploading(true);
      await onUpload(files);
      setShowUpload(false);
    } catch (error) {
      console.error('Failed to upload files:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (attachment: Attachment) => {
    try {
      await onDownload(attachment.id);
    } catch (error) {
      console.error('Failed to download file:', error);
    }
  };

  const handleDelete = async (attachment: Attachment) => {
    if (!confirm(`Are you sure you want to delete "${attachment.filename}"?`)) return;

    try {
      await onDelete(attachment.id);
    } catch (error) {
      console.error('Failed to delete file:', error);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getFileIcon = (mimetype: string) => {
    if (mimetype.startsWith('image/')) {
      return <Image size={16} className="text-green-600" />;
    }
    if (mimetype.includes('pdf')) {
      return <FileText size={16} className="text-red-600" />;
    }
    if (mimetype.includes('text') || mimetype.includes('document')) {
      return <FileText size={16} className="text-blue-600" />;
    }
    return <File size={16} className="text-gray-600" />;
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  return (
    <div className={clsx('space-y-4', className)}>
      {/* Attachments Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Paperclip size={16} className="text-gray-500" />
          <h3 className="text-sm font-medium text-gray-900">
            Attachments ({attachments.length})
          </h3>
        </div>
        
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setShowUpload(!showUpload)}
          disabled={loading}
        >
          <Upload size={14} className="mr-2" />
          Add Files
        </Button>
      </div>

      {/* Upload Section */}
      {showUpload && (
        <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-medium text-gray-900">Upload Files</h4>
            <button
              onClick={() => setShowUpload(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <X size={16} />
            </button>
          </div>
          
          <FileUpload
            onFileSelect={handleUpload}
            onUpload={handleUpload}
            maxSize={maxFileSize * 1024 * 1024} // Convert MB to bytes
            accept={allowedTypes.join(',')}
            multiple={true}
            className="mb-3"
          />
          
          <div className="text-xs text-gray-500">
            Maximum file size: {maxFileSize}MB. 
            Supported formats: Images, PDFs, Documents, Spreadsheets
          </div>
        </div>
      )}

      {/* Attachments List */}
      <div className="space-y-2">
        {attachments.length === 0 ? (
          <div className="text-center py-6 text-gray-500">
            <Paperclip size={24} className="mx-auto mb-2 text-gray-300" />
            <p className="text-sm">No attachments yet</p>
            <p className="text-xs">Upload files to share with your team</p>
          </div>
        ) : (
          attachments.map((attachment) => (
            <div
              key={attachment.id}
              className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
            >
              {/* File Icon */}
              <div className="flex-shrink-0">
                {getFileIcon(attachment.mimetype)}
              </div>

              {/* File Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium text-gray-900 truncate">
                    {attachment.filename}
                  </span>
                  <span className="text-xs text-gray-500 flex-shrink-0">
                    {formatFileSize(attachment.size)}
                  </span>
                </div>
                <div className="text-xs text-gray-500">
                  Uploaded by {attachment.uploadedByUser?.name || 'Unknown'} on{' '}
                  {formatDate(attachment.createdAt)}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center space-x-1 flex-shrink-0">
                <button
                  onClick={() => handleDownload(attachment)}
                  className="p-2 text-gray-400 hover:text-blue-600 rounded transition-colors"
                  title="Download"
                >
                  <Download size={14} />
                </button>
                <button
                  onClick={() => handleDelete(attachment)}
                  className="p-2 text-gray-400 hover:text-red-600 rounded transition-colors"
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Upload Progress/Status */}
      {uploading && (
        <div className="text-center py-2">
          <div className="inline-flex items-center space-x-2 text-sm text-blue-600">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600" />
            <span>Uploading files...</span>
          </div>
        </div>
      )}
    </div>
  );
};