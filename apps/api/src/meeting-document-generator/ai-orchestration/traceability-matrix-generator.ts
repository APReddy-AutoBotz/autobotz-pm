// Traceability Matrix Generator for Meeting Document Generator
// Creates comprehensive traceability links between requirements and their sources

import type { 
  TraceabilityEntry,
  ExtractedRequirement,
  SourceContent,
  TraceabilityOptions,
  MeetingDocumentAIProvider,
  IdentifiedStakeholder
} from './types.js';
import type { 
  Citation,
  LinkType,
  SourceType
} from '@autobotz-pm/types/meeting-document-generator';
import { AIProviderFactory } from './provider-factory.js';
import { logger } from '../../lib/logger.js';

export interface TraceabilityConfig {
  organizationId: string;
  includeTimestamps: boolean;
  confidenceThreshold: number;
  linkTypes: LinkType[];
  enableAutomaticLinking: boolean;
  enableSemanticAnalysis: boolean;
}

export interface TraceabilityReport {
  matrix: TraceabilityEntry[];
  coverage: TraceabilityCoverage;
  qualityMetrics: TraceabilityQualityMetrics;
  recommendations: TraceabilityRecommendation[];
  generatedAt: Date;
  confidence: number;
}

export interface TraceabilityCoverage {
  totalRequirements: number;
  tracedRequirements: number;
  coveragePercentage: number;
  untracedRequirements: string[];
  orphanedSources: string[];
}

export interface TraceabilityQualityMetrics {
  averageConfidence: number;
  strongLinks: number; // confidence >= 0.8
  weakLinks: number;   // confidence < 0.5
  duplicateLinks: number;
  conflictingLinks: number;
}

export interface TraceabilityRecommendation {
  type: 'MISSING_LINK' | 'WEAK_LINK' | 'CONFLICTING_LINK' | 'DUPLICATE_LINK';
  description: string;
  affectedRequirements: string[];
  suggestedActions: string[];
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
}

export class TraceabilityMatrixGenerator {
  private config: TraceabilityConfig;
  private provider?: MeetingDocumentAIProvider;

  constructor(config: TraceabilityConfig) {
    this.config = config;
  }

  /**
   * Generate comprehensive traceability matrix
   */
  async generateMatrix(
    requirements: ExtractedRequirement[],
    sources: SourceContent[],
    stakeholders: IdentifiedStakeholder[] = [],
    options: TraceabilityOptions = {}
  ): Promise<TraceabilityReport> {
    const startTime = Date.now();
    
    try {
      logger.info('Starting traceability matrix generation', {
        requirementCount: requirements.length,
        sourceCount: sources.length,
        organizationId: this.config.organizationId
      });

      // Initialize AI provider if needed
      if (this.config.enableSemanticAnalysis) {
        await this.initializeProvider();
      }

      // Generate basic traceability links
      let matrix = await this.generateBasicLinks(requirements, sources, options);

      // Enhance with AI-powered semantic analysis
      if (this.config.enableSemanticAnalysis && this.provider) {
        matrix = await this.enhanceWithSemanticAnalysis(matrix, requirements, sources, options);
      }

      // Add automatic linking based on text similarity
      if (this.config.enableAutomaticLinking) {
        const automaticLinks = await this.generateAutomaticLinks(requirements, sources);
        matrix = this.mergeTraceabilityEntries(matrix, automaticLinks);
      }

      // Apply confidence filtering
      matrix = this.applyConfidenceFiltering(matrix);

      // Generate coverage analysis
      const coverage = this.analyzeCoverage(requirements, sources, matrix);

      // Calculate quality metrics
      const qualityMetrics = this.calculateQualityMetrics(matrix);

      // Generate recommendations
      const recommendations = this.generateRecommendations(requirements, sources, matrix, coverage);

      const processingTime = Date.now() - startTime;

      const report: TraceabilityReport = {
        matrix,
        coverage,
        qualityMetrics,
        recommendations,
        generatedAt: new Date(),
        confidence: qualityMetrics.averageConfidence
      };

      logger.info('Traceability matrix generation completed', {
        processingTime,
        linkCount: matrix.length,
        coverage: coverage.coveragePercentage,
        confidence: report.confidence
      });

      return report;

    } catch (error) {
      logger.error('Traceability matrix generation failed:', error);
      throw error;
    }
  }

  /**
   * Generate basic traceability links from existing citations
   */
  private async generateBasicLinks(
    requirements: ExtractedRequirement[],
    sources: SourceContent[],
    options: TraceabilityOptions
  ): Promise<TraceabilityEntry[]> {
    const links: TraceabilityEntry[] = [];

    for (const requirement of requirements) {
      // Look for existing citations or references in the requirement
      const potentialSources = this.findPotentialSources(requirement, sources);

      for (const source of potentialSources) {
        const confidence = this.calculateBasicConfidence(requirement, source);
        
        if (confidence >= (this.config.confidenceThreshold || 0.5)) {
          links.push({
            requirementId: requirement.id,
            sourceType: source.type,
            sourceId: source.id,
            linkType: 'DERIVES_FROM',
            confidence,
            createdAt: new Date()
          });
        }
      }
    }

    return links;
  }

  /**
   * Enhance traceability with AI-powered semantic analysis
   */
  private async enhanceWithSemanticAnalysis(
    existingLinks: TraceabilityEntry[],
    requirements: ExtractedRequirement[],
    sources: SourceContent[],
    options: TraceabilityOptions
  ): Promise<TraceabilityEntry[]> {
    if (!this.provider) {
      return existingLinks;
    }

    try {
      const aiGeneratedLinks = await this.provider.generateTraceability(
        requirements,
        sources,
        {
          ...options,
          confidenceThreshold: this.config.confidenceThreshold,
          includeTimestamps: this.config.includeTimestamps,
          linkTypes: this.config.linkTypes
        }
      );

      return this.mergeTraceabilityEntries(existingLinks, aiGeneratedLinks);
    } catch (error) {
      logger.warn('AI-powered traceability enhancement failed, using basic links:', error);
      return existingLinks;
    }
  }

  /**
   * Generate automatic links based on text similarity
   */
  private async generateAutomaticLinks(
    requirements: ExtractedRequirement[],
    sources: SourceContent[]
  ): Promise<TraceabilityEntry[]> {
    const links: TraceabilityEntry[] = [];

    for (const requirement of requirements) {
      for (const source of sources) {
        const similarity = this.calculateTextSimilarity(
          requirement.description,
          source.content
        );

        if (similarity >= 0.7) { // High similarity threshold
          links.push({
            requirementId: requirement.id,
            sourceType: source.type,
            sourceId: source.id,
            linkType: 'SUPPORTS',
            confidence: similarity,
            createdAt: new Date()
          });
        }
      }
    }

    return links;
  }

  /**
   * Find potential sources for a requirement
   */
  private findPotentialSources(
    requirement: ExtractedRequirement,
    sources: SourceContent[]
  ): SourceContent[] {
    const potential: SourceContent[] = [];

    for (const source of sources) {
      // Check if requirement mentions source or vice versa
      const requirementText = `${requirement.title} ${requirement.description}`.toLowerCase();
      const sourceText = source.content.toLowerCase();

      // Look for keyword matches
      const keywords = this.extractKeywords(requirementText);
      const matchCount = keywords.filter(keyword => 
        sourceText.includes(keyword)
      ).length;

      if (matchCount > 0) {
        potential.push(source);
      }
    }

    return potential;
  }

  /**
   * Calculate basic confidence score for requirement-source link
   */
  private calculateBasicConfidence(
    requirement: ExtractedRequirement,
    source: SourceContent
  ): number {
    const requirementText = `${requirement.title} ${requirement.description}`.toLowerCase();
    const sourceText = source.content.toLowerCase();

    // Calculate text similarity
    const similarity = this.calculateTextSimilarity(requirementText, sourceText);

    // Boost confidence based on requirement confidence
    const boostedConfidence = similarity * (0.5 + requirement.confidence * 0.5);

    // Apply source metadata boost
    let metadataBoost = 1.0;
    if (source.metadata?.confidence) {
      metadataBoost = 0.8 + source.metadata.confidence * 0.2;
    }

    return Math.min(boostedConfidence * metadataBoost, 1.0);
  }

  /**
   * Calculate text similarity using simple word overlap
   */
  private calculateTextSimilarity(text1: string, text2: string): number {
    const words1 = new Set(this.extractKeywords(text1));
    const words2 = new Set(this.extractKeywords(text2));

    const intersection = new Set([...words1].filter(word => words2.has(word)));
    const union = new Set([...words1, ...words2]);

    return union.size > 0 ? intersection.size / union.size : 0;
  }

  /**
   * Extract keywords from text
   */
  private extractKeywords(text: string): string[] {
    // Simple keyword extraction - remove common words and short words
    const commonWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'is', 'are', 'was', 'were', 'be', 'been', 'have',
      'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
      'may', 'might', 'can', 'must', 'shall', 'this', 'that', 'these', 'those'
    ]);

    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2 && !commonWords.has(word))
      .filter((word, index, arr) => arr.indexOf(word) === index); // Remove duplicates
  }

  /**
   * Merge traceability entries, handling duplicates
   */
  private mergeTraceabilityEntries(
    existing: TraceabilityEntry[],
    additional: TraceabilityEntry[]
  ): TraceabilityEntry[] {
    const merged = [...existing];
    const existingKeys = new Set(
      existing.map(entry => `${entry.requirementId}-${entry.sourceId}-${entry.linkType}`)
    );

    for (const entry of additional) {
      const key = `${entry.requirementId}-${entry.sourceId}-${entry.linkType}`;
      
      if (!existingKeys.has(key)) {
        merged.push(entry);
        existingKeys.add(key);
      } else {
        // Update existing entry if new one has higher confidence
        const existingIndex = merged.findIndex(e => 
          e.requirementId === entry.requirementId &&
          e.sourceId === entry.sourceId &&
          e.linkType === entry.linkType
        );
        
        if (existingIndex >= 0 && entry.confidence > merged[existingIndex].confidence) {
          merged[existingIndex] = entry;
        }
      }
    }

    return merged;
  }

  /**
   * Apply confidence filtering
   */
  private applyConfidenceFiltering(matrix: TraceabilityEntry[]): TraceabilityEntry[] {
    return matrix.filter(entry => entry.confidence >= this.config.confidenceThreshold);
  }

  /**
   * Analyze traceability coverage
   */
  private analyzeCoverage(
    requirements: ExtractedRequirement[],
    sources: SourceContent[],
    matrix: TraceabilityEntry[]
  ): TraceabilityCoverage {
    const tracedRequirementIds = new Set(matrix.map(entry => entry.requirementId));
    const referencedSourceIds = new Set(matrix.map(entry => entry.sourceId));

    const untracedRequirements = requirements
      .filter(req => !tracedRequirementIds.has(req.id))
      .map(req => req.id);

    const orphanedSources = sources
      .filter(source => !referencedSourceIds.has(source.id))
      .map(source => source.id);

    return {
      totalRequirements: requirements.length,
      tracedRequirements: tracedRequirementIds.size,
      coveragePercentage: requirements.length > 0 
        ? (tracedRequirementIds.size / requirements.length) * 100 
        : 0,
      untracedRequirements,
      orphanedSources
    };
  }

  /**
   * Calculate quality metrics
   */
  private calculateQualityMetrics(matrix: TraceabilityEntry[]): TraceabilityQualityMetrics {
    if (matrix.length === 0) {
      return {
        averageConfidence: 0,
        strongLinks: 0,
        weakLinks: 0,
        duplicateLinks: 0,
        conflictingLinks: 0
      };
    }

    const averageConfidence = matrix.reduce((sum, entry) => sum + entry.confidence, 0) / matrix.length;
    const strongLinks = matrix.filter(entry => entry.confidence >= 0.8).length;
    const weakLinks = matrix.filter(entry => entry.confidence < 0.5).length;

    // Detect duplicates (same requirement-source pair with different link types)
    const linkPairs = new Map<string, TraceabilityEntry[]>();
    for (const entry of matrix) {
      const key = `${entry.requirementId}-${entry.sourceId}`;
      if (!linkPairs.has(key)) {
        linkPairs.set(key, []);
      }
      linkPairs.get(key)!.push(entry);
    }

    const duplicateLinks = Array.from(linkPairs.values())
      .filter(entries => entries.length > 1)
      .reduce((sum, entries) => sum + entries.length - 1, 0);

    // Detect conflicting links (same pair with conflicting link types)
    const conflictingLinks = Array.from(linkPairs.values())
      .filter(entries => {
        const linkTypes = entries.map(e => e.linkType);
        return linkTypes.includes('SUPPORTS') && linkTypes.includes('CONFLICTS_WITH');
      }).length;

    return {
      averageConfidence,
      strongLinks,
      weakLinks,
      duplicateLinks,
      conflictingLinks
    };
  }

  /**
   * Generate recommendations for improving traceability
   */
  private generateRecommendations(
    requirements: ExtractedRequirement[],
    sources: SourceContent[],
    matrix: TraceabilityEntry[],
    coverage: TraceabilityCoverage
  ): TraceabilityRecommendation[] {
    const recommendations: TraceabilityRecommendation[] = [];

    // Missing links
    if (coverage.untracedRequirements.length > 0) {
      recommendations.push({
        type: 'MISSING_LINK',
        description: `${coverage.untracedRequirements.length} requirements lack traceability links`,
        affectedRequirements: coverage.untracedRequirements,
        suggestedActions: [
          'Review requirements for implicit source references',
          'Conduct stakeholder interviews to identify sources',
          'Check for missing documentation or meeting notes'
        ],
        priority: coverage.coveragePercentage < 50 ? 'HIGH' : 'MEDIUM'
      });
    }

    // Weak links
    const weakLinks = matrix.filter(entry => entry.confidence < 0.5);
    if (weakLinks.length > 0) {
      recommendations.push({
        type: 'WEAK_LINK',
        description: `${weakLinks.length} traceability links have low confidence`,
        affectedRequirements: [...new Set(weakLinks.map(link => link.requirementId))],
        suggestedActions: [
          'Review and validate weak traceability links',
          'Gather additional evidence for requirement sources',
          'Consider removing or strengthening weak links'
        ],
        priority: 'MEDIUM'
      });
    }

    // Conflicting links
    const qualityMetrics = this.calculateQualityMetrics(matrix);
    if (qualityMetrics.conflictingLinks > 0) {
      recommendations.push({
        type: 'CONFLICTING_LINK',
        description: `${qualityMetrics.conflictingLinks} requirements have conflicting traceability links`,
        affectedRequirements: [], // Would need more analysis to identify specific requirements
        suggestedActions: [
          'Resolve conflicting traceability relationships',
          'Clarify requirement interpretations',
          'Update or remove incorrect links'
        ],
        priority: 'HIGH'
      });
    }

    return recommendations;
  }

  /**
   * Initialize AI provider
   */
  private async initializeProvider(): Promise<void> {
    try {
      const providerConfig = AIProviderFactory.getConfigFromEnv(this.config.organizationId);
      this.provider = await AIProviderFactory.createProvider(providerConfig, this.config.organizationId);
    } catch (error) {
      logger.warn('Failed to initialize AI provider for traceability analysis:', error);
    }
  }

  /**
   * Export traceability matrix to various formats
   */
  async exportMatrix(
    report: TraceabilityReport,
    format: 'JSON' | 'CSV' | 'EXCEL'
  ): Promise<string | Buffer> {
    switch (format) {
      case 'JSON':
        return JSON.stringify(report, null, 2);
      
      case 'CSV':
        return this.exportToCSV(report.matrix);
      
      case 'EXCEL':
        // Would need additional library for Excel export
        throw new Error('Excel export not implemented yet');
      
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }

  /**
   * Export to CSV format
   */
  private exportToCSV(matrix: TraceabilityEntry[]): string {
    const headers = ['Requirement ID', 'Source Type', 'Source ID', 'Link Type', 'Confidence', 'Created At'];
    const rows = matrix.map(entry => [
      entry.requirementId,
      entry.sourceType,
      entry.sourceId,
      entry.linkType,
      entry.confidence.toFixed(3),
      entry.createdAt.toISOString()
    ]);

    return [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');
  }
}