# Task 15: Implementation Plan - Document Generation Analytics

## Overview

This document outlines the implementation plan for completing Task 15.2 (Analytics and Insights System) for the Meeting Document Generator. Task 15.1 (Multi-language support) is already complete, and Task 15.3 (Testing) will be addressed after core functionality is implemented.

## What We're Building

A comprehensive analytics and insights system that tracks:
- Document generation performance and timing
- AI confidence scores and quality metrics
- Usage patterns and optimization opportunities
- Team effectiveness and process insights

## Implementation Steps

### Step 1: Database Schema Updates

**File:** `packages/db/prisma/schema.prisma`

Add three new models to track analytics data:

```prisma
model DocumentGenerationMetrics {
  id                String   @id @default(cuid())
  documentId        String
  organizationId    String
  documentType      String   // BRD, PRD, PDD, SDD, ADLC
  
  // Generation timing (all in milliseconds)
  startTime         DateTime
  endTime           DateTime
  totalDuration     Int
  ingestDuration    Int
  segmentDuration   Int
  extractDuration   Int
  draftDuration     Int
  polishDuration    Int
  renderDuration    Int
  
  // AI metrics
  totalTokens       Int
  totalCost         Float
  modelUsed         String
  
  // Quality metrics
  requirementCount  Int
  citationCount     Int
  avgConfidenceScore Float
  lowConfidenceCount Int
  
  // Input metrics
  inputType         String   // audio, text, document
  inputSize         Int      // bytes
  transcriptLength  Int      // words
  
  // Outcome
  status            String   // success, failed, partial
  errorMessage      String?
  
  createdAt         DateTime @default(now())
  
  @@index([organizationId, createdAt])
  @@index([documentType])
  @@map("document_generation_metrics")
}

model ConfidenceScoreTracking {
  id                String   @id @default(cuid())
  documentId        String
  organizationId    String
  requirementId     String
  requirementType   String   // goal, scope, user_story, business_rule, etc.
  confidenceScore   Float
  wasManuallyEdited Boolean  @default(false)
  editedAt          DateTime?
  
  createdAt         DateTime @default(now())
  
  @@index([documentId])
  @@index([organizationId, createdAt])
  @@index([confidenceScore])
  @@map("confidence_score_tracking")
}

model UsagePatternMetrics {
  id                String   @id @default(cuid())
  organizationId    String
  userId            String
  
  // Usage data
  documentType      String
  inputFormat       String   // audio, text, document
  generationTime    Int      // milliseconds
  userSatisfaction  Int?     // 1-5 rating (optional)
  
  // Context
  timeOfDay         Int      // hour 0-23
  dayOfWeek         Int      // 0-6 (Sunday=0)
  
  createdAt         DateTime @default(now())
  
  @@index([organizationId, createdAt])
  @@index([documentType])
  @@map("usage_pattern_metrics")
}
```

**Actions:**
1. Add models to schema.prisma
2. Run `npx prisma migrate dev --name add_document_analytics`
3. Run `npx prisma generate`

---

### Step 2: TypeScript Types

**File:** `packages/types/src/meeting-document-generator.ts`

Add analytics-related types:

```typescript
// Analytics Types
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
    high: number;    // 0.8-1.0
    medium: number;  // 0.5-0.8
    low: number;     // 0.0-0.5
  };
  avgRequirementCount: number;
  avgCitationCount: number;
  citationCoverage: number; // percentage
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
  avgTimeSaved: number; // hours per document
  totalDocumentsGenerated: number;
  avgApprovalCycleTime: number; // days
  collaborationScore: number; // 0-100
  stakeholderEngagement: number; // 0-100
  processEfficiency: number; // 0-100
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
```

---

### Step 3: Metrics Collector

**File:** `apps/api/src/meeting-document-generator/metrics-collector.ts`

Create a service to collect metrics during document generation:

```typescript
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
  
  // Start tracking a stage
  startStage(stage: string): void {
    this.stageTimes.set(stage, { start: new Date() });
  }
  
  // End tracking a stage
  endStage(stage: string): void {
    const stageTime = this.stageTimes.get(stage);
    if (stageTime) {
      stageTime.end = new Date();
    }
  }
  
  // Calculate duration for a stage
  private getStageDuration(stage: string): number {
    const stageTime = this.stageTimes.get(stage);
    if (!stageTime || !stageTime.end) return 0;
    return stageTime.end.getTime() - stageTime.start.getTime();
  }
  
  // Save metrics to database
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
  
  // Track confidence scores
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
  
  // Track usage pattern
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
}
```

---

### Step 4: Analytics Service

**File:** `apps/api/src/meeting-document-generator/analytics-service.ts`

Implement the core analytics service (see full implementation in analysis document).

Key methods:
- `getGenerationTimeAnalytics()`
- `getQualityMetrics()`
- `getConfidenceScoreAnalytics()`
- `getUsagePatternInsights()`
- `getTeamEffectivenessMetrics()`
- `getOptimizationRecommendations()`
- `getAnalyticsOverview()`

---

### Step 5: Analytics API Routes

**File:** `apps/api/src/meeting-document-generator/analytics-routes.ts`

```typescript
import { Router } from 'express';
import { DocumentGenerationAnalyticsService } from './analytics-service';
import { authenticate } from '../auth/middleware';

const router = Router();
const analyticsService = new DocumentGenerationAnalyticsService();

// Get analytics overview
router.get('/overview', authenticate, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const orgId = req.user.organizationId;
    
    const overview = await analyticsService.getAnalyticsOverview(
      orgId,
      { startDate: new Date(startDate as string), endDate: new Date(endDate as string) }
    );
    
    res.json(overview);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get generation time analytics
router.get('/generation-time', authenticate, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const orgId = req.user.organizationId;
    
    const metrics = await analyticsService.getGenerationTimeAnalytics(
      orgId,
      { startDate: new Date(startDate as string), endDate: new Date(endDate as string) }
    );
    
    res.json(metrics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Additional routes for other analytics endpoints...

export default router;
```

---

### Step 6: Integrate Metrics Collection

**File:** `apps/api/src/meeting-document-generator/processing-service.ts`

Modify the existing processing service to collect metrics:

```typescript
import { MetricsCollector } from './metrics-collector';

export class ProcessingService {
  async processDocument(documentId: string, orgId: string, userId: string) {
    // Initialize metrics collector
    const metrics = new MetricsCollector(documentId, orgId, documentType);
    
    try {
      // Ingest stage
      metrics.startStage('ingest');
      const inputData = await this.ingestFiles(documentId);
      metrics.endStage('ingest');
      
      // Segment stage
      metrics.startStage('segment');
      const segments = await this.segmentContent(inputData);
      metrics.endStage('segment');
      
      // Extract stage
      metrics.startStage('extract');
      const requirements = await this.extractRequirements(segments);
      metrics.endStage('extract');
      
      // Track confidence scores
      await metrics.trackConfidenceScores(requirements);
      
      // Draft stage
      metrics.startStage('draft');
      const draft = await this.generateDraft(requirements);
      metrics.endStage('draft');
      
      // Polish stage
      metrics.startStage('polish');
      const polished = await this.polishDocument(draft);
      metrics.endStage('polish');
      
      // Render stage
      metrics.startStage('render');
      const rendered = await this.renderDocument(polished);
      metrics.endStage('render');
      
      // Save metrics
      await metrics.saveMetrics({
        inputType: inputData.type,
        inputSize: inputData.size,
        transcriptLength: inputData.wordCount,
        totalTokens: this.getTotalTokens(),
        totalCost: this.getTotalCost(),
        modelUsed: this.getModelUsed(),
        requirementCount: requirements.length,
        citationCount: this.getCitationCount(rendered),
        avgConfidenceScore: this.calculateAvgConfidence(requirements),
        lowConfidenceCount: this.countLowConfidence(requirements),
        status: 'success'
      });
      
      // Track usage pattern
      await metrics.trackUsagePattern({
        userId,
        inputFormat: inputData.format
      });
      
      return rendered;
    } catch (error) {
      // Save error metrics
      await metrics.saveMetrics({
        status: 'failed',
        errorMessage: error.message,
        // ... other fields with default values
      });
      throw error;
    }
  }
}
```

---

### Step 7: Analytics Dashboard

**File:** `apps/web/src/pages/DocumentGenerationAnalyticsPage.tsx`

Create a comprehensive analytics dashboard with:
- Generation time charts
- Quality metrics panels
- Confidence score visualizations
- Usage pattern heatmaps
- Recommendations panel

---

### Step 8: Testing

Create comprehensive tests for:
1. Analytics service methods
2. API routes
3. Metrics collection
4. Dashboard components
5. Integration tests

---

## Success Criteria

✅ **Task 15.2 is complete when:**

1. All analytics data is being collected during document generation
2. Analytics API endpoints return accurate data
3. Analytics dashboard displays meaningful insights
4. Optimization recommendations are generated
5. All tests pass
6. Documentation is updated

---

## Timeline

| Phase | Duration | Dependencies |
|-------|----------|--------------|
| Database Schema | 2 hours | None |
| Types & Interfaces | 1 hour | Schema |
| Metrics Collector | 4 hours | Types |
| Analytics Service | 8 hours | Metrics Collector |
| API Routes | 2 hours | Analytics Service |
| Integration | 4 hours | All backend |
| Dashboard | 8 hours | API Routes |
| Testing | 6 hours | All components |
| **TOTAL** | **35 hours** | |

---

## Next Steps

1. Review and approve this implementation plan
2. Create database migration
3. Implement metrics collector
4. Build analytics service
5. Create API routes
6. Integrate with processing pipeline
7. Build dashboard
8. Add tests
9. Mark Task 15.2 as complete

---

**Document Created:** 2025-01-04
**Status:** Ready for Implementation
**Estimated Completion:** 35-51 hours
