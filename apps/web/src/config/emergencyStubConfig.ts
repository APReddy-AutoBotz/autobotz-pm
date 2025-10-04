/**
 * Emergency Stub Configuration
 * Central configuration for component stub mappings and failure handling
 */

import { EMERGENCY_STUBS, type EmergencyStubName } from '../components/emergency-stubs/EmergencyStubs';

export interface StubConfig {
  componentName: string;
  stubName: EmergencyStubName;
  reason: string;
  ticketId: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  category: 'ui' | 'page' | 'utility' | 'pwa' | 'dashboard' | 'analytics';
  estimatedFixTime: string;
  dependencies?: string[];
}

/**
 * Configuration mapping for all emergency stubs
 */
export const STUB_CONFIGURATIONS: Record<string, StubConfig> = {
  // Complex UI Components
  DocumentEditor: {
    componentName: 'DocumentEditor',
    stubName: 'DocumentEditor',
    reason: '17 TypeScript errors - complex collaborative features and template integration',
    ticketId: 'STAB-001',
    priority: 'high',
    category: 'ui',
    estimatedFixTime: '2-3 days',
    dependencies: ['theme system', 'collaborative features', 'template engine'],
  },
  
  KanbanBoard: {
    componentName: 'KanbanBoard',
    stubName: 'KanbanBoard',
    reason: '11 TypeScript errors - complex drag-drop and swimlane functionality',
    ticketId: 'STAB-002',
    priority: 'high',
    category: 'ui',
    estimatedFixTime: '1-2 days',
    dependencies: ['drag-drop library', 'swimlane logic', 'task management'],
  },
  
  ProcessFlowDiagram: {
    componentName: 'ProcessFlowDiagram',
    stubName: 'ProcessFlowDiagram',
    reason: '8 TypeScript errors - complex SVG rendering and bottleneck analysis',
    ticketId: 'STAB-003',
    priority: 'medium',
    category: 'ui',
    estimatedFixTime: '1-2 days',
    dependencies: ['SVG rendering', 'flow analysis', 'metrics calculation'],
  },
  
  TemplateBuilder: {
    componentName: 'TemplateBuilder',
    stubName: 'TemplateBuilder',
    reason: '8 TypeScript errors - complex visual designer with branding controls',
    ticketId: 'STAB-004',
    priority: 'medium',
    category: 'ui',
    estimatedFixTime: '2-3 days',
    dependencies: ['visual designer', 'branding system', 'template engine'],
  },
  
  TaskDrawer: {
    componentName: 'TaskDrawer',
    stubName: 'TaskDrawer',
    reason: '5 TypeScript errors - complex task management interface',
    ticketId: 'STAB-005',
    priority: 'medium',
    category: 'ui',
    estimatedFixTime: '1 day',
    dependencies: ['task management', 'drawer component', 'form handling'],
  },

  // Page Components
  DocumentStudioPage: {
    componentName: 'DocumentStudioPage',
    stubName: 'DocumentStudioPage',
    reason: '18 TypeScript errors - complex document editing interface',
    ticketId: 'STAB-006',
    priority: 'high',
    category: 'page',
    estimatedFixTime: '2-3 days',
    dependencies: ['DocumentEditor', 'template system', 'collaboration'],
  },
  
  TemplatesPage: {
    componentName: 'TemplatesPage',
    stubName: 'TemplatesPage',
    reason: '31 TypeScript errors - complex template management interface',
    ticketId: 'STAB-007',
    priority: 'high',
    category: 'page',
    estimatedFixTime: '2-3 days',
    dependencies: ['TemplateBuilder', 'template management', 'branding'],
  },
  
  AdminPage: {
    componentName: 'AdminPage',
    stubName: 'AdminPage',
    reason: '31 TypeScript errors - complex admin dashboard with multiple integrations',
    ticketId: 'STAB-008',
    priority: 'medium',
    category: 'page',
    estimatedFixTime: '2-3 days',
    dependencies: ['admin services', 'user management', 'system settings'],
  },
  
  HomePage: {
    componentName: 'HomePage',
    stubName: 'HomePage',
    reason: '38 TypeScript errors - complex landing page with multiple sections',
    ticketId: 'STAB-009',
    priority: 'critical',
    category: 'page',
    estimatedFixTime: '1-2 days',
    dependencies: ['landing sections', 'authentication', 'navigation'],
  },

  // PWA Components
  PWAInstallPrompt: {
    componentName: 'PWAInstallPrompt',
    stubName: 'PWAInstallPrompt',
    reason: 'Service Worker API type mismatches',
    ticketId: 'STAB-010',
    priority: 'low',
    category: 'pwa',
    estimatedFixTime: '0.5 days',
    dependencies: ['Service Worker types', 'PWA manifest'],
  },
  
  OfflineIndicator: {
    componentName: 'OfflineIndicator',
    stubName: 'OfflineIndicator',
    reason: 'Service Worker registration property access errors',
    ticketId: 'STAB-011',
    priority: 'low',
    category: 'pwa',
    estimatedFixTime: '0.5 days',
    dependencies: ['Service Worker registration', 'offline detection'],
  },

  // Focus Management Utilities
  FocusDebugger: {
    componentName: 'FocusDebugger',
    stubName: 'FocusDebugger',
    reason: '7 TypeScript errors - focus monitoring utility broken',
    ticketId: 'STAB-012',
    priority: 'critical',
    category: 'utility',
    estimatedFixTime: '1 day',
    dependencies: ['focus utilities', 'debugging tools', 'event monitoring'],
  },
  
  FocusProductionMonitor: {
    componentName: 'FocusProductionMonitor',
    stubName: 'FocusProductionMonitor',
    reason: '7 TypeScript errors - production focus monitoring broken',
    ticketId: 'STAB-013',
    priority: 'critical',
    category: 'utility',
    estimatedFixTime: '1 day',
    dependencies: ['focus utilities', 'production monitoring', 'performance tracking'],
  },

  // Dashboard Components
  BADashboardPage: {
    componentName: 'BADashboardPage',
    stubName: 'BADashboardPage',
    reason: 'Complex business analyst dashboard with multiple data sources',
    ticketId: 'STAB-014',
    priority: 'medium',
    category: 'dashboard',
    estimatedFixTime: '2-3 days',
    dependencies: ['analytics services', 'data visualization', 'business metrics'],
  },
  
  PMDashboardPage: {
    componentName: 'PMDashboardPage',
    stubName: 'PMDashboardPage',
    reason: 'Complex project manager dashboard with analytics',
    ticketId: 'STAB-015',
    priority: 'medium',
    category: 'dashboard',
    estimatedFixTime: '2-3 days',
    dependencies: ['project services', 'analytics', 'task management'],
  },
  
  ProcessAnalystDashboardPage: {
    componentName: 'ProcessAnalystDashboardPage',
    stubName: 'ProcessAnalystDashboardPage',
    reason: 'Complex process analyst dashboard with flow diagrams',
    ticketId: 'STAB-016',
    priority: 'medium',
    category: 'dashboard',
    estimatedFixTime: '2-3 days',
    dependencies: ['ProcessFlowDiagram', 'process analytics', 'bottleneck analysis'],
  },
  
  SolutionArchitectDashboardPage: {
    componentName: 'SolutionArchitectDashboardPage',
    stubName: 'SolutionArchitectDashboardPage',
    reason: 'Complex solution architect dashboard with system views',
    ticketId: 'STAB-017',
    priority: 'medium',
    category: 'dashboard',
    estimatedFixTime: '2-3 days',
    dependencies: ['system architecture', 'solution design', 'technical metrics'],
  },

  // Analytics and Monitoring
  AnalyticsPage: {
    componentName: 'AnalyticsPage',
    stubName: 'AnalyticsPage',
    reason: 'Complex analytics dashboard with charts and metrics',
    ticketId: 'STAB-018',
    priority: 'medium',
    category: 'analytics',
    estimatedFixTime: '2-3 days',
    dependencies: ['analytics services', 'chart libraries', 'data processing'],
  },
  
  MonitoringPage: {
    componentName: 'MonitoringPage',
    stubName: 'MonitoringPage',
    reason: 'Complex monitoring dashboard with real-time data',
    ticketId: 'STAB-019',
    priority: 'medium',
    category: 'analytics',
    estimatedFixTime: '2-3 days',
    dependencies: ['monitoring services', 'real-time data', 'alerting system'],
  },
};

/**
 * Get stub configuration by component name
 */
export function getStubConfig(componentName: string): StubConfig | undefined {
  return STUB_CONFIGURATIONS[componentName];
}

/**
 * Get all stubs by category
 */
export function getStubsByCategory(category: StubConfig['category']): StubConfig[] {
  return Object.values(STUB_CONFIGURATIONS).filter(config => config.category === category);
}

/**
 * Get all stubs by priority
 */
export function getStubsByPriority(priority: StubConfig['priority']): StubConfig[] {
  return Object.values(STUB_CONFIGURATIONS).filter(config => config.priority === priority);
}

/**
 * Get critical stubs that need immediate attention
 */
export function getCriticalStubs(): StubConfig[] {
  return getStubsByPriority('critical');
}

/**
 * Generate stub summary report
 */
export function generateStubSummary(): string {
  const configs = Object.values(STUB_CONFIGURATIONS);
  const byCategory = configs.reduce((acc, config) => {
    acc[config.category] = (acc[config.category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  const byPriority = configs.reduce((acc, config) => {
    acc[config.priority] = (acc[config.priority] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return [
    '=== EMERGENCY STUB CONFIGURATION SUMMARY ===',
    `Total Stubs: ${configs.length}`,
    '',
    'By Category:',
    ...Object.entries(byCategory).map(([cat, count]) => `  ${cat}: ${count}`),
    '',
    'By Priority:',
    ...Object.entries(byPriority).map(([pri, count]) => `  ${pri}: ${count}`),
    '',
    'Critical Components (need immediate attention):',
    ...getCriticalStubs().map(config => `  - ${config.componentName} (${config.ticketId})`),
  ].join('\n');
}