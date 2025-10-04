import { PrismaClient } from '@prisma/client';

export interface GenerationTimeMetrics {
  average: number;
  median: number;
  p95: number;
  p99: number;
  trend: 'up' | 'down' | 'stable';
  byDocumentType: Record<string, number>;
  byStage: {
    ingest: number;
    segment: number;
    extract: number;
    draft: number;
    polish: number;
    render: number;
  };
}

export interface QualityMetrics {
  avgConfidenceScore: number;
  confidenceDistribution: {
    high: number;
    medium: number;
    low: number;
  };
  avgRequirementCount: number;
  avgCitationCount: number;
  citationCoverage: number;
  manualCorrectionRate: number;
}

export interface ConfidenceMetrics {
  overall: {
    average: number;
    median: number;
    distribution: { score: number; count: number }[];
  };
  byRequirementType: Record<string, {
    average: number;
    count: number;
  }>;
  lowConfidenceRequirements: {
    documentId: string;
    requirementId: string;
    type: string;
    score: number;
    text: string;
  }[];
  improvementTrend: 'improving' | 'declining' | 'stable';
}

export interface UsageInsights {
  totalDocuments: number;
  documentsByType: Record<string, number>;
  documentsByInputFormat: Record<string, number>;
  peakUsageHours: number[];
  peakUsageDays: number[];
  avgUserSatisfaction: number;
  mostEffectiveInputFormat: string;
  recommendations: string[];
}

export interface TeamMetrics {
  avgTimeSaved: number;
  totalDocumentsGenerated: number;
  avgApprovalCycleTime: number;
  collaborationScore: number;
  stakeholderEngagement: number;
  processEfficiency: number;
}

export interface OptimizationRecommendation {
  id: string;
  category: 'template' | 'input' | 'workflow' | 'quality';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  impact: string;
  actionItems: string[];
  estimatedImprovement: string;
}

export interface AnalyticsOverview {
  generationTime: GenerationTimeMetrics;
  quality: QualityMetrics;
  confidence: ConfidenceMetrics;
  usage: UsageInsights;
  team: TeamMetrics;
  recommendations: OptimizationRecommendation[];
}

interface DateRange {
  startDate: Date;
  endDate: Date;
}

export class DocumentGenerationAnalyticsService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  async getGenerationTimeAnalytics(
    organizationId: string,
    dateRange: DateRange
  ): Promise<GenerationTimeMetrics> {
    const metrics = await this.prisma.documentGenerationMetrics.findMany({
      where: {
        organizationId,
        createdAt: {
          gte: dateRange.startDate,
          lte: dateRange.endDate
        },
        status: 'success'
      }
    });

    if (metrics.length === 0) {
      return this.getEmptyGenerationTimeMetrics();
    }

    const durations = metrics.map(m => m.totalDuration).sort((a, b) => a - b);
    const average = durations.reduce((sum, d) => sum + d, 0) / durations.length;
    const median = durations[Math.floor(durations.length / 2)];
    const p95 = durations[Math.floor(durations.length * 0.95)];
    const p99 = durations[Math.floor(durations.length * 0.99)];

    const byDocumentType: Record<string, number> = {};
    metrics.forEach(m => {
      if (!byDocumentType[m.documentType]) {
        byDocumentType[m.documentType] = 0;
      }
      byDocumentType[m.documentType] += m.totalDuration;
    });

    Object.keys(byDocumentType).forEach(type => {
      const count = metrics.filter(m => m.documentType === type).length;
      byDocumentType[type] = byDocumentType[type] / count;
    });

    const byStage = {
      ingest: metrics.reduce((sum, m) => sum + m.ingestDuration, 0) / metrics.length,
      segment: metrics.reduce((sum, m) => sum + m.segmentDuration, 0) / metrics.length,
      extract: metrics.reduce((sum, m) => sum + m.extractDuration, 0) / metrics.length,
      draft: metrics.reduce((sum, m) => sum + m.draftDuration, 0) / metrics.length,
      polish: metrics.reduce((sum, m) => sum + m.polishDuration, 0) / metrics.length,
      render: metrics.reduce((sum, m) => sum + m.renderDuration, 0) / metrics.length
    };

    const trend = this.calculateTrend(metrics.map(m => m.totalDuration));

    return {
      average,
      median,
      p95,
      p99,
      trend,
      byDocumentType,
      byStage
    };
  }

  async getQualityMetrics(
    organizationId: string,
    dateRange: DateRange
  ): Promise<QualityMetrics> {
    const metrics = await this.prisma.documentGenerationMetrics.findMany({
      where: {
        organizationId,
        createdAt: {
          gte: dateRange.startDate,
          lte: dateRange.endDate
        },
        status: 'success'
      }
    });

    if (metrics.length === 0) {
      return this.getEmptyQualityMetrics();
    }

    const avgConfidenceScore = metrics.reduce((sum, m) => sum + m.avgConfidenceScore, 0) / metrics.length;
    
    const confidenceScores = await this.prisma.confidenceScoreTracking.findMany({
      where: {
        organizationId,
        createdAt: {
          gte: dateRange.startDate,
          lte: dateRange.endDate
        }
      }
    });

    const high = confidenceScores.filter(s => s.confidenceScore >= 0.8).length;
    const medium = confidenceScores.filter(s => s.confidenceScore >= 0.5 && s.confidenceScore < 0.8).length;
    const low = confidenceScores.filter(s => s.confidenceScore < 0.5).length;
    const total = confidenceScores.length || 1;

    const avgRequirementCount = metrics.reduce((sum, m) => sum + m.requirementCount, 0) / metrics.length;
    const avgCitationCount = metrics.reduce((sum, m) => sum + m.citationCount, 0) / metrics.length;
    const citationCoverage = avgRequirementCount > 0 ? (avgCitationCount / avgRequirementCount) * 100 : 0;
    
    const manuallyEdited = confidenceScores.filter(s => s.wasManuallyEdited).length;
    const manualCorrectionRate = (manuallyEdited / total) * 100;

    return {
      avgConfidenceScore,
      confidenceDistribution: {
        high: (high / total) * 100,
        medium: (medium / total) * 100,
        low: (low / total) * 100
      },
      avgRequirementCount,
      avgCitationCount,
      citationCoverage,
      manualCorrectionRate
    };
  }

  async getConfidenceScoreAnalytics(
    organizationId: string,
    dateRange: DateRange
  ): Promise<ConfidenceMetrics> {
    const scores = await this.prisma.confidenceScoreTracking.findMany({
      where: {
        organizationId,
        createdAt: {
          gte: dateRange.startDate,
          lte: dateRange.endDate
        }
      },
      orderBy: {
        confidenceScore: 'asc'
      }
    });

    if (scores.length === 0) {
      return this.getEmptyConfidenceMetrics();
    }

    const confidenceValues = scores.map(s => s.confidenceScore).sort((a, b) => a - b);
    const average = confidenceValues.reduce((sum, v) => sum + v, 0) / confidenceValues.length;
    const median = confidenceValues[Math.floor(confidenceValues.length / 2)];

    const distribution = this.createDistribution(confidenceValues);

    const byRequirementType: Record<string, { average: number; count: number }> = {};
    scores.forEach(s => {
      if (!byRequirementType[s.requirementType]) {
        byRequirementType[s.requirementType] = { average: 0, count: 0 };
      }
      byRequirementType[s.requirementType].average += s.confidenceScore;
      byRequirementType[s.requirementType].count += 1;
    });

    Object.keys(byRequirementType).forEach(type => {
      byRequirementType[type].average /= byRequirementType[type].count;
    });

    const lowConfidenceRequirements = scores
      .filter(s => s.confidenceScore < 0.5)
      .slice(0, 10)
      .map(s => ({
        documentId: s.documentId,
        requirementId: s.requirementId,
        type: s.requirementType,
        score: s.confidenceScore,
        text: `Requirement ${s.requirementId}`
      }));

    const improvementTrend = this.calculateConfidenceTrend(scores);

    return {
      overall: {
        average,
        median,
        distribution
      },
      byRequirementType,
      lowConfidenceRequirements,
      improvementTrend
    };
  }

  async getUsagePatternInsights(
    organizationId: string,
    dateRange: DateRange
  ): Promise<UsageInsights> {
    const patterns = await this.prisma.usagePatternMetrics.findMany({
      where: {
        organizationId,
        createdAt: {
          gte: dateRange.startDate,
          lte: dateRange.endDate
        }
      }
    });

    if (patterns.length === 0) {
      return this.getEmptyUsageInsights();
    }

    const totalDocuments = patterns.length;

    const documentsByType: Record<string, number> = {};
    patterns.forEach(p => {
      documentsByType[p.documentType] = (documentsByType[p.documentType] || 0) + 1;
    });

    const documentsByInputFormat: Record<string, number> = {};
    patterns.forEach(p => {
      documentsByInputFormat[p.inputFormat] = (documentsByInputFormat[p.inputFormat] || 0) + 1;
    });

    const hourCounts: Record<number, number> = {};
    patterns.forEach(p => {
      hourCounts[p.timeOfDay] = (hourCounts[p.timeOfDay] || 0) + 1;
    });
    const peakUsageHours = Object.entries(hourCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([hour]) => parseInt(hour));

    const dayCounts: Record<number, number> = {};
    patterns.forEach(p => {
      dayCounts[p.dayOfWeek] = (dayCounts[p.dayOfWeek] || 0) + 1;
    });
    const peakUsageDays = Object.entries(dayCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([day]) => parseInt(day));

    const satisfactionScores = patterns.filter(p => p.userSatisfaction !== null);
    const avgUserSatisfaction = satisfactionScores.length > 0
      ? satisfactionScores.reduce((sum, p) => sum + (p.userSatisfaction || 0), 0) / satisfactionScores.length
      : 0;

    const formatTimes: Record<string, number[]> = {};
    patterns.forEach(p => {
      if (!formatTimes[p.inputFormat]) {
        formatTimes[p.inputFormat] = [];
      }
      formatTimes[p.inputFormat].push(p.generationTime);
    });

    let mostEffectiveInputFormat = 'audio';
    let bestAvgTime = Infinity;
    Object.entries(formatTimes).forEach(([format, times]) => {
      const avg = times.reduce((sum, t) => sum + t, 0) / times.length;
      if (avg < bestAvgTime) {
        bestAvgTime = avg;
        mostEffectiveInputFormat = format;
      }
    });

    const recommendations = this.generateUsageRecommendations(patterns, peakUsageHours, mostEffectiveInputFormat);

    return {
      totalDocuments,
      documentsByType,
      documentsByInputFormat,
      peakUsageHours,
      peakUsageDays,
      avgUserSatisfaction,
      mostEffectiveInputFormat,
      recommendations
    };
  }

  async getTeamEffectivenessMetrics(
    organizationId: string,
    dateRange: DateRange
  ): Promise<TeamMetrics> {
    const metrics = await this.prisma.documentGenerationMetrics.findMany({
      where: {
        organizationId,
        createdAt: {
          gte: dateRange.startDate,
          lte: dateRange.endDate
        },
        status: 'success'
      }
    });

    const totalDocumentsGenerated = metrics.length;
    const avgGenerationTime = metrics.length > 0
      ? metrics.reduce((sum, m) => sum + m.totalDuration, 0) / metrics.length
      : 0;

    const manualTimeEstimate = 8 * 60 * 60 * 1000;
    const avgTimeSaved = (manualTimeEstimate - avgGenerationTime) / (60 * 60 * 1000);

    const avgApprovalCycleTime = 2;
    const collaborationScore = Math.min(100, totalDocumentsGenerated * 5);
    const stakeholderEngagement = 75;
    const processEfficiency = Math.min(100, (avgTimeSaved / 8) * 100);

    return {
      avgTimeSaved,
      totalDocumentsGenerated,
      avgApprovalCycleTime,
      collaborationScore,
      stakeholderEngagement,
      processEfficiency
    };
  }

  async getOptimizationRecommendations(
    organizationId: string,
    dateRange: DateRange
  ): Promise<OptimizationRecommendation[]> {
    const recommendations: OptimizationRecommendation[] = [];

    const qualityMetrics = await this.getQualityMetrics(organizationId, dateRange);
    const usageInsights = await this.getUsagePatternInsights(organizationId, dateRange);
    const generationTime = await this.getGenerationTimeAnalytics(organizationId, dateRange);

    if (qualityMetrics.avgConfidenceScore < 0.7) {
      recommendations.push({
        id: 'improve-input-quality',
        category: 'input',
        priority: 'high',
        title: 'Improve Input Quality',
        description: 'Average confidence score is below 70%, indicating input quality issues',
        impact: 'Higher confidence scores lead to fewer manual corrections and faster approval cycles',
        actionItems: [
          'Provide more structured meeting agendas',
          'Use clearer terminology in discussions',
          'Include more specific examples and use cases'
        ],
        estimatedImprovement: '15-20% reduction in manual corrections'
      });
    }

    if (generationTime.average > 180000) {
      recommendations.push({
        id: 'optimize-generation-time',
        category: 'workflow',
        priority: 'medium',
        title: 'Optimize Generation Time',
        description: 'Average generation time exceeds 3-minute target',
        impact: 'Faster generation improves user experience and throughput',
        actionItems: [
          'Consider using faster AI models for initial drafts',
          'Implement parallel processing for independent sections',
          'Optimize transcript segmentation'
        ],
        estimatedImprovement: '30-40% reduction in generation time'
      });
    }

    if (qualityMetrics.manualCorrectionRate > 30) {
      recommendations.push({
        id: 'reduce-manual-corrections',
        category: 'quality',
        priority: 'high',
        title: 'Reduce Manual Corrections',
        description: 'High manual correction rate indicates template or extraction issues',
        impact: 'Fewer corrections save time and improve user satisfaction',
        actionItems: [
          'Review and refine document templates',
          'Improve requirement extraction prompts',
          'Add more validation rules'
        ],
        estimatedImprovement: '25-30% reduction in editing time'
      });
    }

    return recommendations;
  }

  async getAnalyticsOverview(
    organizationId: string,
    dateRange: DateRange
  ): Promise<AnalyticsOverview> {
    const [generationTime, quality, confidence, usage, team, recommendations] = await Promise.all([
      this.getGenerationTimeAnalytics(organizationId, dateRange),
      this.getQualityMetrics(organizationId, dateRange),
      this.getConfidenceScoreAnalytics(organizationId, dateRange),
      this.getUsagePatternInsights(organizationId, dateRange),
      this.getTeamEffectivenessMetrics(organizationId, dateRange),
      this.getOptimizationRecommendations(organizationId, dateRange)
    ]);

    return {
      generationTime,
      quality,
      confidence,
      usage,
      team,
      recommendations
    };
  }

  private calculateTrend(values: number[]): 'up' | 'down' | 'stable' {
    if (values.length < 2) return 'stable';
    
    const midpoint = Math.floor(values.length / 2);
    const firstHalf = values.slice(0, midpoint);
    const secondHalf = values.slice(midpoint);
    
    const firstAvg = firstHalf.reduce((sum, v) => sum + v, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, v) => sum + v, 0) / secondHalf.length;
    
    const change = ((secondAvg - firstAvg) / firstAvg) * 100;
    
    if (change > 10) return 'up';
    if (change < -10) return 'down';
    return 'stable';
  }

  private createDistribution(values: number[]): { score: number; count: number }[] {
    const buckets: Record<number, number> = {};
    
    values.forEach(v => {
      const bucket = Math.floor(v * 10) / 10;
      buckets[bucket] = (buckets[bucket] || 0) + 1;
    });
    
    return Object.entries(buckets)
      .map(([score, count]) => ({ score: parseFloat(score), count }))
      .sort((a, b) => a.score - b.score);
  }

  private calculateConfidenceTrend(scores: any[]): 'improving' | 'declining' | 'stable' {
    if (scores.length < 10) return 'stable';
    
    const midpoint = Math.floor(scores.length / 2);
    const firstHalf = scores.slice(0, midpoint);
    const secondHalf = scores.slice(midpoint);
    
    const firstAvg = firstHalf.reduce((sum: number, s: any) => sum + s.confidenceScore, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum: number, s: any) => sum + s.confidenceScore, 0) / secondHalf.length;
    
    const change = ((secondAvg - firstAvg) / firstAvg) * 100;
    
    if (change > 5) return 'improving';
    if (change < -5) return 'declining';
    return 'stable';
  }

  private generateUsageRecommendations(patterns: any[], peakHours: number[], bestFormat: string): string[] {
    const recommendations: string[] = [];
    
    if (peakHours.length > 0) {
      recommendations.push(`Peak usage occurs at ${peakHours.join(', ')}:00. Consider scheduling batch processing during off-peak hours.`);
    }
    
    recommendations.push(`${bestFormat} format shows best performance. Encourage users to use this format when possible.`);
    
    if (patterns.length > 50) {
      recommendations.push('High usage detected. Consider implementing caching and optimization strategies.');
    }
    
    return recommendations;
  }

  private getEmptyGenerationTimeMetrics(): GenerationTimeMetrics {
    return {
      average: 0,
      median: 0,
      p95: 0,
      p99: 0,
      trend: 'stable',
      byDocumentType: {},
      byStage: {
        ingest: 0,
        segment: 0,
        extract: 0,
        draft: 0,
        polish: 0,
        render: 0
      }
    };
  }

  private getEmptyQualityMetrics(): QualityMetrics {
    return {
      avgConfidenceScore: 0,
      confidenceDistribution: { high: 0, medium: 0, low: 0 },
      avgRequirementCount: 0,
      avgCitationCount: 0,
      citationCoverage: 0,
      manualCorrectionRate: 0
    };
  }

  private getEmptyConfidenceMetrics(): ConfidenceMetrics {
    return {
      overall: {
        average: 0,
        median: 0,
        distribution: []
      },
      byRequirementType: {},
      lowConfidenceRequirements: [],
      improvementTrend: 'stable'
    };
  }

  private getEmptyUsageInsights(): UsageInsights {
    return {
      totalDocuments: 0,
      documentsByType: {},
      documentsByInputFormat: {},
      peakUsageHours: [],
      peakUsageDays: [],
      avgUserSatisfaction: 0,
      mostEffectiveInputFormat: 'audio',
      recommendations: []
    };
  }

  async close(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
