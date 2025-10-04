/**
 * Enterprise Page Templates
 * 
 * Standardized page templates following the enterprise design system.
 * These templates provide consistent layouts and functionality across the application.
 */

// CRUD Templates
export { default as CrudListPage, type CrudListPageProps, type ColumnDef } from './CrudListPage';
export { default as CrudDetailPage, type CrudDetailPageProps, type TabConfig } from './CrudDetailPage';

// Dashboard Template
export { default as DashboardPage, type DashboardPageProps, type KPITile } from './DashboardPage';

// Document Template
export { default as DocsPage, type DocsPageProps } from './DocsPage';

// Flow Template
export { default as FlowsPage, type FlowsPageProps } from './FlowsPage';