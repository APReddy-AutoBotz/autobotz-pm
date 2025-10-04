import React from 'react';
import { 
  PageHeader, 
  Card, 
  CardHeader, 
  CardContent,
  Badge
} from '../../components/ui';
import { cn } from '../../utils/cn';

export interface KPITile {
  id: string;
  label: string;
  value: string | number;
  change?: {
    value: number;
    trend: 'up' | 'down' | 'stable';
    period?: string;
  };
  icon?: React.ComponentType<{ className?: string }>;
  color?: 'default' | 'success' | 'warn' | 'danger';
}

export interface DashboardPageProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: Array<{ label: string; href?: string; onClick?: () => void }>;
  actions?: React.ReactNode;
  kpis?: KPITile[];
  leftColumn?: React.ReactNode;
  rightColumn?: React.ReactNode;
  fullWidth?: React.ReactNode;
  loading?: boolean;
  className?: string;
}

/**
 * Enterprise Dashboard Page Template
 * 
 * A standardized template for dashboard views with KPI tiles,
 * 2-column grid layout, and consistent enterprise styling.
 */
export const DashboardPage: React.FC<DashboardPageProps> = ({
  title,
  subtitle,
  breadcrumbs,
  actions,
  kpis = [],
  leftColumn,
  rightColumn,
  fullWidth,
  loading = false,
  className
}) => {
  const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
    switch (trend) {
      case 'up':
        return '↗';
      case 'down':
        return '↘';
      case 'stable':
      default:
        return '→';
    }
  };

  const getTrendColor = (trend: 'up' | 'down' | 'stable') => {
    switch (trend) {
      case 'up':
        return 'text-state-success';
      case 'down':
        return 'text-state-danger';
      case 'stable':
      default:
        return 'text-brand-gray';
    }
  };

  const getKPIColor = (color: KPITile['color']) => {
    switch (color) {
      case 'success':
        return 'text-state-success';
      case 'warn':
        return 'text-state-warn';
      case 'danger':
        return 'text-state-danger';
      case 'default':
      default:
        return 'text-brand-primary';
    }
  };

  if (loading) {
    return (
      <div className={cn('min-h-full', className)}>
        {/* Page Header Skeleton */}
        <div className="border-b border-brand-gray/20 bg-white">
          <div className="px-6 py-6">
            <div className="animate-pulse">
              <div className="h-8 bg-brand-gray/20 rounded w-1/3 mb-2"></div>
              <div className="h-4 bg-brand-gray/10 rounded w-1/2"></div>
            </div>
          </div>
        </div>

        {/* Content Skeleton */}
        <div className="p-6 space-y-6">
          {/* KPI Tiles Skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Card key={index}>
                <CardContent className="p-4">
                  <div className="animate-pulse">
                    <div className="h-4 bg-brand-gray/20 rounded w-1/2 mb-2"></div>
                    <div className="h-8 bg-brand-gray/10 rounded w-3/4"></div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Grid Skeleton */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardContent className="p-6">
                <div className="animate-pulse space-y-4">
                  <div className="h-6 bg-brand-gray/20 rounded w-1/3"></div>
                  {Array.from({ length: 5 }, (_, index) => (
                    <div key={index} className="h-4 bg-brand-gray/10 rounded"></div>
                  ))}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="animate-pulse space-y-4">
                  <div className="h-6 bg-brand-gray/20 rounded w-1/3"></div>
                  {Array.from({ length: 5 }, (_, index) => (
                    <div key={index} className="h-4 bg-brand-gray/10 rounded"></div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('min-h-full', className)}>
      {/* Page Header */}
      <PageHeader
        title={title}
        subtitle={subtitle}
        breadcrumbs={breadcrumbs}
        actions={actions}
      />

      {/* Main Content */}
      <div className="p-6 space-y-6">
        {/* KPI Tiles Row */}
        {kpis.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              
              return (
                <Card key={kpi.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-brand-gray">
                        {kpi.label}
                      </span>
                      {Icon && (
                        <Icon className="h-4 w-4 text-brand-gray/60" />
                      )}
                    </div>
                    
                    <div className="flex items-end justify-between">
                      <div className={cn(
                        'text-2xl font-bold',
                        getKPIColor(kpi.color)
                      )}>
                        {kpi.value}
                      </div>
                      
                      {kpi.change && (
                        <div className={cn(
                          'flex items-center text-xs font-medium',
                          getTrendColor(kpi.change.trend)
                        )}>
                          <span className="mr-1">
                            {getTrendIcon(kpi.change.trend)}
                          </span>
                          {kpi.change.value > 0 ? '+' : ''}{kpi.change.value}
                          {kpi.change.period && (
                            <span className="ml-1 text-brand-gray/60">
                              {kpi.change.period}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* Full Width Content */}
        {fullWidth && (
          <div className="w-full">
            {fullWidth}
          </div>
        )}

        {/* Two Column Grid */}
        {(leftColumn || rightColumn) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column */}
            {leftColumn && (
              <div className="space-y-6">
                {leftColumn}
              </div>
            )}
            
            {/* Right Column */}
            {rightColumn && (
              <div className="space-y-6">
                {rightColumn}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;