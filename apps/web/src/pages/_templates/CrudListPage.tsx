import React from 'react';
import { 
  PageHeader, 
  Card, 
  Table, 
  TableHeader, 
  TableBody, 
  TableRow, 
  TableHead, 
  TableCell,
  EmptyState,
  Button,
  Badge
} from '../../components/ui';
import { cn } from '../../utils/cn';

export interface CrudListPageProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: Array<{ label: string; href?: string; onClick?: () => void }>;
  actions?: React.ReactNode;
  filters?: React.ReactNode;
  data: any[];
  columns: ColumnDef[];
  loading?: boolean;
  emptyState?: {
    icon?: React.ComponentType<{ className?: string }>;
    title: string;
    description?: string;
    action?: React.ReactNode;
  };
  onRowClick?: (item: any) => void;
  className?: string;
}

export interface ColumnDef {
  key: string;
  label: string;
  sortable?: boolean;
  render?: (value: any, item: any) => React.ReactNode;
  className?: string;
}

/**
 * Enterprise CRUD List Page Template
 * 
 * A standardized template for list/table views with filtering, sorting,
 * and consistent enterprise styling.
 */
export const CrudListPage: React.FC<CrudListPageProps> = ({
  title,
  subtitle,
  breadcrumbs,
  actions,
  filters,
  data,
  columns,
  loading = false,
  emptyState,
  onRowClick,
  className
}) => {
  const hasData = data && data.length > 0;

  return (
    <div className={cn('min-h-full', className)}>
      {/* Page Header */}
      <PageHeader
        title={title}
        subtitle={subtitle}
        breadcrumbs={breadcrumbs}
        actions={actions}
      >
        {/* Filters */}
        {filters && (
          <div className="mt-6">
            {filters}
          </div>
        )}
      </PageHeader>

      {/* Main Content */}
      <div className="p-6">
        <Card>
          {loading ? (
            <div className="p-8">
              <div className="animate-pulse space-y-4">
                {/* Header skeleton */}
                <div className="flex space-x-4 border-b border-brand-gray/20 pb-4">
                  {columns.map((column, index) => (
                    <div key={`header-skeleton-${column.key || index}`} className="flex-1">
                      <div className="h-4 bg-brand-gray/20 rounded"></div>
                    </div>
                  ))}
                </div>
                
                {/* Row skeletons */}
                {Array.from({ length: 5 }, (_, index) => (
                  <div key={`row-skeleton-${index}`} className="flex space-x-4 py-3">
                    {columns.map((column, colIndex) => (
                      <div key={`cell-skeleton-${index}-${column.key || colIndex}`} className="flex-1">
                        <div className="h-4 bg-brand-gray/10 rounded"></div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ) : hasData ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => (
                    <TableHead 
                      key={column.key}
                      sortable={column.sortable}
                      className={column.className}
                    >
                      {column.label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((item, index) => (
                  <TableRow 
                    key={item.id || `row-${index}`}
                    className={onRowClick ? 'cursor-pointer hover:bg-brand-gray/5' : ''}
                    onClick={() => onRowClick?.(item)}
                  >
                    {columns.map((column) => {
                      const value = item[column.key];
                      const content = column.render ? column.render(value, item) : value;
                      
                      return (
                        <TableCell 
                          key={column.key}
                          className={column.className}
                        >
                          {content}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={emptyState?.icon}
              title={emptyState?.title || 'No data found'}
              description={emptyState?.description}
              action={emptyState?.action}
            />
          )}
        </Card>
      </div>
    </div>
  );
};

export default CrudListPage;