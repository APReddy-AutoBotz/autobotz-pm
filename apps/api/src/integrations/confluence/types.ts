/**
 * Confluence Integration Types
 * Defines interfaces for Confluence API integration
 */

export interface ConfluenceConfig {
  baseUrl: string;
  username?: string;
  apiToken?: string;
  accessToken?: string;
  cloudId?: string;
}

export interface ConfluenceSpace {
  id: string;
  key: string;
  name: string;
  type: 'global' | 'personal';
  status: string;
}

export interface ConfluencePage {
  id: string;
  type: 'page';
  status: 'current' | 'draft' | 'archived';
  title: string;
  spaceId?: string;
  parentId?: string;
  version: {
    number: number;
    message?: string;
  };
  body: {
    storage: {
      value: string;
      representation: 'storage';
    };
  };
  _links?: {
    webui?: string;
    self?: string;
  };
}

export interface ConfluenceAttachment {
  id: string;
  type: 'attachment';
  title: string;
  mediaType: string;
  fileSize: number;
  downloadUrl?: string;
  _links?: {
    download?: string;
  };
}

export interface ConfluencePageCreateRequest {
  spaceId: string;
  title: string;
  parentId?: string | undefined;
  body: {
    storage: {
      value: string;
      representation: 'storage';
    };
  };
  status?: 'current' | 'draft';
}

export interface ConfluencePageUpdateRequest {
  id: string;
  version: {
    number: number;
    message?: string;
  };
  title: string;
  body: {
    storage: {
      value: string;
      representation: 'storage';
    };
  };
  status?: 'current' | 'draft';
}

export interface ConfluenceExportOptions {
  spaceKey: string;
  parentPageId?: string;
  includeAttachments?: boolean;
  createBacklinks?: boolean;
  organizationByType?: boolean;
}

export interface ConfluenceExportResult {
  success: boolean;
  pageId: string;
  pageUrl: string;
  attachments: ConfluenceAttachment[];
  backlinks: string[];
  error?: string;
}

export interface ConfluenceSyncStatus {
  documentId: string;
  confluencePageId: string;
  lastSyncedAt: Date;
  syncDirection: 'to_confluence' | 'from_confluence' | 'bidirectional';
  status: 'synced' | 'pending' | 'conflict' | 'error';
  conflictDetails?: {
    documentVersion: number;
    confluenceVersion: number;
    conflictType: 'content' | 'metadata' | 'both';
  };
}

export interface DocumentTypeMapping {
  documentType: string;
  confluenceSpaceKey: string;
  parentPageId?: string;
  templateId?: string;
}
