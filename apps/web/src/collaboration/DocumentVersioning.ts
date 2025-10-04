/**
 * Document versioning with semantic versioning and diff viewer
 */
import { diff_match_patch } from 'diff-match-patch';

export interface DocumentVersion {
  id: string;
  documentId: string;
  version: string;
  content: Record<string, any>;
  changes: string;
  createdBy: string;
  createdAt: string;
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface VersionDiff {
  additions: DiffChunk[];
  deletions: DiffChunk[];
  modifications: DiffChunk[];
  summary: {
    addedLines: number;
    deletedLines: number;
    modifiedLines: number;
  };
}

export interface DiffChunk {
  lineNumber: number;
  content: string;
  type: 'added' | 'deleted' | 'modified';
  sectionId?: string;
}

export class DocumentVersioning {
  private dmp: diff_match_patch;
  private versions = new Map<string, DocumentVersion[]>();

  constructor() {
    this.dmp = new diff_match_patch();
    this.dmp.Diff_Timeout = 1.0;
    this.dmp.Diff_EditCost = 4;
  }

  /**
   * Create a new version of a document
   */
  createVersion(
    documentId: string,
    content: Record<string, any>,
    userId: string,
    changeType: 'major' | 'minor' | 'patch' = 'patch',
    changes?: string
  ): DocumentVersion {
    const versions = this.getVersions(documentId);
    const lastVersion = versions[versions.length - 1];
    const newVersion = this.incrementVersion(lastVersion?.version || '0.0.0', changeType);

    const version: DocumentVersion = {
      id: this.generateVersionId(),
      documentId,
      version: newVersion,
      content: JSON.parse(JSON.stringify(content)), // Deep clone
      changes: changes || this.generateChangesSummary(lastVersion?.content, content),
      createdBy: userId,
      createdAt: new Date().toISOString()
    };

    if (!this.versions.has(documentId)) {
      this.versions.set(documentId, []);
    }
    this.versions.get(documentId)!.push(version);

    return version;
  }

  /**
   * Get all versions for a document
   */
  getVersions(documentId: string): DocumentVersion[] {
    return this.versions.get(documentId) || [];
  }

  /**
   * Get a specific version
   */
  getVersion(documentId: string, version: string): DocumentVersion | null {
    const versions = this.getVersions(documentId);
    return versions.find(v => v.version === version) || null;
  }

  /**
   * Compare two versions and generate diff
   */
  compareVersions(
    documentId: string,
    fromVersion: string,
    toVersion: string
  ): VersionDiff {
    const from = this.getVersion(documentId, fromVersion);
    const to = this.getVersion(documentId, toVersion);

    if (!from || !to) {
      throw new Error('Version not found');
    }

    return this.generateDiff(from.content, to.content);
  }

  /**
   * Generate diff between two content objects
   */
  private generateDiff(
    oldContent: Record<string, any>,
    newContent: Record<string, any>
  ): VersionDiff {
    const diff: VersionDiff = {
      additions: [],
      deletions: [],
      modifications: [],
      summary: {
        addedLines: 0,
        deletedLines: 0,
        modifiedLines: 0
      }
    };

    // Compare each section
    const allSections = new Set([
      ...Object.keys(oldContent),
      ...Object.keys(newContent)
    ]);

    for (const sectionId of allSections) {
      const oldSection = oldContent[sectionId];
      const newSection = newContent[sectionId];

      if (!oldSection && newSection) {
        // Section added
        const lines = this.contentToLines(newSection);
        lines.forEach((line, index) => {
          diff.additions.push({
            lineNumber: index + 1,
            content: line,
            type: 'added',
            sectionId
          });
        });
        diff.summary.addedLines += lines.length;
      } else if (oldSection && !newSection) {
        // Section deleted
        const lines = this.contentToLines(oldSection);
        lines.forEach((line, index) => {
          diff.deletions.push({
            lineNumber: index + 1,
            content: line,
            type: 'deleted',
            sectionId
          });
        });
        diff.summary.deletedLines += lines.length;
      } else if (oldSection && newSection) {
        // Section modified
        const sectionDiff = this.compareSections(oldSection, newSection, sectionId);
        diff.additions.push(...sectionDiff.additions);
        diff.deletions.push(...sectionDiff.deletions);
        diff.modifications.push(...sectionDiff.modifications);
        diff.summary.addedLines += sectionDiff.additions.length;
        diff.summary.deletedLines += sectionDiff.deletions.length;
        diff.summary.modifiedLines += sectionDiff.modifications.length;
      }
    }

    return diff;
  }

  /**
   * Compare two sections using diff-match-patch
   */
  private compareSections(
    oldSection: any,
    newSection: any,
    sectionId: string
  ): Pick<VersionDiff, 'additions' | 'deletions' | 'modifications'> {
    const oldText = this.sectionToText(oldSection);
    const newText = this.sectionToText(newSection);

    const diffs = this.dmp.diff_main(oldText, newText);
    this.dmp.diff_cleanupSemantic(diffs);

    const result: Pick<VersionDiff, 'additions' | 'deletions' | 'modifications'> = {
      additions: [],
      deletions: [],
      modifications: []
    };

    let lineNumber = 1;
    for (const [operation, text] of diffs) {
      const lines = text.split('\n');
      
      switch (operation) {
        case 1: // Addition
          lines.forEach(line => {
            if (line.trim()) {
              result.additions.push({
                lineNumber,
                content: line,
                type: 'added',
                sectionId
              });
            }
            lineNumber++;
          });
          break;
        case -1: // Deletion
          lines.forEach(line => {
            if (line.trim()) {
              result.deletions.push({
                lineNumber,
                content: line,
                type: 'deleted',
                sectionId
              });
            }
          });
          break;
        case 0: // No change
          lineNumber += lines.length;
          break;
      }
    }

    return result;
  }

  /**
   * Convert content to text for diffing
   */
  private sectionToText(section: any): string {
    if (typeof section === 'string') {
      return section;
    }
    if (typeof section === 'object') {
      return JSON.stringify(section, null, 2);
    }
    return String(section);
  }

  /**
   * Convert content to lines array
   */
  private contentToLines(content: any): string[] {
    const text = this.sectionToText(content);
    return text.split('\n').filter(line => line.trim());
  }

  /**
   * Increment version number based on change type
   */
  private incrementVersion(version: string, changeType: 'major' | 'minor' | 'patch'): string {
    const [major, minor, patch] = version.split('.').map(Number);

    switch (changeType) {
      case 'major':
        return `${major + 1}.0.0`;
      case 'minor':
        return `${major}.${minor + 1}.0`;
      case 'patch':
        return `${major}.${minor}.${patch + 1}`;
      default:
        return `${major}.${minor}.${patch + 1}`;
    }
  }

  /**
   * Generate changes summary
   */
  private generateChangesSummary(
    oldContent?: Record<string, any>,
    newContent?: Record<string, any>
  ): string {
    if (!oldContent) {
      return 'Initial version';
    }

    const diff = this.generateDiff(oldContent, newContent || {});
    const { addedLines, deletedLines, modifiedLines } = diff.summary;

    const changes = [];
    if (addedLines > 0) changes.push(`+${addedLines} lines`);
    if (deletedLines > 0) changes.push(`-${deletedLines} lines`);
    if (modifiedLines > 0) changes.push(`~${modifiedLines} lines`);

    return changes.length > 0 ? changes.join(', ') : 'No changes';
  }

  /**
   * Generate unique version ID
   */
  private generateVersionId(): string {
    return `version_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Rollback to a specific version
   */
  rollbackToVersion(documentId: string, version: string): DocumentVersion | null {
    const targetVersion = this.getVersion(documentId, version);
    if (!targetVersion) {
      return null;
    }

    // Create a new version based on the target version
    return this.createVersion(
      documentId,
      targetVersion.content,
      'system',
      'patch',
      `Rollback to version ${version}`
    );
  }

  /**
   * Tag a version
   */
  tagVersion(documentId: string, version: string, tags: string[]): boolean {
    const versionObj = this.getVersion(documentId, version);
    if (!versionObj) {
      return false;
    }

    versionObj.tags = [...(versionObj.tags || []), ...tags];
    return true;
  }

  /**
   * Get version history with pagination
   */
  getVersionHistory(
    documentId: string,
    page = 1,
    limit = 10
  ): {
    versions: DocumentVersion[];
    total: number;
    hasMore: boolean;
  } {
    const allVersions = this.getVersions(documentId);
    const total = allVersions.length;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    
    return {
      versions: allVersions.slice(startIndex, endIndex).reverse(), // Most recent first
      total,
      hasMore: endIndex < total
    };
  }
}

export const documentVersioning = new DocumentVersioning();