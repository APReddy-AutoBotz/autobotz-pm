// Data Migration Framework for Jira, Linear, ClickUp with field mapping
import { PrismaClient } from '@prisma/client';
import { MigrationJob, MigrationStatus, FieldMapping, MigrationError, MigrationResult, IntegrationProvider } from './types';
import axios from 'axios';

export class MigrationService {
  constructor(private prisma: PrismaClient) {}

  // Create migration job
  async createMigrationJob(data: {
    name: string;
    sourceProvider: IntegrationProvider;
    sourceConfiguration: Record<string, any>;
    fieldMapping: FieldMapping;
    organizationId: string;
    projectId?: string;
  }): Promise<MigrationJob> {
    const job = await this.prisma.migrationJob.create({
      data: {
        name: data.name,
        sourceProvider: data.sourceProvider,
        sourceConfiguration: JSON.stringify(data.sourceConfiguration),
        fieldMapping: JSON.stringify(data.fieldMapping),
        organizationId: data.organizationId,
        projectId: data.projectId,
        status: 'PENDING',
        progress: 0,
        totalItems: 0,
        processedItems: 0,
        errorCount: 0,
        errors: JSON.stringify([]),
      }
    });

    return this.transformMigrationJob(job);
  }

  // Get migration jobs
  async getMigrationJobs(organizationId: string): Promise<MigrationJob[]> {
    const jobs = await this.prisma.migrationJob.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' }
    });

    return jobs.map(job => this.transformMigrationJob(job));
  }

  // Get migration job by ID
  async getMigrationJob(jobId: string, organizationId: string): Promise<MigrationJob | null> {
    const job = await this.prisma.migrationJob.findFirst({
      where: { id: jobId, organizationId }
    });

    return job ? this.transformMigrationJob(job) : null;
  }

  // Start migration job
  async startMigration(jobId: string, organizationId: string): Promise<void> {
    const job = await this.prisma.migrationJob.findFirst({
      where: { id: jobId, organizationId, status: 'PENDING' }
    });

    if (!job) {
      throw new Error('Migration job not found or already started');
    }

    // Update status to analyzing
    await this.prisma.migrationJob.update({
      where: { id: jobId },
      data: { status: 'ANALYZING' }
    });

    // Start migration process asynchronously
    this.executeMigration(jobId).catch(error => {
      console.error('Migration failed:', error);
      this.updateJobStatus(jobId, 'FAILED', error.message);
    });
  }

  // Cancel migration job
  async cancelMigration(jobId: string, organizationId: string): Promise<void> {
    await this.prisma.migrationJob.update({
      where: { id: jobId },
      data: { status: 'CANCELLED' }
    });
  }

  // Analyze source data
  async analyzeSourceData(
    sourceProvider: IntegrationProvider,
    sourceConfiguration: Record<string, any>
  ): Promise<{
    totalItems: number;
    itemTypes: Record<string, number>;
    sampleData: any[];
    suggestedMapping: FieldMapping;
  }> {
    switch (sourceProvider) {
      case 'JIRA':
        return await this.analyzeJiraData(sourceConfiguration);
      case 'LINEAR':
        return await this.analyzeLinearData(sourceConfiguration);
      case 'CLICKUP':
        return await this.analyzeClickUpData(sourceConfiguration);
      default:
        throw new Error(`Unsupported source provider: ${sourceProvider}`);
    }
  }

  // Execute migration
  private async executeMigration(jobId: string): Promise<void> {
    const job = await this.prisma.migrationJob.findUnique({
      where: { id: jobId }
    });

    if (!job) {
      throw new Error('Migration job not found');
    }

    const sourceConfig = JSON.parse(job.sourceConfiguration);
    const fieldMapping = JSON.parse(job.fieldMapping);
    const errors: MigrationError[] = [];

    try {
      // Update status to migrating
      await this.updateJobStatus(jobId, 'MIGRATING');

      // Get source data
      const sourceData = await this.getSourceData(
        job.sourceProvider as IntegrationProvider,
        sourceConfig
      );

      // Update total items
      await this.prisma.migrationJob.update({
        where: { id: jobId },
        data: { totalItems: sourceData.length }
      });

      let processedItems = 0;
      const entityCounts = {
        projects: 0,
        tasks: 0,
        users: 0,
        comments: 0,
        attachments: 0
      };

      // Process each item
      for (const item of sourceData) {
        try {
          const result = await this.migrateItem(
            item,
            fieldMapping,
            job.organizationId,
            job.projectId
          );

          // Update entity counts
          if (result.type === 'project') entityCounts.projects++;
          else if (result.type === 'task') entityCounts.tasks++;
          else if (result.type === 'user') entityCounts.users++;
          else if (result.type === 'comment') entityCounts.comments++;
          else if (result.type === 'attachment') entityCounts.attachments++;

          processedItems++;
        } catch (error: any) {
          errors.push({
            itemId: item.id || item.key || 'unknown',
            itemType: item.type || 'unknown',
            error: error.message,
            field: error.field,
            value: error.value
          });
        }

        // Update progress
        const progress = Math.round((processedItems / sourceData.length) * 100);
        await this.prisma.migrationJob.update({
          where: { id: jobId },
          data: {
            processedItems,
            progress,
            errorCount: errors.length,
            errors: JSON.stringify(errors)
          }
        });
      }

      // Create migration result
      const result: MigrationResult = {
        summary: {
          totalItems: sourceData.length,
          successfulItems: processedItems - errors.length,
          failedItems: errors.length,
          skippedItems: 0
        },
        entities: entityCounts,
        customFields: 0, // Would be calculated based on custom field creation
        duration: Date.now() - job.createdAt.getTime()
      };

      // Update job as completed
      await this.prisma.migrationJob.update({
        where: { id: jobId },
        data: {
          status: 'COMPLETED',
          result: JSON.stringify(result),
          completedAt: new Date()
        }
      });

    } catch (error: any) {
      await this.updateJobStatus(jobId, 'FAILED', error.message);
      throw error;
    }
  }

  // Jira data analysis
  private async analyzeJiraData(config: any): Promise<{
    totalItems: number;
    itemTypes: Record<string, number>;
    sampleData: any[];
    suggestedMapping: FieldMapping;
  }> {
    try {
      const response = await axios.get(`${config.baseUrl}/rest/api/3/search`, {
        auth: {
          username: config.email,
          password: config.apiToken
        },
        params: {
          jql: `project = ${config.projectKey}`,
          maxResults: 10,
          fields: 'summary,description,status,priority,assignee,created,updated,issuetype'
        }
      });

      const issues = response.data.issues;
      const itemTypes: Record<string, number> = {};

      // Count issue types
      issues.forEach((issue: any) => {
        const type = issue.fields.issuetype.name;
        itemTypes[type] = (itemTypes[type] || 0) + 1;
      });

      // Suggested field mapping for Jira
      const suggestedMapping: FieldMapping = {
        'summary': {
          targetField: 'title',
          targetType: 'string',
          required: true
        },
        'description': {
          targetField: 'description',
          targetType: 'string',
          required: false
        },
        'status.name': {
          targetField: 'status',
          targetType: 'enum',
          transformation: 'mapJiraStatus',
          required: true
        },
        'priority.name': {
          targetField: 'priority',
          targetType: 'enum',
          transformation: 'mapJiraPriority',
          required: false
        },
        'assignee.displayName': {
          targetField: 'assignee',
          targetType: 'user',
          required: false
        },
        'created': {
          targetField: 'createdAt',
          targetType: 'datetime',
          required: true
        },
        'updated': {
          targetField: 'updatedAt',
          targetType: 'datetime',
          required: true
        }
      };

      return {
        totalItems: response.data.total,
        itemTypes,
        sampleData: issues.slice(0, 3),
        suggestedMapping
      };
    } catch (error: any) {
      throw new Error(`Failed to analyze Jira data: ${error.message}`);
    }
  }

  // Linear data analysis
  private async analyzeLinearData(config: any): Promise<{
    totalItems: number;
    itemTypes: Record<string, number>;
    sampleData: any[];
    suggestedMapping: FieldMapping;
  }> {
    try {
      const query = `
        query {
          issues(first: 10) {
            nodes {
              id
              title
              description
              state { name }
              priority
              assignee { name }
              createdAt
              updatedAt
            }
          }
        }
      `;

      const response = await axios.post('https://api.linear.app/graphql', {
        query
      }, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        }
      });

      const issues = response.data.data.issues.nodes;

      const suggestedMapping: FieldMapping = {
        'title': {
          targetField: 'title',
          targetType: 'string',
          required: true
        },
        'description': {
          targetField: 'description',
          targetType: 'string',
          required: false
        },
        'state.name': {
          targetField: 'status',
          targetType: 'enum',
          transformation: 'mapLinearStatus',
          required: true
        },
        'priority': {
          targetField: 'priority',
          targetType: 'enum',
          transformation: 'mapLinearPriority',
          required: false
        },
        'assignee.name': {
          targetField: 'assignee',
          targetType: 'user',
          required: false
        }
      };

      return {
        totalItems: issues.length, // Linear API would need pagination for actual count
        itemTypes: { 'Issue': issues.length },
        sampleData: issues.slice(0, 3),
        suggestedMapping
      };
    } catch (error: any) {
      throw new Error(`Failed to analyze Linear data: ${error.message}`);
    }
  }

  // ClickUp data analysis
  private async analyzeClickUpData(config: any): Promise<{
    totalItems: number;
    itemTypes: Record<string, number>;
    sampleData: any[];
    suggestedMapping: FieldMapping;
  }> {
    try {
      const response = await axios.get(`https://api.clickup.com/api/v2/team/${config.teamId}/task`, {
        headers: {
          'Authorization': config.apiToken
        },
        params: {
          page: 0,
          limit: 10
        }
      });

      const tasks = response.data.tasks;

      const suggestedMapping: FieldMapping = {
        'name': {
          targetField: 'title',
          targetType: 'string',
          required: true
        },
        'description': {
          targetField: 'description',
          targetType: 'string',
          required: false
        },
        'status.status': {
          targetField: 'status',
          targetType: 'enum',
          transformation: 'mapClickUpStatus',
          required: true
        },
        'priority.priority': {
          targetField: 'priority',
          targetType: 'enum',
          transformation: 'mapClickUpPriority',
          required: false
        },
        'assignees[0].username': {
          targetField: 'assignee',
          targetType: 'user',
          required: false
        }
      };

      return {
        totalItems: tasks.length,
        itemTypes: { 'Task': tasks.length },
        sampleData: tasks.slice(0, 3),
        suggestedMapping
      };
    } catch (error: any) {
      throw new Error(`Failed to analyze ClickUp data: ${error.message}`);
    }
  }

  // Get source data
  private async getSourceData(
    provider: IntegrationProvider,
    config: any
  ): Promise<any[]> {
    switch (provider) {
      case 'JIRA':
        return await this.getJiraData(config);
      case 'LINEAR':
        return await this.getLinearData(config);
      case 'CLICKUP':
        return await this.getClickUpData(config);
      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  }

  private async getJiraData(config: any): Promise<any[]> {
    const allIssues: any[] = [];
    let startAt = 0;
    const maxResults = 50;

    while (true) {
      const response = await axios.get(`${config.baseUrl}/rest/api/3/search`, {
        auth: {
          username: config.email,
          password: config.apiToken
        },
        params: {
          jql: `project = ${config.projectKey}`,
          startAt,
          maxResults,
          fields: 'summary,description,status,priority,assignee,created,updated,issuetype,comments'
        }
      });

      allIssues.push(...response.data.issues);

      if (response.data.issues.length < maxResults) {
        break;
      }

      startAt += maxResults;
    }

    return allIssues;
  }

  private async getLinearData(config: any): Promise<any[]> {
    // Linear GraphQL query to get all issues
    const query = `
      query {
        issues {
          nodes {
            id
            title
            description
            state { name }
            priority
            assignee { name, email }
            createdAt
            updatedAt
            comments { nodes { body, user { name } createdAt } }
          }
        }
      }
    `;

    const response = await axios.post('https://api.linear.app/graphql', {
      query
    }, {
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    return response.data.data.issues.nodes;
  }

  private async getClickUpData(config: any): Promise<any[]> {
    const allTasks: any[] = [];
    let page = 0;

    while (true) {
      const response = await axios.get(`https://api.clickup.com/api/v2/team/${config.teamId}/task`, {
        headers: {
          'Authorization': config.apiToken
        },
        params: {
          page,
          limit: 100,
          include_closed: true
        }
      });

      allTasks.push(...response.data.tasks);

      if (response.data.tasks.length < 100) {
        break;
      }

      page++;
    }

    return allTasks;
  }

  // Migrate individual item
  private async migrateItem(
    item: any,
    fieldMapping: FieldMapping,
    organizationId: string,
    projectId?: string
  ): Promise<{ type: string; id: string }> {
    // Transform item data based on field mapping
    const transformedData: any = {};

    for (const [sourceField, mapping] of Object.entries(fieldMapping)) {
      const value = this.getNestedValue(item, sourceField);
      
      if (value !== undefined && value !== null) {
        transformedData[mapping.targetField] = this.transformValue(
          value,
          mapping.targetType,
          mapping.transformation
        );
      } else if (mapping.required && mapping.defaultValue !== undefined) {
        transformedData[mapping.targetField] = mapping.defaultValue;
      }
    }

    // Create task in database
    const task = await this.prisma.task.create({
      data: {
        title: transformedData.title || 'Imported Task',
        description: transformedData.description || '',
        status: transformedData.status || 'TODO',
        priority: transformedData.priority || 'MEDIUM',
        // Note: Would need proper project/list association
        orgId: organizationId,
        createdAt: transformedData.createdAt ? new Date(transformedData.createdAt) : new Date(),
        updatedAt: transformedData.updatedAt ? new Date(transformedData.updatedAt) : new Date(),
      }
    });

    return { type: 'task', id: task.id };
  }

  // Helper methods
  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => {
      if (key.includes('[') && key.includes(']')) {
        const arrayKey = key.substring(0, key.indexOf('['));
        const index = parseInt(key.substring(key.indexOf('[') + 1, key.indexOf(']')));
        return current?.[arrayKey]?.[index];
      }
      return current?.[key];
    }, obj);
  }

  private transformValue(value: any, targetType: string, transformation?: string): any {
    if (transformation) {
      switch (transformation) {
        case 'mapJiraStatus':
          return this.mapJiraStatus(value);
        case 'mapJiraPriority':
          return this.mapJiraPriority(value);
        case 'mapLinearStatus':
          return this.mapLinearStatus(value);
        case 'mapLinearPriority':
          return this.mapLinearPriority(value);
        case 'mapClickUpStatus':
          return this.mapClickUpStatus(value);
        case 'mapClickUpPriority':
          return this.mapClickUpPriority(value);
      }
    }

    switch (targetType) {
      case 'string':
        return String(value);
      case 'number':
        return Number(value);
      case 'boolean':
        return Boolean(value);
      case 'datetime':
        return new Date(value).toISOString();
      default:
        return value;
    }
  }

  private mapJiraStatus(status: string): string {
    const statusMap: Record<string, string> = {
      'To Do': 'TODO',
      'In Progress': 'IN_PROGRESS',
      'Done': 'DONE',
      'Blocked': 'BLOCKED'
    };
    return statusMap[status] || 'TODO';
  }

  private mapJiraPriority(priority: string): string {
    const priorityMap: Record<string, string> = {
      'Highest': 'URGENT',
      'High': 'HIGH',
      'Medium': 'MEDIUM',
      'Low': 'LOW',
      'Lowest': 'LOW'
    };
    return priorityMap[priority] || 'MEDIUM';
  }

  private mapLinearStatus(status: string): string {
    const statusMap: Record<string, string> = {
      'Backlog': 'TODO',
      'Todo': 'TODO',
      'In Progress': 'IN_PROGRESS',
      'Done': 'DONE',
      'Canceled': 'BLOCKED'
    };
    return statusMap[status] || 'TODO';
  }

  private mapLinearPriority(priority: number): string {
    if (priority >= 1) return 'URGENT';
    if (priority >= 2) return 'HIGH';
    if (priority >= 3) return 'MEDIUM';
    return 'LOW';
  }

  private mapClickUpStatus(status: string): string {
    const statusMap: Record<string, string> = {
      'to do': 'TODO',
      'in progress': 'IN_PROGRESS',
      'complete': 'DONE',
      'closed': 'DONE'
    };
    return statusMap[status.toLowerCase()] || 'TODO';
  }

  private mapClickUpPriority(priority: string): string {
    const priorityMap: Record<string, string> = {
      'urgent': 'URGENT',
      'high': 'HIGH',
      'normal': 'MEDIUM',
      'low': 'LOW'
    };
    return priorityMap[priority.toLowerCase()] || 'MEDIUM';
  }

  private async updateJobStatus(jobId: string, status: MigrationStatus, errorMessage?: string): Promise<void> {
    await this.prisma.migrationJob.update({
      where: { id: jobId },
      data: {
        status,
        ...(errorMessage && { errorMessage })
      }
    });
  }

  private transformMigrationJob(job: any): MigrationJob {
    return {
      id: job.id,
      name: job.name,
      sourceProvider: job.sourceProvider as IntegrationProvider,
      sourceConfiguration: JSON.parse(job.sourceConfiguration),
      fieldMapping: JSON.parse(job.fieldMapping),
      organizationId: job.organizationId,
      projectId: job.projectId,
      status: job.status as MigrationStatus,
      progress: job.progress,
      totalItems: job.totalItems,
      processedItems: job.processedItems,
      errorCount: job.errorCount,
      errors: JSON.parse(job.errors || '[]'),
      result: job.result ? JSON.parse(job.result) : undefined,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      completedAt: job.completedAt,
    };
  }
}