import React from 'react';
import { 
  PageHeader, 
  Card, 
  CardHeader, 
  CardContent,
  Button,
  Badge,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent
} from '../../components/ui';
import { 
  ZoomIn, 
  ZoomOut, 
  Download, 
  Share, 
  Edit, 
  Save,
  Play,
  Square,
  RotateCcw
} from 'lucide-react';
import { cn } from '../../utils/cn';

export interface FlowsPageProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: Array<{ label: string; href?: string; onClick?: () => void }>;
  flowType?: 'as-is' | 'to-be' | 'process';
  status?: 'draft' | 'review' | 'approved';
  canvas?: React.ReactNode;
  propertiesPanel?: React.ReactNode;
  toolbox?: React.ReactNode;
  isEditing?: boolean;
  onEdit?: () => void;
  onSave?: () => void;
  onExport?: (format: 'png' | 'svg' | 'pdf') => void;
  onShare?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onReset?: () => void;
  onPlay?: () => void;
  loading?: boolean;
  className?: string;
}

/**
 * Enterprise Flows Page Template
 * 
 * A standardized template for process flow diagrams with canvas area,
 * properties panel, and flow-specific tooling.
 */
export const FlowsPage: React.FC<FlowsPageProps> = ({
  title,
  subtitle,
  breadcrumbs,
  flowType = 'process',
  status = 'draft',
  canvas,
  propertiesPanel,
  toolbox,
  isEditing = false,
  onEdit,
  onSave,
  onExport,
  onShare,
  onZoomIn,
  onZoomOut,
  onReset,
  onPlay,
  loading = false,
  className
}) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'success';
      case 'review':
        return 'warn';
      case 'draft':
      default:
        return 'secondary';
    }
  };

  const getFlowTypeColor = (type: string) => {
    switch (type) {
      case 'as-is':
        return 'bg-blue-500';
      case 'to-be':
        return 'bg-green-500';
      case 'process':
      default:
        return 'bg-purple-500';
    }
  };

  const getFlowTypeLabel = (type: string) => {
    switch (type) {
      case 'as-is':
        return 'As-Is Process';
      case 'to-be':
        return 'To-Be Process';
      case 'process':
      default:
        return 'Process Flow';
    }
  };

  if (loading) {
    return (
      <div className={cn('min-h-full flex flex-col', className)}>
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
        <div className="flex flex-1">
          {/* Toolbox Skeleton */}
          <div className="w-64 border-r border-brand-gray/20 p-4">
            <div className="animate-pulse space-y-4">
              <div className="h-6 bg-brand-gray/20 rounded w-1/2"></div>
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="h-12 bg-brand-gray/10 rounded"></div>
              ))}
            </div>
          </div>
          
          {/* Canvas Skeleton */}
          <div className="flex-1 bg-brand-paper">
            <div className="h-full flex items-center justify-center">
              <div className="animate-pulse">
                <div className="h-64 w-96 bg-brand-gray/10 rounded-lg"></div>
              </div>
            </div>
          </div>
          
          {/* Properties Skeleton */}
          <div className="w-80 border-l border-brand-gray/20 p-4">
            <div className="animate-pulse space-y-4">
              <div className="h-6 bg-brand-gray/20 rounded w-1/2"></div>
              {Array.from({ length: 8 }, (_, index) => (
                <div key={index} className="space-y-2">
                  <div className="h-4 bg-brand-gray/20 rounded w-1/3"></div>
                  <div className="h-8 bg-brand-gray/10 rounded"></div>
                </div>
              ))}
            </div>
          </div>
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
            {/* Flow Info */}
            <div className="flex items-center gap-2">
              <Badge 
                variant="secondary"
                className={cn(
                  'text-white border-0',
                  getFlowTypeColor(flowType)
                )}
              >
                {getFlowTypeLabel(flowType)}
              </Badge>
              <Badge variant={getStatusColor(status)}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </Badge>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              {onPlay && (
                <Button 
                  variant="secondary" 
                  onClick={onPlay}
                  leftIcon={Play}
                  size="sm"
                >
                  Simulate
                </Button>
              )}
              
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
                    onClick={() => onExport('png')}
                    className="text-xs"
                  >
                    PNG
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => onExport('svg')}
                    className="text-xs"
                  >
                    SVG
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => onExport('pdf')}
                    className="text-xs"
                  >
                    PDF
                  </Button>
                </div>
              )}
            </div>
          </div>
        }
      />

      {/* Canvas Toolbar */}
      <div className="border-b border-brand-gray/20 bg-white px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Zoom Controls */}
            <div className="flex items-center gap-1 border border-brand-gray/30 rounded-lg p-1">
              <Button 
                variant="ghost" 
                size="sm"
                onClick={onZoomOut}
                className="h-8 w-8 p-0"
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <span className="px-2 text-sm text-brand-gray min-w-[60px] text-center">
                100%
              </span>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={onZoomIn}
                className="h-8 w-8 p-0"
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
            </div>
            
            {onReset && (
              <Button 
                variant="ghost" 
                size="sm"
                onClick={onReset}
                leftIcon={RotateCcw}
              >
                Reset View
              </Button>
            )}
          </div>
          
          <div className="flex items-center gap-2 text-sm text-brand-gray">
            <span>Auto-save enabled</span>
            <div className="h-2 w-2 bg-state-success rounded-full"></div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Toolbox */}
        {toolbox && (
          <div className="w-64 border-r border-brand-gray/20 bg-white overflow-y-auto">
            <Card className="m-4" variant="elevated">
              <CardHeader>
                <h3 className="text-sm font-semibold text-brand-primary">
                  Components
                </h3>
              </CardHeader>
              <CardContent>
                {toolbox}
              </CardContent>
            </Card>
          </div>
        )}
        
        {/* Canvas Area */}
        <div className="flex-1 bg-brand-paper relative overflow-hidden">
          {canvas || (
            <div className="h-full flex items-center justify-center">
              <Card className="p-8 text-center" variant="elevated">
                <div className="text-brand-gray">
                  <div className="h-16 w-16 bg-brand-gray/20 rounded-lg mx-auto mb-4 flex items-center justify-center">
                    <Square className="h-8 w-8" />
                  </div>
                  <h3 className="font-semibold mb-2">Empty Canvas</h3>
                  <p className="text-sm mb-4">Start building your process flow</p>
                  {isEditing && (
                    <Button size="sm">
                      Add Component
                    </Button>
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>
        
        {/* Properties Panel */}
        {propertiesPanel && (
          <div className="w-80 border-l border-brand-gray/20 bg-white overflow-y-auto">
            <Card className="m-4" variant="elevated">
              <CardHeader>
                <h3 className="text-sm font-semibold text-brand-primary">
                  Properties
                </h3>
              </CardHeader>
              <CardContent>
                {propertiesPanel}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default FlowsPage;