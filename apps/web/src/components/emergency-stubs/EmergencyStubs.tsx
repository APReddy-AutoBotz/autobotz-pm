/**
 * Emergency Component Stubs
 * Safe placeholder components that return null with console.warn
 * Used when components fail to load/render to prevent app crashes
 */

import React from 'react';

interface EmergencyStubProps {
  componentName: string;
  reason: string;
  ticketId?: string;
  children?: React.ReactNode;
}

const EmergencyStub: React.FC<EmergencyStubProps> = ({ 
  componentName, 
  reason, 
  ticketId,
  children 
}) => {
  React.useEffect(() => {
    console.warn(
      `[EMERGENCY STUB] ${componentName} failed to load: ${reason}` +
      (ticketId ? ` (Ticket: ${ticketId})` : '')
    );
  }, [componentName, reason, ticketId]);

  return null;
};

// Complex UI Components that may fail due to high TypeScript error counts
export const DocumentEditorStub: React.FC = () => (
  <EmergencyStub 
    componentName="DocumentEditor" 
    reason="17 TypeScript errors - complex collaborative features and template integration"
    ticketId="STAB-001"
  />
);

export const KanbanBoardStub: React.FC = () => (
  <EmergencyStub 
    componentName="KanbanBoard" 
    reason="11 TypeScript errors - complex drag-drop and swimlane functionality"
    ticketId="STAB-002"
  />
);

export const ProcessFlowDiagramStub: React.FC = () => (
  <EmergencyStub 
    componentName="ProcessFlowDiagram" 
    reason="8 TypeScript errors - complex SVG rendering and bottleneck analysis"
    ticketId="STAB-003"
  />
);

export const TemplateBuilderStub: React.FC = () => (
  <EmergencyStub 
    componentName="TemplateBuilder" 
    reason="8 TypeScript errors - complex visual designer with branding controls"
    ticketId="STAB-004"
  />
);

export const TaskDrawerStub: React.FC = () => (
  <EmergencyStub 
    componentName="TaskDrawer" 
    reason="5 TypeScript errors - complex task management interface"
    ticketId="STAB-005"
  />
);

// Page Components with high error counts
export const DocumentStudioPageStub: React.FC = () => (
  <EmergencyStub 
    componentName="DocumentStudioPage" 
    reason="18 TypeScript errors - complex document editing interface"
    ticketId="STAB-006"
  />
);

export const TemplatesPageStub: React.FC = () => (
  <EmergencyStub 
    componentName="TemplatesPage" 
    reason="31 TypeScript errors - complex template management interface"
    ticketId="STAB-007"
  />
);

export const AdminPageStub: React.FC = () => (
  <EmergencyStub 
    componentName="AdminPage" 
    reason="31 TypeScript errors - complex admin dashboard with multiple integrations"
    ticketId="STAB-008"
  />
);

export const HomePageStub: React.FC = () => (
  <EmergencyStub 
    componentName="HomePage" 
    reason="38 TypeScript errors - complex landing page with multiple sections"
    ticketId="STAB-009"
  />
);

// PWA Components that may fail due to Service Worker issues
export const PWAInstallPromptStub: React.FC = () => (
  <EmergencyStub 
    componentName="PWAInstallPrompt" 
    reason="Service Worker API type mismatches"
    ticketId="STAB-010"
  />
);

export const OfflineIndicatorStub: React.FC = () => (
  <EmergencyStub 
    componentName="OfflineIndicator" 
    reason="Service Worker registration property access errors"
    ticketId="STAB-011"
  />
);

// Focus Management Utilities (critical but broken)
export const FocusDebuggerStub: React.FC = () => (
  <EmergencyStub 
    componentName="FocusDebugger" 
    reason="7 TypeScript errors - focus monitoring utility broken"
    ticketId="STAB-012"
  />
);

export const FocusProductionMonitorStub: React.FC = () => (
  <EmergencyStub 
    componentName="FocusProductionMonitor" 
    reason="7 TypeScript errors - production focus monitoring broken"
    ticketId="STAB-013"
  />
);

// Dashboard Components with high complexity
export const BADashboardPageStub: React.FC = () => (
  <EmergencyStub 
    componentName="BADashboardPage" 
    reason="Complex business analyst dashboard with multiple data sources"
    ticketId="STAB-014"
  />
);

export const PMDashboardPageStub: React.FC = () => (
  <EmergencyStub 
    componentName="PMDashboardPage" 
    reason="Complex project manager dashboard with analytics"
    ticketId="STAB-015"
  />
);

export const ProcessAnalystDashboardPageStub: React.FC = () => (
  <EmergencyStub 
    componentName="ProcessAnalystDashboardPage" 
    reason="Complex process analyst dashboard with flow diagrams"
    ticketId="STAB-016"
  />
);

export const SolutionArchitectDashboardPageStub: React.FC = () => (
  <EmergencyStub 
    componentName="SolutionArchitectDashboardPage" 
    reason="Complex solution architect dashboard with system views"
    ticketId="STAB-017"
  />
);

// Analytics and Monitoring Components
export const AnalyticsPageStub: React.FC = () => (
  <EmergencyStub 
    componentName="AnalyticsPage" 
    reason="Complex analytics dashboard with charts and metrics"
    ticketId="STAB-018"
  />
);

export const MonitoringPageStub: React.FC = () => (
  <EmergencyStub 
    componentName="MonitoringPage" 
    reason="Complex monitoring dashboard with real-time data"
    ticketId="STAB-019"
  />
);

// Export all stubs for easy importing
export const EMERGENCY_STUBS = {
  DocumentEditor: DocumentEditorStub,
  KanbanBoard: KanbanBoardStub,
  ProcessFlowDiagram: ProcessFlowDiagramStub,
  TemplateBuilder: TemplateBuilderStub,
  TaskDrawer: TaskDrawerStub,
  DocumentStudioPage: DocumentStudioPageStub,
  TemplatesPage: TemplatesPageStub,
  AdminPage: AdminPageStub,
  HomePage: HomePageStub,
  PWAInstallPrompt: PWAInstallPromptStub,
  OfflineIndicator: OfflineIndicatorStub,
  FocusDebugger: FocusDebuggerStub,
  FocusProductionMonitor: FocusProductionMonitorStub,
  BADashboardPage: BADashboardPageStub,
  PMDashboardPage: PMDashboardPageStub,
  ProcessAnalystDashboardPage: ProcessAnalystDashboardPageStub,
  SolutionArchitectDashboardPage: SolutionArchitectDashboardPageStub,
  AnalyticsPage: AnalyticsPageStub,
  MonitoringPage: MonitoringPageStub,
} as const;

export type EmergencyStubName = keyof typeof EMERGENCY_STUBS;