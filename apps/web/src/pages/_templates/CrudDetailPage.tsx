import React from 'react';
import { 
  PageHeader, 
  Card, 
  CardHeader, 
  CardContent,
  Button,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent
} from '../../components/ui';
import { cn } from '../../utils/cn';

export interface CrudDetailPageProps {
  title: string;
  subtitle?: string;
  breadcrumbs?: Array<{ label: string; href?: string; onClick?: () => void }>;
  actions?: React.ReactNode;
  loading?: boolean;
  children?: React.ReactNode;
  sidebar?: React.ReactNode;
  tabs?: TabConfig[];
  activeTab?: string;
  onTabChange?: (tab: string) => void;
  className?: string;
}

export interface TabConfig {
  id: string;
  label: string;
  content: React.ReactNode;
  badge?: number;
}

/**
 * Enterprise CRUD Detail Page Template
 * 
 * A standardized template for detail/edit views with 2-column layout,
 * tabs support, and activity panels.
 */
export const CrudDetailPage: React.FC<CrudDetailPageProps> = ({
  title,
  subtitle,
  breadcrumbs,
  actions,
  loading = false,
  children,
  sidebar,
  tabs,
  activeTab,
  onTabChange,
  className
}) => {
  const hasTabs = tabs && tabs.length > 0;
  const currentTab = activeTab || (hasTabs ? tabs[0].id : '');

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
        <div className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main content skeleton */}
            <div className="lg:col-span-2">
              <Card>
                <CardContent className="p-6">
                  <div className="animate-pulse space-y-4">
                    {Array.from({ length: 6 }, (_, index) => (
                      <div key={`form-field-skeleton-${index}`} className="space-y-2">
                        <div className="h-4 bg-brand-gray/20 rounded w-1/4"></div>
                        <div className="h-10 bg-brand-gray/10 rounded"></div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
            
            {/* Sidebar skeleton */}
            <div className="lg:col-span-1">
              <Card>
                <CardContent className="p-6">
                  <div className="animate-pulse space-y-4">
                    <div className="h-6 bg-brand-gray/20 rounded w-1/2"></div>
                    {Array.from({ length: 4 }, (_, index) => (
                      <div key={`sidebar-skeleton-${index}`} className="h-4 bg-brand-gray/10 rounded"></div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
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
      <div className="p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content Area */}
          <div className="lg:col-span-2">
            {hasTabs ? (
              <Card>
                <CardHeader className="pb-0">
                  <Tabs value={currentTab} onValueChange={onTabChange}>
                    <TabsList>
                      {tabs.map((tab) => (
                        <TabsTrigger key={tab.id} value={tab.id}>
                          {tab.label}
                          {tab.badge && (
                            <span className="ml-2 bg-brand-accent/20 text-brand-accent text-xs font-semibold px-2 py-0.5 rounded-full">
                              {tab.badge}
                            </span>
                          )}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>
                </CardHeader>
                <CardContent>
                  <Tabs value={currentTab} onValueChange={onTabChange}>
                    {tabs.map((tab) => (
                      <TabsContent key={tab.id} value={tab.id}>
                        {tab.content}
                      </TabsContent>
                    ))}
                  </Tabs>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-6">
                  {children}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          {sidebar && (
            <div className="lg:col-span-1">
              <div className="space-y-6">
                {sidebar}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CrudDetailPage;