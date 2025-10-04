#!/usr/bin/env tsx

import { writeFileSync } from 'fs';
import { join } from 'path';

/**
 * Generate OpenAPI specification types
 * This creates TypeScript types for OpenAPI schema definitions
 */

function generateOpenAPITypes(): string {
  return `// OpenAPI specification types
// This file contains types for OpenAPI schema definitions

export interface OpenAPIInfo {
  title: string;
  version: string;
  description?: string;
  contact?: {
    name?: string;
    email?: string;
    url?: string;
  };
  license?: {
    name: string;
    url?: string;
  };
}

export interface OpenAPIServer {
  url: string;
  description?: string;
  variables?: Record<string, {
    default: string;
    description?: string;
    enum?: string[];
  }>;
}

export interface OpenAPITag {
  name: string;
  description?: string;
  externalDocs?: {
    description?: string;
    url: string;
  };
}

export interface OpenAPISecurityScheme {
  type: 'apiKey' | 'http' | 'oauth2' | 'openIdConnect';
  description?: string;
  name?: string;
  in?: 'query' | 'header' | 'cookie';
  scheme?: string;
  bearerFormat?: string;
  flows?: {
    implicit?: {
      authorizationUrl: string;
      scopes: Record<string, string>;
    };
    password?: {
      tokenUrl: string;
      scopes: Record<string, string>;
    };
    clientCredentials?: {
      tokenUrl: string;
      scopes: Record<string, string>;
    };
    authorizationCode?: {
      authorizationUrl: string;
      tokenUrl: string;
      scopes: Record<string, string>;
    };
  };
}

export interface OpenAPIParameter {
  name: string;
  in: 'query' | 'header' | 'path' | 'cookie';
  description?: string;
  required?: boolean;
  deprecated?: boolean;
  allowEmptyValue?: boolean;
  schema: OpenAPISchema;
  example?: any;
  examples?: Record<string, {
    summary?: string;
    description?: string;
    value?: any;
    externalValue?: string;
  }>;
}

export interface OpenAPIRequestBody {
  description?: string;
  content: Record<string, {
    schema: OpenAPISchema;
    example?: any;
    examples?: Record<string, any>;
  }>;
  required?: boolean;
}

export interface OpenAPIResponse {
  description: string;
  headers?: Record<string, {
    description?: string;
    required?: boolean;
    deprecated?: boolean;
    schema: OpenAPISchema;
  }>;
  content?: Record<string, {
    schema: OpenAPISchema;
    example?: any;
    examples?: Record<string, any>;
  }>;
}

export interface OpenAPIOperation {
  tags?: string[];
  summary?: string;
  description?: string;
  operationId?: string;
  parameters?: OpenAPIParameter[];
  requestBody?: OpenAPIRequestBody;
  responses: Record<string, OpenAPIResponse>;
  deprecated?: boolean;
  security?: Array<Record<string, string[]>>;
}

export interface OpenAPIPathItem {
  summary?: string;
  description?: string;
  get?: OpenAPIOperation;
  put?: OpenAPIOperation;
  post?: OpenAPIOperation;
  delete?: OpenAPIOperation;
  options?: OpenAPIOperation;
  head?: OpenAPIOperation;
  patch?: OpenAPIOperation;
  trace?: OpenAPIOperation;
  parameters?: OpenAPIParameter[];
}

export interface OpenAPISchema {
  type?: 'null' | 'boolean' | 'object' | 'array' | 'number' | 'string' | 'integer';
  format?: string;
  title?: string;
  description?: string;
  default?: any;
  example?: any;
  examples?: any[];
  enum?: any[];
  const?: any;
  multipleOf?: number;
  maximum?: number;
  exclusiveMaximum?: boolean;
  minimum?: number;
  exclusiveMinimum?: boolean;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  maxItems?: number;
  minItems?: number;
  uniqueItems?: boolean;
  maxProperties?: number;
  minProperties?: number;
  required?: string[];
  properties?: Record<string, OpenAPISchema>;
  additionalProperties?: boolean | OpenAPISchema;
  items?: OpenAPISchema;
  allOf?: OpenAPISchema[];
  oneOf?: OpenAPISchema[];
  anyOf?: OpenAPISchema[];
  not?: OpenAPISchema;
  nullable?: boolean;
  discriminator?: {
    propertyName: string;
    mapping?: Record<string, string>;
  };
  readOnly?: boolean;
  writeOnly?: boolean;
  deprecated?: boolean;
  $ref?: string;
}

export interface OpenAPIComponents {
  schemas?: Record<string, OpenAPISchema>;
  responses?: Record<string, OpenAPIResponse>;
  parameters?: Record<string, OpenAPIParameter>;
  examples?: Record<string, any>;
  requestBodies?: Record<string, OpenAPIRequestBody>;
  headers?: Record<string, any>;
  securitySchemes?: Record<string, OpenAPISecurityScheme>;
  links?: Record<string, any>;
  callbacks?: Record<string, any>;
}

export interface OpenAPIDocument {
  openapi: string;
  info: OpenAPIInfo;
  servers?: OpenAPIServer[];
  paths: Record<string, OpenAPIPathItem>;
  components?: OpenAPIComponents;
  security?: Array<Record<string, string[]>>;
  tags?: OpenAPITag[];
  externalDocs?: {
    description?: string;
    url: string;
  };
}

// Route definition types for Express
export interface RouteDefinition {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  path: string;
  summary: string;
  description?: string;
  tags: string[];
  operationId: string;
  parameters?: OpenAPIParameter[];
  requestBody?: OpenAPIRequestBody;
  responses: Record<string, OpenAPIResponse>;
  security?: Array<Record<string, string[]>>;
}

// API endpoint metadata
export interface EndpointMetadata {
  route: string;
  method: string;
  summary: string;
  description?: string;
  tags: string[];
  authenticated: boolean;
  permissions?: string[];
  rateLimit?: {
    windowMs: number;
    max: number;
  };
}

// Validation schema types
export interface ValidationSchema {
  params?: Record<string, any>;
  query?: Record<string, any>;
  body?: Record<string, any>;
  headers?: Record<string, any>;
}

// API documentation types
export interface APIDocumentation {
  title: string;
  description: string;
  version: string;
  baseUrl: string;
  endpoints: EndpointMetadata[];
  schemas: Record<string, OpenAPISchema>;
  examples: Record<string, any>;
}
`;
}

function main() {
  console.log('🔄 Generating OpenAPI types...');
  
  const outputPath = join(process.cwd(), 'src', 'openapi.ts');
  
  try {
    const generatedCode = generateOpenAPITypes();
    writeFileSync(outputPath, generatedCode);
    
    console.log('✅ Generated OpenAPI types');
    console.log(`📝 Output written to: ${outputPath}`);
    
  } catch (error) {
    console.error('❌ Failed to generate OpenAPI types:', error);
    process.exit(1);
  }
}

if (process.argv[1]?.includes('generate-openapi-types.ts')) {
  main();
}

export { main as generateOpenAPITypes };