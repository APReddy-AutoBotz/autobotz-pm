#!/usr/bin/env tsx

/**
 * Validate Document Schema
 * 
 * This script validates that the document-related models are correctly defined
 * in the Prisma schema and can be used for database operations.
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface SchemaValidation {
  model: string;
  requiredFields: string[];
  relationships: string[];
}

const DOCUMENT_MODELS: SchemaValidation[] = [
  {
    model: 'Document',
    requiredFields: ['id', 'title', 'type', 'content', 'status', 'authorId', 'orgId', 'version'],
    relationships: ['template', 'project', 'author', 'organization', 'versions', 'tasks', 'meetingTranscripts']
  },
  {
    model: 'DocumentTemplate',
    requiredFields: ['id', 'name', 'type', 'structure', 'styling', 'orgId', 'createdBy'],
    relationships: ['organization', 'creator', 'documents']
  },
  {
    model: 'DocumentVersion',
    requiredFields: ['id', 'documentId', 'version', 'content', 'createdBy'],
    relationships: ['document', 'author']
  },
  {
    model: 'MeetingTranscript',
    requiredFields: ['id', 'filename', 'content', 'extractedData', 'uploadedBy', 'orgId'],
    relationships: ['document', 'uploader', 'organization']
  },
  {
    model: 'ProcessMetrics',
    requiredFields: ['id', 'boardId', 'metric', 'value', 'period', 'date'],
    relationships: ['board', 'task']
  }
];

function validateSchema(): boolean {
  try {
    const schemaPath = join(__dirname, '..', 'prisma', 'schema.prisma');
    const schemaContent = readFileSync(schemaPath, 'utf-8');

    console.log('🔍 Validating document-related models in Prisma schema...\n');

    let allValid = true;

    for (const modelValidation of DOCUMENT_MODELS) {
      console.log(`📋 Validating ${modelValidation.model} model...`);

      // Check if model exists
      const modelRegex = new RegExp(`model\\s+${modelValidation.model}\\s*{`, 'g');
      if (!modelRegex.test(schemaContent)) {
        console.error(`❌ Model ${modelValidation.model} not found in schema`);
        allValid = false;
        continue;
      }

      // Extract model definition
      const modelStartRegex = new RegExp(`model\\s+${modelValidation.model}\\s*{`);
      const modelStartMatch = schemaContent.match(modelStartRegex);
      if (!modelStartMatch) {
        console.error(`❌ Could not parse ${modelValidation.model} model`);
        allValid = false;
        continue;
      }

      const modelStartIndex = schemaContent.indexOf(modelStartMatch[0]);
      let braceCount = 0;
      let modelEndIndex = modelStartIndex;
      let inModel = false;

      for (let i = modelStartIndex; i < schemaContent.length; i++) {
        if (schemaContent[i] === '{') {
          braceCount++;
          inModel = true;
        } else if (schemaContent[i] === '}') {
          braceCount--;
          if (inModel && braceCount === 0) {
            modelEndIndex = i;
            break;
          }
        }
      }

      const modelDefinition = schemaContent.substring(modelStartIndex, modelEndIndex + 1);

      // Validate required fields
      let fieldsValid = true;
      for (const field of modelValidation.requiredFields) {
        const fieldRegex = new RegExp(`\\s+${field}\\s+`, 'g');
        if (!fieldRegex.test(modelDefinition)) {
          console.error(`  ❌ Required field '${field}' not found`);
          fieldsValid = false;
          allValid = false;
        }
      }

      // Validate relationships
      let relationshipsValid = true;
      for (const relationship of modelValidation.relationships) {
        const relationshipRegex = new RegExp(`\\s+${relationship}\\s+`, 'g');
        if (!relationshipRegex.test(modelDefinition)) {
          console.error(`  ❌ Relationship '${relationship}' not found`);
          relationshipsValid = false;
          allValid = false;
        }
      }

      if (fieldsValid && relationshipsValid) {
        console.log(`  ✅ ${modelValidation.model} model is valid`);
      }

      console.log('');
    }

    // Validate enum-like string fields
    console.log('📋 Validating document type and status constraints...');
    
    const documentTypes = ['PDD', 'BRD', 'PRD', 'SRS', 'FRD', 'TRD'];
    const documentStatuses = ['DRAFT', 'REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED'];
    const boardTypes = ['KANBAN', 'LIST', 'PROCESS_FLOW', 'TIMELINE', 'SWIMLANES'];
    const metricTypes = ['cycle_time', 'lead_time', 'throughput', 'bottleneck_score'];

    // Check if comments document the valid values
    const hasDocumentTypeComment = schemaContent.includes('PDD (Process Definition Document)');
    const hasDocumentStatusComment = schemaContent.includes('Document statuses: DRAFT, REVIEW');
    const hasBoardTypeComment = schemaContent.includes('Board types: KANBAN, LIST');
    const hasMetricTypeComment = schemaContent.includes('Metrics: cycle_time, lead_time');

    if (hasDocumentTypeComment) {
      console.log('  ✅ Document types are documented');
    } else {
      console.error('  ❌ Document types not documented in schema comments');
      allValid = false;
    }

    if (hasDocumentStatusComment) {
      console.log('  ✅ Document statuses are documented');
    } else {
      console.error('  ❌ Document statuses not documented in schema comments');
      allValid = false;
    }

    if (hasBoardTypeComment) {
      console.log('  ✅ Board types are documented');
    } else {
      console.error('  ❌ Board types not documented in schema comments');
      allValid = false;
    }

    if (hasMetricTypeComment) {
      console.log('  ✅ Metric types are documented');
    } else {
      console.error('  ❌ Metric types not documented in schema comments');
      allValid = false;
    }

    console.log('\n' + '='.repeat(50));
    
    if (allValid) {
      console.log('✅ All document-related models are valid!');
      console.log('\n📊 Summary:');
      console.log(`  • ${DOCUMENT_MODELS.length} models validated`);
      console.log('  • All required fields present');
      console.log('  • All relationships defined');
      console.log('  • Type constraints documented');
      return true;
    } else {
      console.log('❌ Schema validation failed!');
      console.log('\n🔧 Please fix the issues above and run validation again.');
      return false;
    }

  } catch (error) {
    console.error('❌ Error validating schema:', error);
    return false;
  }
}

// Run validation
const isValid = validateSchema();
process.exit(isValid ? 0 : 1);