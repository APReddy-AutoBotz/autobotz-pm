import { PrismaClient } from '@prisma/client';

export class MetricsCollector {
  private prisma: PrismaClient;
  private startTime: Date;
  private stageTimes: Map<string, { start: Date; end?: Date }>;
  
  constructor(
    private documentId: string,
    private organizationId: string,
    private documentType: string
  ) {
    this.prisma = new PrismaClient();
    this.startTime = new Date();
    this.stageTimes = new Map();
  }
  
  startStage(stage: string): void {
    this.stageTimes.set(stage, { start: new Date() });
  }
  
  endStage(stage: string): void {
    const stageTime = this.stageTimes.get(stage);
    if (stageTime) {
      stageTime.end = new Date();
    }
  }
  
  private getStageDuration(stage: string): number {
    const stageTime = this.stageTimes.get(stage);
    if (!stageTime || !stageTime.end) return 0;
    return stageTime.end.getTime() - stageTime.start.getTime();
  }
  
  async saveMetrics(data: {
    inputType: string;
    inputSize: number;
    transcriptLength: number;
    totalTokens: number;
    totalCost: number;
    modelUsed: string;
    requirementCount: number;
    citationCount: number;
    avgConfidenceScore: number;
    lowConfidenceCount: number;
    status: 'success' | 'failed' | 'partial';
    errorMessage?: string;
  }): Promise<void> {
    const endTime = new Date();
    const totalDuration = endTime.getTime() - this.startTime.getTime();
    
    await this.prisma.documentGenerationMetrics.create({
      data: {
        documentId: this.documentId,
        organizationId: this.organizationId,
        documentType: this.documentType,
        startTime: this.startTime,
        endTime,
        totalDuration,
        ingestDuration: this.getStageDuration('ingest'),
        segmentDuration: this.getStageDuration('segment'),
        extractDuration: this.getStageDuration('extract'),
        draftDuration: this.getStageDuration('draft'),
        polishDuration: this.getStageDuration('polish'),
        renderDuration: this.getStageDuration('render'),
        ...data
      }
    });
  }
  
  async trackConfidenceScores(requirements: Array<{
    id: string;
    type: string;
    confidenceScore: number;
  }>): Promise<void> {
    await this.prisma.confidenceScoreTracking.createMany({
      data: requirements.map(req => ({
        documentId: this.documentId,
        organizationId: this.organizationId,
        requirementId: req.id,
        requirementType: req.type,
        confidenceScore: req.confidenceScore,
        wasManuallyEdited: false
      }))
    });
  }
  
  async trackUsagePattern(data: {
    userId: string;
    inputFormat: string;
    userSatisfaction?: number;
  }): Promise<void> {
    const now = new Date();
    
    await this.prisma.usagePatternMetrics.create({
      data: {
        organizationId: this.organizationId,
        userId: data.userId,
        documentType: this.documentType,
        inputFormat: data.inputFormat,
        generationTime: new Date().getTime() - this.startTime.getTime(),
        userSatisfaction: data.userSatisfaction,
        timeOfDay: now.getHours(),
        dayOfWeek: now.getDay()
      }
    });
  }
  
  async close(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
