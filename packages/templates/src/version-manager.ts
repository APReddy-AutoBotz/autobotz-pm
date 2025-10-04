/**
 * Template Version Manager
 * Handles template versioning, rollback, and version history
 */

import { TemplateDefinition, TemplateVersion } from './types';

export interface VersionHistory {
  templateId: string;
  versions: TemplateVersion[];
  currentVersion: string;
}

export class TemplateVersionManager {
  private versionHistory: Map<string, VersionHistory> = new Map();

  /**
   * Create a new version of a template
   */
  createVersion(
    template: TemplateDefinition,
    changes: string,
    createdBy: string
  ): TemplateVersion {
    const history = this.getOrCreateHistory(template.id);
    
    // Increment version number
    const newVersion = this.incrementVersion(template.version);
    
    // Deactivate previous versions
    history.versions.forEach(v => v.isActive = false);
    
    // Create new version
    const version: TemplateVersion = {
      version: newVersion,
      templateId: template.id,
      changes,
      createdAt: new Date(),
      createdBy,
      isActive: true
    };
    
    history.versions.push(version);
    history.currentVersion = newVersion;
    
    return version;
  }

  /**
   * Get version history for a template
   */
  getVersionHistory(templateId: string): VersionHistory | undefined {
    return this.versionHistory.get(templateId);
  }

  /**
   * Get a specific version of a template
   */
  getVersion(templateId: string, version: string): TemplateVersion | undefined {
    const history = this.versionHistory.get(templateId);
    if (!history) return undefined;
    
    return history.versions.find(v => v.version === version);
  }

  /**
   * Get the current active version
   */
  getCurrentVersion(templateId: string): TemplateVersion | undefined {
    const history = this.versionHistory.get(templateId);
    if (!history) return undefined;
    
    return history.versions.find(v => v.isActive);
  }

  /**
   * Rollback to a previous version
   */
  rollback(templateId: string, targetVersion: string, rolledBackBy: string): TemplateVersion | null {
    const history = this.versionHistory.get(templateId);
    if (!history) return null;
    
    const targetVersionObj = history.versions.find(v => v.version === targetVersion);
    if (!targetVersionObj) return null;
    
    // Deactivate current version
    history.versions.forEach(v => v.isActive = false);
    
    // Create a new version based on the target version
    const rollbackVersion: TemplateVersion = {
      version: this.incrementVersion(history.currentVersion),
      templateId,
      changes: `Rolled back to version ${targetVersion}`,
      createdAt: new Date(),
      createdBy: rolledBackBy,
      isActive: true
    };
    
    history.versions.push(rollbackVersion);
    history.currentVersion = rollbackVersion.version;
    
    return rollbackVersion;
  }

  /**
   * Compare two versions
   */
  compareVersions(
    templateId: string,
    versionA: string,
    versionB: string
  ): VersionComparison | null {
    const history = this.versionHistory.get(templateId);
    if (!history) return null;
    
    const vA = history.versions.find(v => v.version === versionA);
    const vB = history.versions.find(v => v.version === versionB);
    
    if (!vA || !vB) return null;
    
    return {
      versionA: vA,
      versionB: vB,
      timeDifference: vB.createdAt.getTime() - vA.createdAt.getTime(),
      changesSummary: [vA.changes, vB.changes]
    };
  }

  /**
   * List all versions for a template
   */
  listVersions(templateId: string): TemplateVersion[] {
    const history = this.versionHistory.get(templateId);
    if (!history) return [];
    
    return [...history.versions].sort((a, b) => 
      b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  /**
   * Delete a specific version (soft delete - mark as inactive)
   */
  deleteVersion(templateId: string, version: string): boolean {
    const history = this.versionHistory.get(templateId);
    if (!history) return false;
    
    const versionObj = history.versions.find(v => v.version === version);
    if (!versionObj || versionObj.isActive) return false;
    
    // Remove from history
    history.versions = history.versions.filter(v => v.version !== version);
    
    return true;
  }

  /**
   * Get or create version history for a template
   */
  private getOrCreateHistory(templateId: string): VersionHistory {
    let history = this.versionHistory.get(templateId);
    
    if (!history) {
      history = {
        templateId,
        versions: [],
        currentVersion: '1.0.0'
      };
      this.versionHistory.set(templateId, history);
    }
    
    return history;
  }

  /**
   * Increment semantic version number
   */
  private incrementVersion(currentVersion: string): string {
    const parts = currentVersion.split('.').map(Number);
    
    // Increment patch version
    parts[2]++;
    
    // Handle overflow
    if (parts[2] >= 100) {
      parts[2] = 0;
      parts[1]++;
    }
    
    if (parts[1] >= 100) {
      parts[1] = 0;
      parts[0]++;
    }
    
    return parts.join('.');
  }

  /**
   * Parse version string to comparable number
   */
  private parseVersion(version: string): number {
    const parts = version.split('.').map(Number);
    return parts[0] * 10000 + parts[1] * 100 + parts[2];
  }

  /**
   * Check if version A is newer than version B
   */
  isNewerVersion(versionA: string, versionB: string): boolean {
    return this.parseVersion(versionA) > this.parseVersion(versionB);
  }
}

export interface VersionComparison {
  versionA: TemplateVersion;
  versionB: TemplateVersion;
  timeDifference: number;
  changesSummary: string[];
}
