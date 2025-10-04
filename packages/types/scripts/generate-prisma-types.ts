#!/usr/bin/env tsx

import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

/**
 * Generate TypeScript interfaces from Prisma schema
 * This script parses the Prisma schema and generates corresponding TypeScript types
 */

interface ModelField {
  name: string;
  type: string;
  isOptional: boolean;
  isArray: boolean;
  isRelation: boolean;
  relationName?: string;
}

interface Model {
  name: string;
  fields: ModelField[];
}

function parsePrismaSchema(schemaPath: string): Model[] {
  const schema = readFileSync(schemaPath, 'utf-8');
  const models: Model[] = [];
  
  // Split schema into lines and find model definitions
  const lines = schema.split('\n');
  let currentModel: Model | null = null;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Start of model definition
    if (line.startsWith('model ')) {
      const modelName = line.split(' ')[1];
      currentModel = {
        name: modelName,
        fields: []
      };
    }
    
    // End of model definition
    if (line === '}' && currentModel) {
      models.push(currentModel);
      currentModel = null;
    }
    
    // Field definition within model
    if (currentModel && line.includes(' ') && !line.startsWith('@@') && !line.startsWith('//') && line !== '{' && line.trim() !== '') {
      const field = parseField(line);
      if (field) {
        currentModel.fields.push(field);
      }
    }
  }
  
  return models;
}

function parseField(line: string): ModelField | null {
  // Parse field definition like: "id String @id @default(cuid())"
  const trimmed = line.trim();
  
  // Skip relation definitions that start with model names
  if (trimmed.includes('@relation')) {
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2) return null;
    
    const name = parts[0];
    let type = parts[1];
    
    // Check if field is optional
    const isOptional = type.endsWith('?');
    if (isOptional) {
      type = type.slice(0, -1);
    }
    
    // Check if field is array
    const isArray = type.endsWith('[]');
    if (isArray) {
      type = type.slice(0, -2);
    }
    
    return {
      name,
      type,
      isOptional,
      isArray,
      isRelation: true,
      relationName: type
    };
  }
  
  const parts = trimmed.split(/\s+/);
  if (parts.length < 2) return null;
  
  const name = parts[0];
  let type = parts[1];
  
  // Check if field is optional
  const isOptional = type.endsWith('?');
  if (isOptional) {
    type = type.slice(0, -1);
  }
  
  // Check if field is array
  const isArray = type.endsWith('[]');
  if (isArray) {
    type = type.slice(0, -2);
  }
  
  // Check if it's a relation (starts with uppercase and not a primitive type)
  const isRelation = /^[A-Z]/.test(type) && !['String', 'Int', 'DateTime', 'Boolean', 'Float', 'Json', 'Bytes'].includes(type);
  
  return {
    name,
    type,
    isOptional,
    isArray,
    isRelation,
    relationName: isRelation ? type : undefined
  };
}

function mapPrismaTypeToTypeScript(prismaType: string): string {
  const typeMap: Record<string, string> = {
    'String': 'string',
    'Int': 'number',
    'Float': 'number',
    'Boolean': 'boolean',
    'DateTime': 'Date',
    'Json': 'any',
    'Bytes': 'Buffer'
  };
  
  return typeMap[prismaType] || prismaType;
}

function generateTypeScriptInterface(model: Model): string {
  const interfaceName = model.name;
  let interfaceCode = `export interface ${interfaceName} {\n`;
  
  for (const field of model.fields) {
    if (field.isRelation) {
      // Skip relation fields in base interface - they'll be in separate relation types
      continue;
    }
    
    let fieldType = mapPrismaTypeToTypeScript(field.type);
    
    if (field.isArray) {
      fieldType += '[]';
    }
    
    const optional = field.isOptional ? '?' : '';
    interfaceCode += `  ${field.name}${optional}: ${fieldType};\n`;
  }
  
  interfaceCode += '}\n\n';
  
  // Generate relation interface if model has relations
  const relationFields = model.fields.filter(f => f.isRelation);
  if (relationFields.length > 0) {
    interfaceCode += `export interface ${interfaceName}WithRelations extends ${interfaceName} {\n`;
    
    for (const field of relationFields) {
      let fieldType = field.relationName!;
      
      if (field.isArray) {
        fieldType += '[]';
      }
      
      const optional = field.isOptional ? '?' : '';
      interfaceCode += `  ${field.name}${optional}: ${fieldType}${field.isArray ? '' : field.isOptional ? ' | null' : ''};\n`;
    }
    
    interfaceCode += '}\n\n';
  }
  
  return interfaceCode;
}

function generateCreateUpdateTypes(model: Model): string {
  const modelName = model.name;
  let code = '';
  
  // Generate Create type (exclude id, createdAt, updatedAt)
  const createFields = model.fields.filter(f => 
    !f.isRelation && 
    !['id', 'createdAt', 'updatedAt'].includes(f.name)
  );
  
  if (createFields.length > 0) {
    code += `export interface Create${modelName} {\n`;
    for (const field of createFields) {
      let fieldType = mapPrismaTypeToTypeScript(field.type);
      if (field.isArray) fieldType += '[]';
      
      const optional = field.isOptional || field.name.endsWith('Id') ? '?' : '';
      code += `  ${field.name}${optional}: ${fieldType};\n`;
    }
    code += '}\n\n';
  }
  
  // Generate Update type (all fields optional except relations)
  const updateFields = model.fields.filter(f => 
    !f.isRelation && 
    f.name !== 'id'
  );
  
  if (updateFields.length > 0) {
    code += `export interface Update${modelName} {\n`;
    for (const field of updateFields) {
      let fieldType = mapPrismaTypeToTypeScript(field.type);
      if (field.isArray) fieldType += '[]';
      
      code += `  ${field.name}?: ${fieldType};\n`;
    }
    code += '}\n\n';
  }
  
  return code;
}

function generateEnums(): string {
  return `// Enums from Prisma schema
export enum UserRole {
  ADMIN = 'ADMIN',
  MEMBER = 'MEMBER',
  VIEWER = 'VIEWER',
}

export enum BoardType {
  KANBAN = 'KANBAN',
  LIST = 'LIST',
}

export enum TaskStatus {
  TODO = 'TODO',
  IN_PROGRESS = 'IN_PROGRESS',
  DONE = 'DONE',
  BLOCKED = 'BLOCKED',
}

export enum Priority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export enum CustomFieldType {
  TEXT = 'TEXT',
  NUMBER = 'NUMBER',
  DATE = 'DATE',
  SELECT = 'SELECT',
  MULTI_SELECT = 'MULTI_SELECT',
}

`;
}

function main() {
  console.log('🔄 Generating TypeScript types from Prisma schema...');
  
  const schemaPath = join(process.cwd(), '..', 'db', 'prisma', 'schema.prisma');
  const outputPath = join(process.cwd(), 'src', 'database.ts');
  
  try {
    const models = parsePrismaSchema(schemaPath);
    
    let generatedCode = `// Generated TypeScript types from Prisma schema
// This file is auto-generated. Do not edit manually.

`;
    
    // Add enums first
    generatedCode += generateEnums();
    
    // Generate interfaces for each model
    for (const model of models) {
      generatedCode += generateTypeScriptInterface(model);
      generatedCode += generateCreateUpdateTypes(model);
    }
    
    // Add utility types
    generatedCode += `// Utility types
export type EntityId = string;
export type Timestamp = Date;

// Common database operations
export interface DatabaseEntity {
  id: EntityId;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

// Pagination types
export interface PaginationOptions {
  skip?: number;
  take?: number;
  orderBy?: Record<string, 'asc' | 'desc'>;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  hasMore: boolean;
}
`;
    
    writeFileSync(outputPath, generatedCode);
    
    console.log(`✅ Generated ${models.length} model interfaces`);
    console.log(`📝 Output written to: ${outputPath}`);
    
  } catch (error) {
    console.error('❌ Failed to generate types:', error);
    process.exit(1);
  }
}

if (process.argv[1]?.includes('generate-prisma-types.ts')) {
  main();
}

export { main as generatePrismaTypes };