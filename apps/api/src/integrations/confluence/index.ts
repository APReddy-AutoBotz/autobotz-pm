/**
 * Confluence Integration Module
 * Exports all Confluence integration components
 */

export { ConfluenceClient } from './client';
export { ConfluenceConverter } from './converter';
export { ConfluenceIntegrationService } from './service';
export { default as confluenceRoutes } from './routes';

export type {
  ConfluenceConfig,
  ConfluenceSpace,
  ConfluencePage,
  ConfluenceAttachment,
  ConfluencePageCreateRequest,
  ConfluencePageUpdateRequest,
  ConfluenceExportOptions,
  ConfluenceExportResult,
  ConfluenceSyncStatus,
  DocumentTypeMapping,
} from './types';
