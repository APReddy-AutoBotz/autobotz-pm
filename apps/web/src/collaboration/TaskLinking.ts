/**
 * Inline task linking between documents and Kanban boards
 */

export interface TaskLink {
  id: string;
  documentId: string;
  sectionId: string;
  position: number;
  taskId: string;
  linkType: 'reference' | 'embedded' | 'dependency';
  bidirectional: boolean;
  createdAt: string;
  createdBy: string;
}

export interface LinkedTask {
  id: string;
  title: string;
  description?: string;
  status: string;
  priority: 'low' | 'medium' | 'high';
  assignee?: string;
  dueDate?: string;
  boardId: string;
  projectId: string;
}

export interface TaskSuggestion {
  id: string;
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high';
  estimatedHours?: number;
  suggestedAssignee?: string;
  context: {
    documentId: string;
    sectionId: string;
    extractedFrom: string;
  };
}

export interface DocumentTaskSync {
  documentId: string;
  taskId: string;
  syncFields: ('title' | 'description' | 'status' | 'priority' | 'assignee' | 'dueDate')[];
  lastSynced: string;
  conflicts?: SyncConflict[];
}

export interface SyncConflict {
  field: string;
  documentValue: any;
  taskValue: any;
  resolvedValue?: any;
  resolvedBy?: string;
  resolvedAt?: string;
}

export class TaskLinking {
  private taskLinks = new Map<string, TaskLink>();
  private taskSuggestions = new Map<string, TaskSuggestion[]>();
  private syncConfigs = new Map<string, DocumentTaskSync>();
  private callbacks: {
    onTaskLinked: ((link: TaskLink) => void)[];
    onTaskUnlinked: ((linkId: string) => void)[];
    onTaskSuggested: ((suggestions: TaskSuggestion[]) => void)[];
    onSyncConflict: ((conflict: SyncConflict, syncId: string) => void)[];
  } = {
    onTaskLinked: [],
    onTaskUnlinked: [],
    onTaskSuggested: [],
    onSyncConflict: []
  };

  /**
   * Create a link between a document section and a task
   */
  linkTask(
    documentId: string,
    sectionId: string,
    position: number,
    taskId: string,
    linkType: TaskLink['linkType'] = 'reference',
    bidirectional = true,
    userId: string
  ): TaskLink {
    const link: TaskLink = {
      id: this.generateId(),
      documentId,
      sectionId,
      position,
      taskId,
      linkType,
      bidirectional,
      createdAt: new Date().toISOString(),
      createdBy: userId
    };

    this.taskLinks.set(link.id, link);
    this.callbacks.onTaskLinked.forEach(callback => callback(link));

    return link;
  }

  /**
   * Remove a task link
   */
  unlinkTask(linkId: string): boolean {
    const success = this.taskLinks.delete(linkId);
    if (success) {
      this.callbacks.onTaskUnlinked.forEach(callback => callback(linkId));
    }
    return success;
  }

  /**
   * Get all task links for a document
   */
  getDocumentTaskLinks(documentId: string): TaskLink[] {
    return Array.from(this.taskLinks.values())
      .filter(link => link.documentId === documentId)
      .sort((a, b) => a.position - b.position);
  }

  /**
   * Get all task links for a specific section
   */
  getSectionTaskLinks(documentId: string, sectionId: string): TaskLink[] {
    return this.getDocumentTaskLinks(documentId)
      .filter(link => link.sectionId === sectionId);
  }

  /**
   * Get all documents linked to a task
   */
  getTaskDocumentLinks(taskId: string): TaskLink[] {
    return Array.from(this.taskLinks.values())
      .filter(link => link.taskId === taskId);
  }

  /**
   * Extract task suggestions from document content
   */
  extractTaskSuggestions(
    documentId: string,
    content: Record<string, any>,
    userId: string
  ): TaskSuggestion[] {
    const suggestions: TaskSuggestion[] = [];

    for (const [sectionId, sectionContent] of Object.entries(content)) {
      const sectionSuggestions = this.analyzeSectionForTasks(
        documentId,
        sectionId,
        sectionContent
      );
      suggestions.push(...sectionSuggestions);
    }

    this.taskSuggestions.set(documentId, suggestions);
    this.callbacks.onTaskSuggested.forEach(callback => callback(suggestions));

    return suggestions;
  }

  /**
   * Analyze section content for potential tasks
   */
  private analyzeSectionForTasks(
    documentId: string,
    sectionId: string,
    content: any
  ): TaskSuggestion[] {
    const suggestions: TaskSuggestion[] = [];
    const text = this.contentToText(content);

    // Look for action items patterns
    const actionPatterns = [
      /(?:TODO|FIXME|HACK|NOTE):\s*(.+)/gi,
      /(?:Action item|Action|Task):\s*(.+)/gi,
      /(?:Need to|Must|Should|Will)\s+([^.!?]+)/gi,
      /(?:Implement|Create|Build|Develop|Design)\s+([^.!?]+)/gi,
      /(?:Review|Test|Validate|Verify)\s+([^.!?]+)/gi
    ];

    actionPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const title = match[1].trim();
        if (title.length > 10 && title.length < 100) {
          suggestions.push({
            id: this.generateId(),
            title: this.capitalizeFirst(title),
            description: `Extracted from ${sectionId}`,
            priority: this.determinePriority(title),
            estimatedHours: this.estimateHours(title),
            context: {
              documentId,
              sectionId,
              extractedFrom: match[0]
            }
          });
        }
      }
    });

    // Look for acceptance criteria patterns
    const criteriaPattern = /(?:Given|When|Then|And)\s+([^.!?]+)/gi;
    let match;
    while ((match = criteriaPattern.exec(text)) !== null) {
      const criteria = match[1].trim();
      if (criteria.length > 15) {
        suggestions.push({
          id: this.generateId(),
          title: `Implement: ${this.capitalizeFirst(criteria)}`,
          description: `Acceptance criteria from ${sectionId}`,
          priority: 'medium',
          context: {
            documentId,
            sectionId,
            extractedFrom: match[0]
          }
        });
      }
    }

    return suggestions;
  }

  /**
   * Create tasks from suggestions
   */
  async createTasksFromSuggestions(
    suggestions: TaskSuggestion[],
    boardId: string,
    userId: string
  ): Promise<LinkedTask[]> {
    const createdTasks: LinkedTask[] = [];

    for (const suggestion of suggestions) {
      // In a real implementation, this would call the task API
      const task: LinkedTask = {
        id: this.generateId(),
        title: suggestion.title,
        description: suggestion.description,
        status: 'todo',
        priority: suggestion.priority,
        assignee: suggestion.suggestedAssignee,
        boardId,
        projectId: 'default' // Would be determined from context
      };

      createdTasks.push(task);

      // Create the link
      this.linkTask(
        suggestion.context.documentId,
        suggestion.context.sectionId,
        0, // Position would be calculated
        task.id,
        'reference',
        true,
        userId
      );
    }

    return createdTasks;
  }

  /**
   * Set up bidirectional sync between document and task
   */
  setupTaskSync(
    documentId: string,
    taskId: string,
    syncFields: DocumentTaskSync['syncFields']
  ): DocumentTaskSync {
    const syncConfig: DocumentTaskSync = {
      documentId,
      taskId,
      syncFields,
      lastSynced: new Date().toISOString()
    };

    const syncId = `${documentId}_${taskId}`;
    this.syncConfigs.set(syncId, syncConfig);

    return syncConfig;
  }

  /**
   * Sync task data with document
   */
  syncTaskWithDocument(
    documentId: string,
    taskId: string,
    taskData: Partial<LinkedTask>,
    documentData: Record<string, any>
  ): SyncConflict[] {
    const syncId = `${documentId}_${taskId}`;
    const syncConfig = this.syncConfigs.get(syncId);
    
    if (!syncConfig) {
      throw new Error('Sync configuration not found');
    }

    const conflicts: SyncConflict[] = [];

    for (const field of syncConfig.syncFields) {
      const taskValue = taskData[field as keyof LinkedTask];
      const docValue = documentData[field];

      if (taskValue !== undefined && docValue !== undefined && taskValue !== docValue) {
        const conflict: SyncConflict = {
          field,
          documentValue: docValue,
          taskValue
        };
        conflicts.push(conflict);
        this.callbacks.onSyncConflict.forEach(callback => callback(conflict, syncId));
      }
    }

    if (conflicts.length > 0) {
      syncConfig.conflicts = conflicts;
    } else {
      syncConfig.lastSynced = new Date().toISOString();
      delete syncConfig.conflicts;
    }

    return conflicts;
  }

  /**
   * Resolve sync conflict
   */
  resolveSyncConflict(
    syncId: string,
    field: string,
    resolvedValue: any,
    resolvedBy: string
  ): boolean {
    const syncConfig = this.syncConfigs.get(syncId);
    if (!syncConfig?.conflicts) {
      return false;
    }

    const conflict = syncConfig.conflicts.find(c => c.field === field);
    if (!conflict) {
      return false;
    }

    conflict.resolvedValue = resolvedValue;
    conflict.resolvedBy = resolvedBy;
    conflict.resolvedAt = new Date().toISOString();

    // Remove resolved conflicts
    syncConfig.conflicts = syncConfig.conflicts.filter(c => !c.resolvedAt);
    if (syncConfig.conflicts.length === 0) {
      delete syncConfig.conflicts;
      syncConfig.lastSynced = new Date().toISOString();
    }

    return true;
  }

  /**
   * Get task suggestions for a document
   */
  getTaskSuggestions(documentId: string): TaskSuggestion[] {
    return this.taskSuggestions.get(documentId) || [];
  }

  /**
   * Utility methods
   */
  private contentToText(content: any): string {
    if (typeof content === 'string') {
      return content;
    }
    if (typeof content === 'object') {
      return JSON.stringify(content);
    }
    return String(content);
  }

  private capitalizeFirst(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  private determinePriority(text: string): 'low' | 'medium' | 'high' {
    const highPriorityWords = ['urgent', 'critical', 'important', 'asap', 'immediately'];
    const lowPriorityWords = ['nice to have', 'optional', 'future', 'eventually'];
    
    const lowerText = text.toLowerCase();
    
    if (highPriorityWords.some(word => lowerText.includes(word))) {
      return 'high';
    }
    if (lowPriorityWords.some(word => lowerText.includes(word))) {
      return 'low';
    }
    return 'medium';
  }

  private estimateHours(text: string): number | undefined {
    // Simple estimation based on complexity indicators
    const complexityWords = ['implement', 'build', 'create', 'develop', 'design'];
    const simpleWords = ['update', 'fix', 'change', 'modify'];
    
    const lowerText = text.toLowerCase();
    
    if (complexityWords.some(word => lowerText.includes(word))) {
      return 8; // Full day
    }
    if (simpleWords.some(word => lowerText.includes(word))) {
      return 2; // Couple hours
    }
    return 4; // Half day default
  }

  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Event listeners
   */
  onTaskLinked(callback: (link: TaskLink) => void): void {
    this.callbacks.onTaskLinked.push(callback);
  }

  onTaskUnlinked(callback: (linkId: string) => void): void {
    this.callbacks.onTaskUnlinked.push(callback);
  }

  onTaskSuggested(callback: (suggestions: TaskSuggestion[]) => void): void {
    this.callbacks.onTaskSuggested.push(callback);
  }

  onSyncConflict(callback: (conflict: SyncConflict, syncId: string) => void): void {
    this.callbacks.onSyncConflict.push(callback);
  }
}

export const taskLinking = new TaskLinking();