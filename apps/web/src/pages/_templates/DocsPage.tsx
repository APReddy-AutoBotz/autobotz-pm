import React from 'react';
import { 
  PageHeader, 
  Card, 
  Button,
  Badge
} from '../../components/ui';
import { 
  Download, 
  Share, 
  Edit, 
  Eye, 
  FileText,
  Save,
  MoreHorizontal
} from 'lucide-react';
import { cn } from '../../utils/cn';

export interface DocsPageProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: Array<{ label: string; href?: string; onClick?: () => void }>;
  documentType?: 'BRD' | 'PDD' | 'PRD';
  status?: 'draft' | 'review' | 'approved' | 'archived';
  lastModified?: Date;
  author?: string;
  version?: string;
  content?: React.ReactNode;
  toolbar?: React.ReactNode;
  sidebar?: React.ReactNode;
  isEditing?: boolean;
  onEdit?: () => void;
  onSave?: () => void;
  onExport?: (format: 'pdf' | 'docx' | 'html') => void;
  onShare?: () => void;
  loading?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Enterprise Documents Page Template
 * 
 * A standardized template for document viewing and editing with
 * toolbar, export options, and consistent enterprise styling.
 */
export const DocsPage: React.FC<DocsPageProps> = ({
  title,
  subtitle,
  breadcrumbs,
  documentType,
  status = 'draft',
  lastModified,
  author,
  version,
  content,
  toolbar,
  sidebar,
  isEditing = false,
  onEdit,
  onSave,
  onExport,
  onShare,
  loading = false,
  className,
  children
}) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'success';
      case 'review':
        return 'warn';
      case 'archived':
        return 'default';
      case 'draft':
      default:
        return 'secondary';
    }
  };

  const getDocumentTypeColor = (type?: string) => {
    switch (type) {
      case 'BRD':
        return 'bg-blue-500';
      case 'PDD':
        return 'bg-orange-500';
      case 'PRD':
        return 'bg-purple-500';
      default:
        return 'bg-brand-gray';
    }
  };

  if (loading) {
    return (
      <div className={cn('min-h-full', className)}>
        {/* Header Skeleton */}
        <div className="border-b border-brand-gray/20 bg-white">
          <div className="px-6 py-6">
            <div className="animate-pulse">
              <div className="flex items-center justify-between">
                <div>
                  <div className="h-8 bg-brand-gray/20 rounded w-64 mb-2"></div>
                  <div className="h-4 bg-brand-gray/10 rounded w-48"></div>
                </div>
                <div className="flex space-x-2">
                  <div className="h-10 bg-brand-gray/20 rounded w-20"></div>
                  <div className="h-10 bg-brand-gray/20 rounded w-20"></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Content Skeleton */}
        <div className="flex">
          <div className="flex-1 p-6">
            <Card>
              <div className="p-6">
                <div className="animate-pulse space-y-4">
                  {Array.from({ length: 10 }, (_, index) => (
                    <div key={index} className="space-y-2">
                      <div className="h-4 bg-brand-gray/10 rounded w-full"></div>
                      <div className="h-4 bg-brand-gray/10 rounded w-3/4"></div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
          
          {sidebar && (
            <div className="w-80 border-l border-brand-gray/20 p-6">
              <div className="animate-pulse space-y-4">
                <div className="h-6 bg-brand-gray/20 rounded w-1/2"></div>
                {Array.from({ length: 5 }, (_, index) => (
                  <div key={index} className="h-4 bg-brand-gray/10 rounded"></div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn('min-h-full flex flex-col', className)}>
      {/* Page Header */}
      <PageHeader
        title={title}
        subtitle={subtitle}
        breadcrumbs={breadcrumbs}
        actions={
          <div className="flex items-center gap-3">
            {/* Document Info */}
            <div className="flex items-center gap-2 text-sm text-brand-gray">
              {documentType && (
                <Badge 
                  variant="secondary"
                  className={cn(
                    'text-white border-0',
                    getDocumentTypeColor(documentType)
                  )}
                >
                  {documentType}
                </Badge>
              )}
              <Badge variant={getStatusColor(status)}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </Badge>
              {version && (
                <span className="text-brand-gray/60">v{version}</span>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              {isEditing ? (
                <Button onClick={onSave} leftIcon={Save}>
                  Save
                </Button>
              ) : (
                <Button 
                  variant="secondary" 
                  onClick={onEdit}
                  leftIcon={Edit}
                >
                  Edit
                </Button>
              )}
              
              {onShare && (
                <Button 
                  variant="ghost" 
                  onClick={onShare}
                  leftIcon={Share}
                >
                  Share
                </Button>
              )}
              
              {/* Export Buttons Group */}
              {onExport && (
                <div className="flex items-center gap-1 border border-brand-gray/30 rounded-lg p-1">
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => onExport('pdf')}
                    className="text-xs"
                  >
                    PDF
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => onExport('docx')}
                    className="text-xs"
                  >
                    Word
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => onExport('html')}
                    className="text-xs"
                  >
                    HTML
                  </Button>
                </div>
              )}
            </div>
          </div>
        }
      >
        {/* Document Metadata */}
        <div className="flex items-center gap-6 text-sm text-brand-gray">
          {author && (
            <span>Author: {author}</span>
          )}
          {lastModified && (
            <span>
              Last modified: {lastModified.toLocaleDateString()}
            </span>
          )}
        </div>
      </PageHeader>

      {/* Toolbar */}
      {toolbar && (
        <div className="border-b border-brand-gray/20 bg-white px-6 py-3">
          {toolbar}
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1">
        {/* Document Content */}
        <div className="flex-1 p-6">
          <Card className="min-h-[600px]" variant="elevated">
            <div className="p-6">
              {content || (
                <div className="text-center text-brand-gray py-12">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No content available</p>
                </div>
              )}
            </div>
          </Card>
        </div>
        
        {/* Sidebar */}
        {sidebar && (
          <div className="w-80 border-l border-brand-gray/20 p-6 bg-brand-paper">
            {sidebar}
          </div>
        )}
      </div>
      
      {/* Children for modals and other overlays */}
      {children}
    </div>
  );
};

export default DocsPage;