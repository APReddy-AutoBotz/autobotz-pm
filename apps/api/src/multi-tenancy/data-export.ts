import { db } from '@autobotz-pm/db';
import { DataExportRequest } from './types';
import { logger } from '../lib/logger';

export class DataExportService {
  /**
   * Export complete organization data with all related entities
   */
  static async exportCompleteOrganizationData(request: DataExportRequest): Promise<any> {
    const { orgId, format, includeDeleted, dateRange, entities } = request;

    try {
      // Set tenant context to ensure we only export org data
      await db.setTenantContext(orgId);

      const exportData: any = {
        metadata: {
          exportedAt: new Date().toISOString(),
          orgId,
          format,
          includeDeleted: includeDeleted || false,
          dateRange,
          version: '1.0'
        },
        organization: null,
        data: {}
      };

      // Export organization info
      const organization = await db.organization.findUnique({
        where: { 
          id: orgId,
          ...(includeDeleted ? {} : { isDeleted: false })
        }
      });

      if (!organization) {
        throw new Error('Organization not found or access denied');
      }

      exportData.organization = {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        region: organization.region,
        dataRegion: organization.dataRegion,
        settings: organization.settings,
        createdAt: organization.createdAt,
        updatedAt: organization.updatedAt
      };

      // Define entities to export
      const entitiesToExport = entities || [
        'users',
        'projects', 
        'boards',
        'lists',
        'tasks',
        'comments',
        'attachments',
        'documents',
        'documentTemplates',
        'documentVersions',
        'customFields',
        'customValues',
        'savedViews',
        'auditLogs',
        'apiTokens',
        'webhooks',
        'integrations',
        'processMetrics',
        'meetingTranscripts'
      ];

      // Export each entity type
      for (const entityType of entitiesToExport) {
        try {
          exportData.data[entityType] = await this.exportEntityData(
            entityType, 
            orgId, 
            { includeDeleted, dateRange }
          );
          
          logger.info(`Exported ${exportData.data[entityType].length} ${entityType} records`, {
            orgId,
            entityType
          });
        } catch (error) {
          logger.error(`Failed to export ${entityType}`, { error, orgId });
          exportData.data[entityType] = [];
        }
      }

      // Log the export operation
      await db.auditLog.create({
        data: {
          action: 'DATA_EXPORT_COMPLETE',
          entityType: 'Organization',
          entityId: orgId,
          changes: JSON.stringify({
            entitiesExported: Object.keys(exportData.data),
            recordCounts: Object.fromEntries(
              Object.entries(exportData.data).map(([key, value]) => [key, (value as any[]).length])
            ),
            format,
            includeDeleted
          }),
          userId: 'system',
          orgId
        }
      });

      return exportData;
    } finally {
      await db.clearTenantContext();
    }
  }

  /**
   * Export specific entity data with filtering
   */
  private static async exportEntityData(
    entityType: string, 
    orgId: string, 
    options: { includeDeleted?: boolean; dateRange?: { start: Date; end: Date } }
  ): Promise<any[]> {
    const { includeDeleted, dateRange } = options;

    // Build base where clause
    const baseWhere: any = {};
    
    // Add date range filter if specified
    if (dateRange) {
      baseWhere.createdAt = {
        gte: dateRange.start,
        lte: dateRange.end
      };
    }

    switch (entityType) {
      case 'users':
        return db.user.findMany({
          where: {
            orgId,
            ...baseWhere,
            ...(includeDeleted ? {} : { isDeleted: { not: true } })
          },
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            orgId: true,
            createdAt: true,
            updatedAt: true
            // Exclude sensitive fields like passwordHash
          }
        });

      case 'projects':
        return db.project.findMany({
          where: {
            orgId,
            ...baseWhere
          },
          include: {
            boards: {
              include: {
                lists: {
                  include: {
                    tasks: {
                      include: {
                        comments: true,
                        attachments: true,
                        customValues: {
                          include: {
                            field: true
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        });

      case 'documents':
        return db.document.findMany({
          where: {
            orgId,
            ...baseWhere
          },
          include: {
            versions: true,
            permissions: true,
            accessLogs: dateRange ? {
              where: {
                timestamp: {
                  gte: dateRange.start,
                  lte: dateRange.end
                }
              }
            } : true,
            approvals: true
          }
        });

      case 'documentTemplates':
        return db.documentTemplate.findMany({
          where: {
            orgId,
            ...baseWhere
          }
        });

      case 'customFields':
        return db.customField.findMany({
          where: {
            orgId,
            ...baseWhere
          },
          include: {
            values: true
          }
        });

      case 'auditLogs':
        return db.auditLog.findMany({
          where: {
            orgId,
            ...baseWhere
          },
          orderBy: {
            createdAt: 'desc'
          }
        });

      case 'apiTokens':
        return db.apiToken.findMany({
          where: {
            orgId,
            ...baseWhere
          },
          select: {
            id: true,
            name: true,
            permissions: true,
            orgId: true,
            createdAt: true,
            expiresAt: true,
            lastUsed: true
            // Exclude actual token value
          }
        });

      case 'savedViews':
        return db.savedView.findMany({
          where: {
            orgId,
            ...baseWhere
          }
        });

      case 'webhooks':
        return db.webhook.findMany({
          where: {
            orgId,
            ...baseWhere
          },
          include: {
            deliveries: dateRange ? {
              where: {
                deliveredAt: {
                  gte: dateRange.start,
                  lte: dateRange.end
                }
              }
            } : true
          }
        });

      case 'integrations':
        return db.integration.findMany({
          where: {
            orgId,
            ...baseWhere
          }
        });

      case 'meetingTranscripts':
        return db.meetingTranscript.findMany({
          where: {
            orgId,
            ...baseWhere
          }
        });

      case 'processMetrics':
        // Get metrics for all boards in the organization
        return db.processMetrics.findMany({
          where: {
            board: {
              project: {
                orgId
              }
            },
            ...baseWhere
          },
          include: {
            board: {
              select: {
                id: true,
                name: true,
                projectId: true
              }
            }
          }
        });

      default:
        logger.warn(`Unknown entity type for export: ${entityType}`, { orgId });
        return [];
    }
  }

  /**
   * Format export data based on requested format
   */
  static formatExportData(data: any, format: 'json' | 'csv' | 'xml'): string {
    switch (format) {
      case 'json':
        return JSON.stringify(data, null, 2);
      
      case 'csv':
        return this.convertToCSV(data);
      
      case 'xml':
        return this.convertToXML(data);
      
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }

  /**
   * Convert data to CSV format
   */
  private static convertToCSV(data: any): string {
    // This is a simplified CSV conversion
    // In production, you'd want a more robust CSV library
    const lines: string[] = [];
    
    // Add metadata
    lines.push('# Organization Data Export');
    lines.push(`# Exported at: ${data.metadata.exportedAt}`);
    lines.push(`# Organization: ${data.organization.name} (${data.organization.id})`);
    lines.push('');

    // Convert each entity type to CSV
    for (const [entityType, records] of Object.entries(data.data)) {
      if (Array.isArray(records) && records.length > 0) {
        lines.push(`# ${entityType.toUpperCase()}`);
        
        // Get headers from first record
        const headers = Object.keys(records[0]);
        lines.push(headers.join(','));
        
        // Add data rows
        for (const record of records) {
          const values = headers.map(header => {
            const value = record[header];
            if (value === null || value === undefined) return '';
            if (typeof value === 'object') return JSON.stringify(value);
            return String(value).replace(/,/g, '\\,');
          });
          lines.push(values.join(','));
        }
        
        lines.push('');
      }
    }

    return lines.join('\n');
  }

  /**
   * Convert data to XML format
   */
  private static convertToXML(data: any): string {
    // This is a simplified XML conversion
    // In production, you'd want a more robust XML library
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<organizationExport>\n';
    xml += `  <metadata>\n`;
    xml += `    <exportedAt>${data.metadata.exportedAt}</exportedAt>\n`;
    xml += `    <orgId>${data.metadata.orgId}</orgId>\n`;
    xml += `    <format>${data.metadata.format}</format>\n`;
    xml += `  </metadata>\n`;
    
    xml += `  <organization>\n`;
    xml += `    <id>${data.organization.id}</id>\n`;
    xml += `    <name><![CDATA[${data.organization.name}]]></name>\n`;
    xml += `    <region>${data.organization.region}</region>\n`;
    xml += `  </organization>\n`;

    for (const [entityType, records] of Object.entries(data.data)) {
      if (Array.isArray(records)) {
        xml += `  <${entityType}>\n`;
        for (const record of records) {
          xml += `    <item>\n`;
          for (const [key, value] of Object.entries(record)) {
            if (value !== null && value !== undefined) {
              if (typeof value === 'object') {
                xml += `      <${key}><![CDATA[${JSON.stringify(value)}]]></${key}>\n`;
              } else {
                xml += `      <${key}><![CDATA[${value}]]></${key}>\n`;
              }
            }
          }
          xml += `    </item>\n`;
        }
        xml += `  </${entityType}>\n`;
      }
    }

    xml += '</organizationExport>';
    return xml;
  }
}