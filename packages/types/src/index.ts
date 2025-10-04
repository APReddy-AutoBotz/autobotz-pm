// Shared TypeScript types for AutoBotZ PM
// This package provides type-safe interfaces for the entire application

// Database types (generated from Prisma schema)
export * from './database';

// API types (request/response interfaces)
export * from './api';

// Common utility types (UI components, forms, etc.)
export * from './common';

// User types (explicit re-export to avoid conflicts)
export type { User as AuthUser } from './user';

// OpenAPI specification types
export * from './openapi';

// Validation utilities and schemas
export * from './validation';

// Meeting Document Generator types (namespaced to avoid conflicts)
export * as MeetingDocumentGenerator from './meeting-document-generator';