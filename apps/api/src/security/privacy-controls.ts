import { db } from '../lib/db';
import { logger } from '../middleware/logging';

export interface ConsentRecord {
  id: string;
  userId: string;
  organizationId: string;
  consentType: 'ai_processing' | 'data_analytics' | 'marketing' | 'third_party_sharing';
  granted: boolean;
  version: string;
  grantedAt?: Date;
  revokedAt?: Date;
  expiresAt?: Date;
  metadata: {
    ipAddress?: string;
    userAgent?: string;
    consentMethod: 'explicit' | 'implicit' | 'opt_out';
    legalBasis: 'consent' | 'legitimate_interest' | 'contract' | 'legal_obligation';
  };
}

export interface DataProcessingPurpose {
  id: string;
  name: string;
  description: string;
  legalBasis: string;
  dataCategories: string[];
  retentionPeriod: number; // in days
  thirdPartySharing: boolean;
  requiredConsent: boolean;
}

export interface PrivacySettings {
  organizationId: string;
  dataRetentionPolicy: {
    defaultRetentionDays: number;
    documentRetentionDays: number;
    auditLogRetentionDays: number;
    aiUsageLogRetentionDays: number;
  };
  aiProcessingSettings: {
    enablePIIDetection: boolean;
    enableDataAnonymization: boolean;
    requireExplicitConsent: boolean;
    allowDataRetention: boolean;
    maxRetentionDays: number;
  };
  dataExportSettings: {
    allowUserDataExport: boolean;
    includeAIUsageData: boolean;
    includeAuditLogs: boolean;
    exportFormat: 'json' | 'csv' | 'both';
  };
  complianceSettings: {
    gdprCompliant: boolean;
    ccpaCompliant: boolean;
    hipaaCompliant: boolean;
    customRegulations: string[];
  };
}

export class PrivacyControlsService {
  async recordConsent(
    userId: string,
    organizationId: string,
    consentType: ConsentRecord['consentType'],
    granted: boolean,
    metadata: ConsentRecord['metadata'],
    version: string = '1.0'
  ): Promise<string> {
    try {
      // Revoke any existing consent of the same type
      await db.consentRecord.updateMany({
        where: {
          userId,
          organizationId,
          consentType,
          revokedAt: null
        },
        data: {
          revokedAt: new Date()
        }
      });

      // Create new consent record
      const consent = await db.consentRecord.create({
        data: {
          userId,
          organizationId,
          consentType,
          granted,
          version,
          grantedAt: granted ? new Date() : null,
          revokedAt: granted ? null : new Date(),
          metadata: JSON.stringify(metadata)
        }
      });

      // Log the consent action
      await db.auditLog.create({
        data: {
          action: `consent_${granted ? 'granted' : 'revoked'}`,
          entityType: 'consent',
          entityId: consent.id,
          userId,
          organizationId,
          metadata: JSON.stringify({
            consentType,
            version,
            ...metadata
          }),
          ipAddress: metadata.ipAddress,
          userAgent: metadata.userAgent
        }
      });

      logger.info('Consent recorded', {
        userId,
        organizationId,
        consentType,
        granted,
        consentId: consent.id
      });

      return consent.id;
    } catch (error) {
      logger.error('Failed to record consent', {
        error: error.message,
        userId,
        organizationId,
        consentType,
        granted
      });
      throw new Error('Failed to record consent');
    }
  }

  async checkConsent(
    userId: string,
    organizationId: string,
    consentType: ConsentRecord['consentType']
  ): Promise<{ hasConsent: boolean; consentRecord?: ConsentRecord }> {
    try {
      const consent = await db.consentRecord.findFirst({
        where: {
          userId,
          organizationId,
          consentType,
          revokedAt: null,
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: new Date() } }
          ]
        },
        orderBy: { grantedAt: 'desc' }
      });

      if (!consent) {
        return { hasConsent: false };
      }

      return {
        hasConsent: consent.granted,
        consentRecord: {
          ...consent,
          metadata: JSON.parse(consent.metadata || '{}')
        } as ConsentRecord
      };
    } catch (error) {
      logger.error('Failed to check consent', {
        error: error.message,
        userId,
        organizationId,
        consentType
      });
      return { hasConsent: false };
    }
  }

  async validateAIProcessingConsent(
    userId: string,
    organizationId: string,
    processingPurpose: string
  ): Promise<boolean> {
    try {
      // Check if organization requires explicit consent for AI processing
      const privacySettings = await this.getPrivacySettings(organizationId);
      
      if (!privacySettings.aiProcessingSettings.requireExplicitConsent) {
        return true; // No explicit consent required
      }

      // Check for AI processing consent
      const { hasConsent } = await this.checkConsent(userId, organizationId, 'ai_processing');
      
      if (!hasConsent) {
        logger.warn('AI processing attempted without consent', {
          userId,
          organizationId,
          processingPurpose
        });
      }

      return hasConsent;
    } catch (error) {
      logger.error('Failed to validate AI processing consent', {
        error: error.message,
        userId,
        organizationId,
        processingPurpose
      });
      return false; // Fail closed - deny processing if validation fails
    }
  }

  async getPrivacySettings(organizationId: string): Promise<PrivacySettings> {
    try {
      const settings = await db.organizationSettings.findFirst({
        where: { organizationId },
        select: { privacySettings: true }
      });

      if (!settings?.privacySettings) {
        // Return default privacy settings
        return this.getDefaultPrivacySettings(organizationId);
      }

      return JSON.parse(settings.privacySettings) as PrivacySettings;
    } catch (error) {
      logger.error('Failed to get privacy settings', {
        error: error.message,
        organizationId
      });
      return this.getDefaultPrivacySettings(organizationId);
    }
  }

  async updatePrivacySettings(
    organizationId: string,
    settings: Partial<PrivacySettings>,
    updatedBy: string
  ): Promise<void> {
    try {
      const currentSettings = await this.getPrivacySettings(organizationId);
      const newSettings = { ...currentSettings, ...settings };

      await db.organizationSettings.upsert({
        where: { organizationId },
        update: {
          privacySettings: JSON.stringify(newSettings),
          updatedAt: new Date()
        },
        create: {
          organizationId,
          privacySettings: JSON.stringify(newSettings)
        }
      });

      // Log the settings change
      await db.auditLog.create({
        data: {
          action: 'privacy_settings_updated',
          entityType: 'organization_settings',
          entityId: organizationId,
          userId: updatedBy,
          organizationId,
          metadata: JSON.stringify({
            changes: settings,
            timestamp: new Date().toISOString()
          })
        }
      });

      logger.info('Privacy settings updated', {
        organizationId,
        updatedBy,
        changes: Object.keys(settings)
      });
    } catch (error) {
      logger.error('Failed to update privacy settings', {
        error: error.message,
        organizationId,
        updatedBy
      });
      throw new Error('Failed to update privacy settings');
    }
  }

  async exportUserData(
    userId: string,
    organizationId: string,
    requestedBy: string
  ): Promise<{
    userData: any;
    documents: any[];
    aiUsage: any[];
    auditLogs: any[];
  }> {
    try {
      // Validate that the requester has permission
      if (requestedBy !== userId) {
        const requester = await db.user.findFirst({
          where: {
            id: requestedBy,
            organizationId,
            role: { in: ['owner', 'admin'] }
          }
        });

        if (!requester) {
          throw new Error('Insufficient permissions to export user data');
        }
      }

      const privacySettings = await this.getPrivacySettings(organizationId);

      // Export user data
      const userData = await db.user.findFirst({
        where: { id: userId, organizationId },
        select: {
          id: true,
          email: true,
          name: true,
          avatar: true,
          role: true,
          createdAt: true,
          updatedAt: true,
          lastLoginAt: true,
          preferences: true
        }
      });

      // Export documents
      const documents = await db.document.findMany({
        where: { authorId: userId, organizationId },
        select: {
          id: true,
          title: true,
          type: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          content: privacySettings.dataExportSettings.includeAIUsageData
        }
      });

      // Export AI usage if allowed
      let aiUsage: any[] = [];
      if (privacySettings.dataExportSettings.includeAIUsageData) {
        aiUsage = await db.aiUsageLog.findMany({
          where: { userId, organizationId },
          select: {
            eventType: true,
            provider: true,
            model: true,
            totalTokens: true,
            cost: true,
            duration: true,
            success: true,
            createdAt: true
          }
        });
      }

      // Export audit logs if allowed
      let auditLogs: any[] = [];
      if (privacySettings.dataExportSettings.includeAuditLogs) {
        auditLogs = await db.auditLog.findMany({
          where: { userId, organizationId },
          select: {
            action: true,
            entityType: true,
            createdAt: true,
            ipAddress: true
          }
        });
      }

      // Log the data export
      await db.auditLog.create({
        data: {
          action: 'user_data_exported',
          entityType: 'user',
          entityId: userId,
          userId: requestedBy,
          organizationId,
          metadata: JSON.stringify({
            exportedUserId: userId,
            includeAIUsage: privacySettings.dataExportSettings.includeAIUsageData,
            includeAuditLogs: privacySettings.dataExportSettings.includeAuditLogs,
            timestamp: new Date().toISOString()
          })
        }
      });

      return {
        userData,
        documents,
        aiUsage,
        auditLogs
      };
    } catch (error) {
      logger.error('Failed to export user data', {
        error: error.message,
        userId,
        organizationId,
        requestedBy
      });
      throw new Error('Failed to export user data');
    }
  }

  async deleteUserData(
    userId: string,
    organizationId: string,
    requestedBy: string,
    retainAuditLogs: boolean = true
  ): Promise<void> {
    try {
      // Validate permissions
      if (requestedBy !== userId) {
        const requester = await db.user.findFirst({
          where: {
            id: requestedBy,
            organizationId,
            role: { in: ['owner', 'admin'] }
          }
        });

        if (!requester) {
          throw new Error('Insufficient permissions to delete user data');
        }
      }

      // Log the deletion request before starting
      await db.auditLog.create({
        data: {
          action: 'user_data_deletion_started',
          entityType: 'user',
          entityId: userId,
          userId: requestedBy,
          organizationId,
          metadata: JSON.stringify({
            deletedUserId: userId,
            retainAuditLogs,
            timestamp: new Date().toISOString()
          })
        }
      });

      // Delete or anonymize user data
      await db.$transaction(async (tx) => {
        // Anonymize documents instead of deleting (for compliance)
        await tx.document.updateMany({
          where: { authorId: userId, organizationId },
          data: {
            authorId: 'deleted-user',
            content: JSON.stringify({ anonymized: true, deletedAt: new Date() })
          }
        });

        // Delete AI usage logs
        await tx.aiUsageLog.deleteMany({
          where: { userId, organizationId }
        });

        // Delete consent records
        await tx.consentRecord.deleteMany({
          where: { userId, organizationId }
        });

        // Anonymize audit logs if not retaining
        if (!retainAuditLogs) {
          await tx.auditLog.updateMany({
            where: { userId, organizationId },
            data: {
              userId: null,
              metadata: JSON.stringify({ anonymized: true, deletedAt: new Date() })
            }
          });
        }

        // Delete the user record
        await tx.user.delete({
          where: { id: userId }
        });
      });

      logger.info('User data deleted successfully', {
        userId,
        organizationId,
        requestedBy,
        retainAuditLogs
      });
    } catch (error) {
      logger.error('Failed to delete user data', {
        error: error.message,
        userId,
        organizationId,
        requestedBy
      });
      throw new Error('Failed to delete user data');
    }
  }

  private getDefaultPrivacySettings(organizationId: string): PrivacySettings {
    return {
      organizationId,
      dataRetentionPolicy: {
        defaultRetentionDays: 2555, // 7 years
        documentRetentionDays: 2555,
        auditLogRetentionDays: 2555,
        aiUsageLogRetentionDays: 365
      },
      aiProcessingSettings: {
        enablePIIDetection: true,
        enableDataAnonymization: true,
        requireExplicitConsent: false,
        allowDataRetention: false,
        maxRetentionDays: 30
      },
      dataExportSettings: {
        allowUserDataExport: true,
        includeAIUsageData: true,
        includeAuditLogs: false,
        exportFormat: 'json'
      },
      complianceSettings: {
        gdprCompliant: false,
        ccpaCompliant: false,
        hipaaCompliant: false,
        customRegulations: []
      }
    };
  }
}

export const privacyControlsService = new PrivacyControlsService();