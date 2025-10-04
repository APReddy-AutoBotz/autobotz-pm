import { EventEmitter } from 'events';

export interface ProgressUpdate {
  id: string;
  operation: string;
  progress: number; // 0-100
  stage: string;
  message?: string;
  estimatedTimeRemaining?: number;
  startTime: Date;
  lastUpdate: Date;
  organizationId?: string;
  userId?: string;
}

export interface ProgressStage {
  name: string;
  weight: number; // Relative weight for progress calculation
  estimatedDuration?: number; // in milliseconds
}

export class ProgressTracker extends EventEmitter {
  private operations = new Map<string, ProgressUpdate>();
  private stageDefinitions = new Map<string, ProgressStage[]>();

  constructor() {
    super();
    this.setupDefaultStages();
  }

  startOperation(
    operationType: string,
    organizationId?: string,
    userId?: string
  ): string {
    const id = this.generateId();
    const operation: ProgressUpdate = {
      id,
      operation: operationType,
      progress: 0,
      stage: 'initializing',
      message: 'Starting operation...',
      startTime: new Date(),
      lastUpdate: new Date(),
      organizationId,
      userId
    };

    this.operations.set(id, operation);
    this.emit('progress', operation);
    return id;
  }

  updateProgress(
    id: string,
    stage: string,
    progress?: number,
    message?: string
  ): void {
    const operation = this.operations.get(id);
    if (!operation) return;

    const stages = this.stageDefinitions.get(operation.operation) || [];
    const calculatedProgress = progress ?? this.calculateProgress(stages, stage);

    operation.stage = stage;
    operation.progress = Math.min(100, Math.max(0, calculatedProgress));
    operation.message = message;
    operation.lastUpdate = new Date();
    operation.estimatedTimeRemaining = this.calculateETA(operation, stages);

    this.emit('progress', operation);
  }

  completeOperation(id: string, success: boolean = true, message?: string): void {
    const operation = this.operations.get(id);
    if (!operation) return;

    operation.progress = 100;
    operation.stage = success ? 'completed' : 'failed';
    operation.message = message || (success ? 'Operation completed successfully' : 'Operation failed');
    operation.lastUpdate = new Date();

    this.emit('progress', operation);

    // Clean up after 5 minutes
    setTimeout(() => {
      this.operations.delete(id);
    }, 5 * 60 * 1000);
  }

  getProgress(id: string): ProgressUpdate | null {
    return this.operations.get(id) || null;
  }

  getActiveOperations(organizationId?: string, userId?: string): ProgressUpdate[] {
    const operations = Array.from(this.operations.values());
    
    return operations.filter(op => {
      if (organizationId && op.organizationId !== organizationId) return false;
      if (userId && op.userId !== userId) return false;
      return op.progress < 100;
    });
  }

  private calculateProgress(stages: ProgressStage[], currentStage: string): number {
    if (stages.length === 0) return 0;

    const totalWeight = stages.reduce((sum, stage) => sum + stage.weight, 0);
    let completedWeight = 0;

    for (const stage of stages) {
      if (stage.name === currentStage) break;
      completedWeight += stage.weight;
    }

    return (completedWeight / totalWeight) * 100;
  }

  private calculateETA(operation: ProgressUpdate, stages: ProgressStage[]): number {
    if (operation.progress === 0) return 0;

    const elapsed = Date.now() - operation.startTime.getTime();
    const progressRatio = operation.progress / 100;
    const totalEstimated = elapsed / progressRatio;
    
    return Math.max(0, totalEstimated - elapsed);
  }

  private setupDefaultStages(): void {
    // Document generation stages
    this.stageDefinitions.set('document_generation', [
      { name: 'initializing', weight: 5, estimatedDuration: 1000 },
      { name: 'parsing_input', weight: 10, estimatedDuration: 2000 },
      { name: 'ai_processing', weight: 60, estimatedDuration: 15000 },
      { name: 'formatting', weight: 15, estimatedDuration: 3000 },
      { name: 'saving', weight: 10, estimatedDuration: 2000 }
    ]);

    // Flow generation stages
    this.stageDefinitions.set('flow_generation', [
      { name: 'initializing', weight: 5, estimatedDuration: 500 },
      { name: 'analyzing_data', weight: 20, estimatedDuration: 3000 },
      { name: 'generating_nodes', weight: 40, estimatedDuration: 8000 },
      { name: 'creating_connections', weight: 25, estimatedDuration: 5000 },
      { name: 'optimizing_layout', weight: 10, estimatedDuration: 2000 }
    ]);

    // Export stages
    this.stageDefinitions.set('document_export', [
      { name: 'initializing', weight: 5, estimatedDuration: 500 },
      { name: 'preparing_content', weight: 20, estimatedDuration: 2000 },
      { name: 'applying_template', weight: 30, estimatedDuration: 4000 },
      { name: 'generating_file', weight: 35, estimatedDuration: 6000 },
      { name: 'finalizing', weight: 10, estimatedDuration: 1000 }
    ]);

    // Import stages
    this.stageDefinitions.set('data_import', [
      { name: 'initializing', weight: 5, estimatedDuration: 500 },
      { name: 'validating_file', weight: 15, estimatedDuration: 2000 },
      { name: 'parsing_data', weight: 25, estimatedDuration: 4000 },
      { name: 'processing_records', weight: 45, estimatedDuration: 10000 },
      { name: 'saving_results', weight: 10, estimatedDuration: 2000 }
    ]);
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }
}

export const progressTracker = new ProgressTracker();