/**
 * Template Engine Package
 * Professional document template system with rendering, validation, and versioning
 */

// Core types
export * from './types';

// Template engine
export { TemplateEngine } from './template-engine';

// Version management
export { TemplateVersionManager } from './version-manager';
export type { VersionComparison, VersionHistory } from './version-manager';

// Template registry
export { TemplateRegistry } from './template-registry';

// Template definitions
export { BRD_TEMPLATE, BRD_SECTIONS } from './definitions/brd-template';
export { PRD_TEMPLATE, PRD_SECTIONS } from './definitions/prd-template';
export { PDD_TEMPLATE, PDD_SECTIONS } from './definitions/pdd-template';
export { SDD_TEMPLATE, SDD_SECTIONS } from './definitions/sdd-template';
export { ADLC_TEMPLATE, ADLC_SECTIONS } from './definitions/adlc-template';

// Document generator
export { 
  DocumentGenerator,
  type ExtractedRequirement,
  type DocumentGenerationRequest,
  type DocumentGenerationResult,
  type DocumentStatistics
} from './document-generator';
