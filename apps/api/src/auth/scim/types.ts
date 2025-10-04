export interface SCIMConfig {
  enabled: boolean;
  bearerToken: string;
  baseUrl: string;
  userMapping: {
    userName: string;
    email: string;
    givenName: string;
    familyName: string;
  };
  groupMapping?: {
    displayName: string;
    members: string;
  };
  organizationId: string;
}

export interface SCIMUser {
  id?: string;
  userName: string;
  name: {
    givenName: string;
    familyName: string;
    formatted?: string;
  };
  emails: Array<{
    value: string;
    type?: string;
    primary?: boolean;
  }>;
  active: boolean;
  groups?: Array<{
    value: string;
    display?: string;
  }>;
  meta?: {
    resourceType: 'User';
    created?: string;
    lastModified?: string;
    location?: string;
    version?: string;
  };
  schemas: string[];
  externalId?: string;
}

export interface SCIMGroup {
  id?: string;
  displayName: string;
  members?: Array<{
    value: string;
    display?: string;
    type?: 'User' | 'Group';
  }>;
  meta?: {
    resourceType: 'Group';
    created?: string;
    lastModified?: string;
    location?: string;
    version?: string;
  };
  schemas: string[];
  externalId?: string;
}

export interface SCIMListResponse<T> {
  schemas: string[];
  totalResults: number;
  startIndex: number;
  itemsPerPage: number;
  Resources: T[];
}

export interface SCIMError {
  schemas: string[];
  status: string;
  detail: string;
  scimType?: string;
}

export interface SCIMPatchOperation {
  op: 'add' | 'remove' | 'replace';
  path?: string;
  value?: any;
}

export interface SCIMPatchRequest {
  schemas: string[];
  Operations: SCIMPatchOperation[];
}

// SCIM 2.0 Schema URNs
export const SCIM_SCHEMAS = {
  USER: 'urn:ietf:params:scim:schemas:core:2.0:User',
  GROUP: 'urn:ietf:params:scim:schemas:core:2.0:Group',
  LIST_RESPONSE: 'urn:ietf:params:scim:api:messages:2.0:ListResponse',
  PATCH_OP: 'urn:ietf:params:scim:api:messages:2.0:PatchOp',
  ERROR: 'urn:ietf:params:scim:api:messages:2.0:Error'
} as const;