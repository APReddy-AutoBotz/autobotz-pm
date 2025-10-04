// Custom Fields Service - Dynamic field system for Tasks, Projects, and Documents
import { PrismaClient } from '@prisma/client';
import { CustomField, CustomFieldValue, CustomFieldType, EntityType, CustomFieldOption } from './types';
import { z } from 'zod';

export class CustomFieldsService {
  constructor(private prisma: PrismaClient) {}

  // Create custom field
  async createCustomField(data: {
    name: string;
    type: CustomFieldType;
    entityType: EntityType;
    organizationId: string;
    isRequired?: boolean;
    defaultValue?: any;
    options?: Omit<CustomFieldOption, 'id'>[];
    validation?: any;
    metadata?: Record<string, any>;
  }): Promise<CustomField> {
    // Validate field configuration
    this.validateFieldConfiguration(data.type, data.options, data.validation);

    const customField = await this.prisma.customField.create({
      data: {
        name: data.name,
        type: data.type,
        entityType: data.entityType,
        organizationId: data.organizationId,
        isRequired: data.isRequired || false,
        defaultValue: data.defaultValue ? JSON.stringify(data.defaultValue) : null,
        options: data.options ? JSON.stringify(data.options) : null,
        validation: data.validation ? JSON.stringify(data.validation) : null,
        metadata: data.metadata ? JSON.stringify(data.metadata) : null,
      },
      include: {
        organization: true,
      }
    });

    return this.transformCustomField(customField);
  }

  // Get custom fields for entity type
  async getCustomFields(
    organizationId: string,
    entityType?: EntityType,
    includeInactive = false
  ): Promise<CustomField[]> {
    const fields = await this.prisma.customField.findMany({
      where: {
        organizationId,
        ...(entityType && { entityType }),
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: [
        { entityType: 'asc' },
        { name: 'asc' }
      ]
    });

    return fields.map(field => this.transformCustomField(field));
  }

  // Update custom field
  async updateCustomField(
    fieldId: string,
    organizationId: string,
    updates: Partial<{
      name: string;
      isRequired: boolean;
      defaultValue: any;
      options: Omit<CustomFieldOption, 'id'>[];
      validation: any;
      metadata: Record<string, any>;
      isActive: boolean;
    }>
  ): Promise<CustomField> {
    // Validate updates
    if (updates.options || updates.validation) {
      const existingField = await this.prisma.customField.findFirst({
        where: { id: fieldId, organizationId }
      });
      
      if (!existingField) {
        throw new Error('Custom field not found');
      }

      this.validateFieldConfiguration(
        existingField.type as CustomFieldType,
        updates.options,
        updates.validation
      );
    }

    const updatedField = await this.prisma.customField.update({
      where: { id: fieldId },
      data: {
        ...(updates.name && { name: updates.name }),
        ...(updates.isRequired !== undefined && { isRequired: updates.isRequired }),
        ...(updates.defaultValue !== undefined && { 
          defaultValue: updates.defaultValue ? JSON.stringify(updates.defaultValue) : null 
        }),
        ...(updates.options && { options: JSON.stringify(updates.options) }),
        ...(updates.validation && { validation: JSON.stringify(updates.validation) }),
        ...(updates.metadata && { metadata: JSON.stringify(updates.metadata) }),
        ...(updates.isActive !== undefined && { isActive: updates.isActive }),
      }
    });

    return this.transformCustomField(updatedField);
  }

  // Delete custom field (soft delete)
  async deleteCustomField(fieldId: string, organizationId: string): Promise<void> {
    await this.prisma.customField.update({
      where: { id: fieldId },
      data: { isActive: false }
    });

    // Optionally archive all values for this field
    await this.prisma.customFieldValue.updateMany({
      where: { fieldId },
      data: { isActive: false }
    });
  }

  // Set custom field value
  async setCustomFieldValue(data: {
    fieldId: string;
    entityId: string;
    entityType: EntityType;
    value: any;
    organizationId: string;
  }): Promise<CustomFieldValue> {
    // Get field definition for validation
    const field = await this.prisma.customField.findFirst({
      where: { 
        id: data.fieldId, 
        organizationId: data.organizationId,
        entityType: data.entityType,
        isActive: true
      }
    });

    if (!field) {
      throw new Error('Custom field not found or inactive');
    }

    // Validate value against field type and constraints
    const validatedValue = this.validateFieldValue(
      field.type as CustomFieldType,
      data.value,
      field.validation ? JSON.parse(field.validation) : null,
      field.options ? JSON.parse(field.options) : null
    );

    // Upsert the value
    const customValue = await this.prisma.customFieldValue.upsert({
      where: {
        fieldId_entityId_entityType: {
          fieldId: data.fieldId,
          entityId: data.entityId,
          entityType: data.entityType
        }
      },
      update: {
        value: JSON.stringify(validatedValue),
        updatedAt: new Date()
      },
      create: {
        fieldId: data.fieldId,
        entityId: data.entityId,
        entityType: data.entityType,
        value: JSON.stringify(validatedValue),
        organizationId: data.organizationId
      }
    });

    return this.transformCustomFieldValue(customValue);
  }

  // Get custom field values for entity
  async getCustomFieldValues(
    entityId: string,
    entityType: EntityType,
    organizationId: string
  ): Promise<CustomFieldValue[]> {
    const values = await this.prisma.customFieldValue.findMany({
      where: {
        entityId,
        entityType,
        organizationId,
        isActive: true
      },
      include: {
        field: true
      }
    });

    return values.map(value => this.transformCustomFieldValue(value));
  }

  // Get custom field values for multiple entities
  async getCustomFieldValuesForEntities(
    entityIds: string[],
    entityType: EntityType,
    organizationId: string
  ): Promise<Record<string, CustomFieldValue[]>> {
    const values = await this.prisma.customFieldValue.findMany({
      where: {
        entityId: { in: entityIds },
        entityType,
        organizationId,
        isActive: true
      },
      include: {
        field: true
      }
    });

    const grouped: Record<string, CustomFieldValue[]> = {};
    for (const value of values) {
      if (!grouped[value.entityId]) {
        grouped[value.entityId] = [];
      }
      grouped[value.entityId].push(this.transformCustomFieldValue(value));
    }

    return grouped;
  }

  // Delete custom field value
  async deleteCustomFieldValue(
    fieldId: string,
    entityId: string,
    entityType: EntityType,
    organizationId: string
  ): Promise<void> {
    await this.prisma.customFieldValue.updateMany({
      where: {
        fieldId,
        entityId,
        entityType,
        organizationId
      },
      data: { isActive: false }
    });
  }

  // Search entities by custom field values
  async searchByCustomField(
    organizationId: string,
    entityType: EntityType,
    fieldId: string,
    searchValue: any,
    operator: 'equals' | 'contains' | 'gt' | 'lt' | 'in' = 'equals'
  ): Promise<string[]> {
    const field = await this.prisma.customField.findFirst({
      where: { id: fieldId, organizationId, entityType }
    });

    if (!field) {
      throw new Error('Custom field not found');
    }

    let whereClause: any = {
      fieldId,
      organizationId,
      entityType,
      isActive: true
    };

    // Build search condition based on operator and field type
    switch (operator) {
      case 'equals':
        whereClause.value = JSON.stringify(searchValue);
        break;
      case 'contains':
        whereClause.value = { contains: searchValue };
        break;
      case 'in':
        if (Array.isArray(searchValue)) {
          whereClause.value = { in: searchValue.map(v => JSON.stringify(v)) };
        }
        break;
      // For gt/lt, we'd need more complex JSON querying
    }

    const values = await this.prisma.customFieldValue.findMany({
      where: whereClause,
      select: { entityId: true }
    });

    return values.map(v => v.entityId);
  }

  // Private helper methods
  private validateFieldConfiguration(
    type: CustomFieldType,
    options?: Omit<CustomFieldOption, 'id'>[],
    validation?: any
  ): void {
    // Validate that SELECT/MULTI_SELECT fields have options
    if ((type === 'SELECT' || type === 'MULTI_SELECT') && (!options || options.length === 0)) {
      throw new Error(`${type} fields must have at least one option`);
    }

    // Validate that non-select fields don't have options
    if (type !== 'SELECT' && type !== 'MULTI_SELECT' && options && options.length > 0) {
      throw new Error(`${type} fields cannot have options`);
    }

    // Validate field-specific constraints
    if (validation) {
      switch (type) {
        case 'NUMBER':
        case 'CURRENCY':
        case 'PERCENTAGE':
          if (validation.min !== undefined && validation.max !== undefined && validation.min > validation.max) {
            throw new Error('Minimum value cannot be greater than maximum value');
          }
          break;
        case 'TEXT':
          if (validation.pattern && typeof validation.pattern !== 'string') {
            throw new Error('Pattern validation must be a string');
          }
          break;
      }
    }
  }

  private validateFieldValue(
    type: CustomFieldType,
    value: any,
    validation?: any,
    options?: CustomFieldOption[]
  ): any {
    if (value === null || value === undefined) {
      return null;
    }

    switch (type) {
      case 'TEXT':
        if (typeof value !== 'string') {
          throw new Error('Text field value must be a string');
        }
        if (validation?.pattern && !new RegExp(validation.pattern).test(value)) {
          throw new Error('Value does not match required pattern');
        }
        if (validation?.min && value.length < validation.min) {
          throw new Error(`Value must be at least ${validation.min} characters`);
        }
        if (validation?.max && value.length > validation.max) {
          throw new Error(`Value must be at most ${validation.max} characters`);
        }
        return value;

      case 'NUMBER':
      case 'CURRENCY':
      case 'PERCENTAGE':
        const numValue = typeof value === 'string' ? parseFloat(value) : value;
        if (isNaN(numValue)) {
          throw new Error('Numeric field value must be a valid number');
        }
        if (validation?.min !== undefined && numValue < validation.min) {
          throw new Error(`Value must be at least ${validation.min}`);
        }
        if (validation?.max !== undefined && numValue > validation.max) {
          throw new Error(`Value must be at most ${validation.max}`);
        }
        return numValue;

      case 'BOOLEAN':
        return Boolean(value);

      case 'DATE':
      case 'DATETIME':
        const dateValue = new Date(value);
        if (isNaN(dateValue.getTime())) {
          throw new Error('Date field value must be a valid date');
        }
        return dateValue.toISOString();

      case 'SELECT':
        if (!options || !options.find(opt => opt.value === value)) {
          throw new Error('Value must be one of the available options');
        }
        return value;

      case 'MULTI_SELECT':
        if (!Array.isArray(value)) {
          throw new Error('Multi-select field value must be an array');
        }
        const validOptions = options?.map(opt => opt.value) || [];
        for (const val of value) {
          if (!validOptions.includes(val)) {
            throw new Error(`Invalid option: ${val}`);
          }
        }
        return value;

      case 'URL':
        try {
          new URL(value);
          return value;
        } catch {
          throw new Error('URL field value must be a valid URL');
        }

      case 'EMAIL':
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          throw new Error('Email field value must be a valid email address');
        }
        return value;

      case 'PHONE':
        // Basic phone validation - can be enhanced
        const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
        if (!phoneRegex.test(value.replace(/[\s\-\(\)]/g, ''))) {
          throw new Error('Phone field value must be a valid phone number');
        }
        return value;

      default:
        return value;
    }
  }

  private transformCustomField(field: any): CustomField {
    return {
      id: field.id,
      name: field.name,
      type: field.type as CustomFieldType,
      entityType: field.entityType as EntityType,
      organizationId: field.organizationId,
      isRequired: field.isRequired,
      defaultValue: field.defaultValue ? JSON.parse(field.defaultValue) : null,
      options: field.options ? JSON.parse(field.options) : null,
      validation: field.validation ? JSON.parse(field.validation) : null,
      metadata: field.metadata ? JSON.parse(field.metadata) : null,
      createdAt: field.createdAt,
      updatedAt: field.updatedAt,
    };
  }

  private transformCustomFieldValue(value: any): CustomFieldValue {
    return {
      id: value.id,
      fieldId: value.fieldId,
      entityId: value.entityId,
      entityType: value.entityType as EntityType,
      value: value.value ? JSON.parse(value.value) : null,
      organizationId: value.organizationId,
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
    };
  }
}