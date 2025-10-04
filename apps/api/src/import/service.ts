import { PrismaClient } from '@prisma/client';

export interface ImportOptions {
  format: 'csv' | 'trello-json' | 'jira-json';
  preview?: boolean;
  fieldMapping?: Record<string, string>;
  createMissingProjects?: boolean;
  createMissingBoards?: boolean;
  createMissingLists?: boolean;
  skipInvalidRows?: boolean;
  validateOnly?: boolean;
  batchSize?: number;
  timeout?: number;
}

export interface ImportResult {
  success: boolean;
  imported: {
    projects: number;
    boards: number;
    lists: number;
    tasks: number;
    comments: number;
  };
  errors: Array<{
    row?: number;
    field?: string;
    message: string;
    data?: any;
    severity: 'error' | 'warning';
  }>;
  warnings: Array<{
    row?: number;
    field?: string;
    message: string;
    data?: any;
  }>;
  preview?: any[];
  validationSummary?: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    skippedRows: number;
  };
  processingTime?: number;
  estimatedTime?: number;
}

export interface TrelloBoard {
  id: string;
  name: string;
  desc?: string;
  lists: TrelloList[];
  cards: TrelloCard[];
}

export interface TrelloList {
  id: string;
  name: string;
  pos: number;
  closed: boolean;
}

export interface TrelloCard {
  id: string;
  name: string;
  desc?: string;
  due?: string;
  idList: string;
  pos: number;
  closed: boolean;
  labels?: Array<{ name: string; color: string }>;
  checklists?: Array<{
    name: string;
    checkItems: Array<{ name: string; state: 'complete' | 'incomplete' }>;
  }>;
}

export interface JiraIssue {
  id: string;
  key: string;
  fields: {
    summary: string;
    description?: string;
    status: { name: string };
    priority?: { name: string };
    assignee?: { displayName: string; emailAddress: string };
    reporter?: { displayName: string; emailAddress: string };
    created: string;
    updated: string;
    duedate?: string;
    project: { key: string; name: string };
    issuetype: { name: string };
    parent?: { key: string; fields: { summary: string } };
    subtasks?: Array<{ key: string; fields: { summary: string; status: { name: string } } }>;
    labels?: string[];
    components?: Array<{ name: string }>;
    fixVersions?: Array<{ name: string }>;
    customfield_10000?: string; // Epic Link
  };
}

export interface JiraExport {
  issues: JiraIssue[];
  projects?: Array<{ key: string; name: string }>;
}

export class ImportService {
  constructor(private prisma: PrismaClient) {}

  async importData(orgId: string, userId: string, data: string, options: ImportOptions): Promise<ImportResult> {
    const startTime = Date.now();
    const result: ImportResult = {
      success: false,
      imported: {
        projects: 0,
        boards: 0,
        lists: 0,
        tasks: 0,
        comments: 0
      },
      errors: [],
      warnings: [],
      validationSummary: {
        totalRows: 0,
        validRows: 0,
        invalidRows: 0,
        skippedRows: 0
      }
    };

    try {
      // Set timeout for large imports
      const timeout = options.timeout || 300000; // 5 minutes default
      const timeoutPromise = new Promise<ImportResult>((_, reject) => {
        setTimeout(() => reject(new Error('Import timeout exceeded')), timeout);
      });

      const importPromise = this.performImport(orgId, userId, data, options, result);
      const finalResult = await Promise.race([importPromise, timeoutPromise]);
      
      finalResult.processingTime = Date.now() - startTime;
      return finalResult;
    } catch (error) {
      result.errors.push({
        message: `Import failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        severity: 'error'
      });
      result.processingTime = Date.now() - startTime;
      return result;
    }
  }

  private async performImport(orgId: string, userId: string, data: string, options: ImportOptions, result: ImportResult): Promise<ImportResult> {
    if (options.format === 'csv') {
      return await this.importCSV(orgId, userId, data, options, result);
    } else if (options.format === 'trello-json') {
      return await this.importTrelloJSON(orgId, userId, data, options, result);
    } else if (options.format === 'jira-json') {
      return await this.importJiraJSON(orgId, userId, data, options, result);
    } else {
      result.errors.push({
        message: `Unsupported import format: ${options.format}`,
        severity: 'error'
      });
      return result;
    }
  }

  private async importCSV(orgId: string, userId: string, csvData: string, options: ImportOptions, result: ImportResult): Promise<ImportResult> {
    const lines = csvData.trim().split('\n');
    if (lines.length < 2) {
      result.errors.push({ 
        message: 'CSV must have at least a header row and one data row',
        severity: 'error'
      });
      return result;
    }

    const headers = this.parseCSVLine(lines[0]);
    const fieldMapping = options.fieldMapping || this.getDefaultFieldMapping(headers);

    // Enhanced validation
    const validationResult = this.validateCSVStructure(headers, fieldMapping, lines.length - 1);
    if (!validationResult.isValid) {
      result.errors.push(...validationResult.errors);
      if (validationResult.errors.some(e => e.severity === 'error')) {
        return result;
      }
    }

    result.warnings.push(...validationResult.warnings);
    result.validationSummary!.totalRows = lines.length - 1;

    const tasks = [];
    const batchSize = options.batchSize || 100;
    
    for (let i = 1; i < lines.length; i++) {
      try {
        const values = this.parseCSVLine(lines[i]);
        
        // Enhanced row validation
        const rowValidation = this.validateCSVRow(values, headers, fieldMapping, i + 1);
        if (!rowValidation.isValid) {
          result.errors.push(...rowValidation.errors);
          result.warnings.push(...rowValidation.warnings);
          
          if (options.skipInvalidRows && rowValidation.errors.some(e => e.severity === 'error')) {
            result.validationSummary!.skippedRows++;
            continue;
          } else if (rowValidation.errors.some(e => e.severity === 'error')) {
            result.validationSummary!.invalidRows++;
            continue;
          }
        }

        const task: any = {};
        headers.forEach((header, index) => {
          const mappedField = fieldMapping[header];
          if (mappedField) {
            const rawValue = values[index]?.trim() || null;
            task[mappedField] = this.transformFieldValue(mappedField, rawValue);
          }
        });

        // Additional task validation
        const taskValidation = this.validateTaskData(task, i + 1);
        if (!taskValidation.isValid) {
          result.errors.push(...taskValidation.errors);
          result.warnings.push(...taskValidation.warnings);
          
          if (options.skipInvalidRows && taskValidation.errors.some(e => e.severity === 'error')) {
            result.validationSummary!.skippedRows++;
            continue;
          }
        }

        tasks.push(task);
        result.validationSummary!.validRows++;

        // Process in batches for large imports
        if (tasks.length >= batchSize && !options.preview) {
          await this.processBatch(orgId, userId, tasks.splice(0, batchSize), options, result);
        }
      } catch (error) {
        result.errors.push({
          row: i + 1,
          message: `Failed to parse row: ${error instanceof Error ? error.message : 'Unknown error'}`,
          severity: 'error'
        });
        result.validationSummary!.invalidRows++;
      }
    }

    if (options.preview) {
      result.preview = tasks.slice(0, 10);
      result.success = true;
      result.estimatedTime = Math.ceil(tasks.length / 50) * 1000; // Rough estimate
      return result;
    }

    if (options.validateOnly) {
      result.success = result.errors.filter(e => e.severity === 'error').length === 0;
      return result;
    }

    // Process remaining tasks
    if (tasks.length > 0) {
      await this.processBatch(orgId, userId, tasks, options, result);
    }

    result.success = result.errors.filter(e => e.severity === 'error').length === 0 || result.imported.tasks > 0;
    return result;
  }

  private async importTrelloJSON(orgId: string, userId: string, jsonData: string, options: ImportOptions, result: ImportResult): Promise<ImportResult> {
    let trelloData: TrelloBoard;
    
    try {
      trelloData = JSON.parse(jsonData);
    } catch (error) {
      result.errors.push({
        message: 'Invalid JSON format'
      });
      return result;
    }

    if (!trelloData.name || !trelloData.lists || !trelloData.cards) {
      result.errors.push({
        message: 'Invalid Trello export format. Expected board with name, lists, and cards.'
      });
      return result;
    }

    if (options.preview) {
      result.preview = {
        boardName: trelloData.name,
        listsCount: trelloData.lists.length,
        cardsCount: trelloData.cards.length,
        lists: trelloData.lists.slice(0, 5).map(list => ({ name: list.name, id: list.id })),
        cards: trelloData.cards.slice(0, 10).map(card => ({ 
          name: card.name, 
          listName: trelloData.lists.find(l => l.id === card.idList)?.name 
        }))
      };
      result.success = true;
      return result;
    }

    return await this.importTrelloBoard(orgId, userId, trelloData, options, result);
  }

  private async importTrelloBoard(orgId: string, userId: string, trelloData: TrelloBoard, options: ImportOptions, result: ImportResult): Promise<ImportResult> {
    try {
      // Create or find project
      let project = await this.prisma.project.findFirst({
        where: { name: trelloData.name, orgId }
      });

      if (!project && options.createMissingProjects) {
        project = await this.prisma.project.create({
          data: {
            name: trelloData.name,
            description: trelloData.desc || null,
            orgId
          }
        });
        result.imported.projects++;
      } else if (!project) {
        result.errors.push({
          message: `Project "${trelloData.name}" not found and createMissingProjects is false`
        });
        return result;
      }

      // Create board
      const board = await this.prisma.board.create({
        data: {
          name: `${trelloData.name} (Imported)`,
          type: 'KANBAN',
          projectId: project!.id
        }
      });
      result.imported.boards++;

      // Create lists
      const listMapping: Record<string, string> = {};
      const sortedLists = trelloData.lists
        .filter(list => !list.closed)
        .sort((a, b) => a.pos - b.pos);

      for (const trelloList of sortedLists) {
        const list = await this.prisma.list.create({
          data: {
            name: trelloList.name,
            position: trelloList.pos,
            boardId: board.id
          }
        });
        listMapping[trelloList.id] = list.id;
        result.imported.lists++;
      }

      // Create tasks (cards)
      const sortedCards = trelloData.cards
        .filter(card => !card.closed && listMapping[card.idList])
        .sort((a, b) => a.pos - b.pos);

      for (const card of sortedCards) {
        const task = await this.prisma.task.create({
          data: {
            title: card.name,
            description: card.desc || null,
            status: 'TODO',
            priority: 'MEDIUM',
            dueDate: card.due ? new Date(card.due) : null,
            listId: listMapping[card.idList],
            position: card.pos
          }
        });
        result.imported.tasks++;

        // Import checklists as subtasks
        if (card.checklists) {
          for (const checklist of card.checklists) {
            for (const [index, checkItem] of checklist.checkItems.entries()) {
              await this.prisma.task.create({
                data: {
                  title: checkItem.name,
                  status: checkItem.state === 'complete' ? 'DONE' : 'TODO',
                  priority: 'MEDIUM',
                  listId: listMapping[card.idList],
                  parentId: task.id,
                  position: index
                }
              });
              result.imported.tasks++;
            }
          }
        }
      }

      result.success = true;
      return result;
    } catch (error) {
      result.errors.push({
        message: `Failed to import Trello board: ${error instanceof Error ? error.message : 'Unknown error'}`
      });
      return result;
    }
  }

  private async importTasks(orgId: string, userId: string, tasks: any[], options: ImportOptions, result: ImportResult): Promise<ImportResult> {
    const projectMap = new Map<string, string>();
    const boardMap = new Map<string, string>();
    const listMap = new Map<string, string>();

    for (const [index, taskData] of tasks.entries()) {
      try {
        // Get or create project
        let projectId = projectMap.get(taskData.projectName);
        if (!projectId) {
          let project = await this.prisma.project.findFirst({
            where: { name: taskData.projectName, orgId }
          });

          if (!project && options.createMissingProjects) {
            project = await this.prisma.project.create({
              data: {
                name: taskData.projectName,
                orgId
              }
            });
            result.imported.projects++;
          } else if (!project) {
            result.errors.push({
              row: index + 2,
              message: `Project "${taskData.projectName}" not found`
            });
            continue;
          }

          projectId = project!.id;
          projectMap.set(taskData.projectName, projectId);
        }

        // Get or create board
        const boardName = taskData.boardName || 'Default Board';
        const boardKey = `${projectId}:${boardName}`;
        let boardId = boardMap.get(boardKey);
        if (!boardId) {
          let board = await this.prisma.board.findFirst({
            where: { name: boardName, projectId }
          });

          if (!board && options.createMissingBoards) {
            board = await this.prisma.board.create({
              data: {
                name: boardName,
                type: 'KANBAN',
                projectId
              }
            });
            result.imported.boards++;
          } else if (!board) {
            result.errors.push({
              row: index + 2,
              message: `Board "${boardName}" not found in project "${taskData.projectName}"`
            });
            continue;
          }

          boardId = board!.id;
          boardMap.set(boardKey, boardId);
        }

        // Get or create list
        const listName = taskData.listName || 'To Do';
        const listKey = `${boardId}:${listName}`;
        let listId = listMap.get(listKey);
        if (!listId) {
          let list = await this.prisma.list.findFirst({
            where: { name: listName, boardId }
          });

          if (!list && options.createMissingLists) {
            const maxPosition = await this.prisma.list.findFirst({
              where: { boardId },
              orderBy: { position: 'desc' },
              select: { position: true }
            });

            list = await this.prisma.list.create({
              data: {
                name: listName,
                position: (maxPosition?.position || 0) + 1,
                boardId
              }
            });
            result.imported.lists++;
          } else if (!list) {
            result.errors.push({
              row: index + 2,
              message: `List "${listName}" not found in board "${boardName}"`
            });
            continue;
          }

          listId = list!.id;
          listMap.set(listKey, listId);
        }

        // Find assignee if specified
        let assigneeId = null;
        if (taskData.assigneeEmail) {
          const assignee = await this.prisma.user.findFirst({
            where: { email: taskData.assigneeEmail, orgId }
          });
          if (assignee) {
            assigneeId = assignee.id;
          } else {
            result.errors.push({
              row: index + 2,
              field: 'assigneeEmail',
              message: `User with email "${taskData.assigneeEmail}" not found`
            });
          }
        }

        // Get max position for task
        const maxPosition = await this.prisma.task.findFirst({
          where: { listId },
          orderBy: { position: 'desc' },
          select: { position: true }
        });

        // Create task
        await this.prisma.task.create({
          data: {
            title: taskData.title,
            description: taskData.description || null,
            status: this.mapStatus(taskData.status) || 'TODO',
            priority: this.mapPriority(taskData.priority) || 'MEDIUM',
            dueDate: taskData.dueDate ? new Date(taskData.dueDate) : null,
            assigneeId,
            listId,
            position: (maxPosition?.position || 0) + 1
          }
        });
        result.imported.tasks++;

      } catch (error) {
        result.errors.push({
          row: index + 2,
          message: `Failed to import task: ${error instanceof Error ? error.message : 'Unknown error'}`
        });
      }
    }

    result.success = result.errors.length === 0 || result.imported.tasks > 0;
    return result;
  }

  private parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    let i = 0;

    while (i < line.length) {
      const char = line[i];
      
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          // Escaped quote
          current += '"';
          i += 2;
        } else {
          // Toggle quote state
          inQuotes = !inQuotes;
          i++;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current);
        current = '';
        i++;
      } else {
        current += char;
        i++;
      }
    }
    
    result.push(current);
    return result;
  }

  private getDefaultFieldMapping(headers: string[]): Record<string, string> {
    const mapping: Record<string, string> = {};
    
    headers.forEach(header => {
      const lower = header.toLowerCase();
      if (lower.includes('title') || lower.includes('name')) {
        mapping[header] = 'title';
      } else if (lower.includes('description') || lower.includes('desc')) {
        mapping[header] = 'description';
      } else if (lower.includes('status')) {
        mapping[header] = 'status';
      } else if (lower.includes('priority')) {
        mapping[header] = 'priority';
      } else if (lower.includes('due') || lower.includes('date')) {
        mapping[header] = 'dueDate';
      } else if (lower.includes('assignee') || lower.includes('assigned')) {
        mapping[header] = 'assigneeEmail';
      } else if (lower.includes('project')) {
        mapping[header] = 'projectName';
      } else if (lower.includes('board')) {
        mapping[header] = 'boardName';
      } else if (lower.includes('list')) {
        mapping[header] = 'listName';
      }
    });

    return mapping;
  }

  private mapStatus(status: string): 'TODO' | 'IN_PROGRESS' | 'DONE' | 'BLOCKED' | null {
    if (!status) return null;
    
    const lower = status.toLowerCase();
    if (lower.includes('todo') || lower.includes('to do') || lower.includes('new')) {
      return 'TODO';
    } else if (lower.includes('progress') || lower.includes('doing') || lower.includes('active')) {
      return 'IN_PROGRESS';
    } else if (lower.includes('done') || lower.includes('complete') || lower.includes('finished')) {
      return 'DONE';
    } else if (lower.includes('block') || lower.includes('stuck')) {
      return 'BLOCKED';
    }
    
    return null;
  }

  private mapPriority(priority: string): 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' | null {
    if (!priority) return null;
    
    const lower = priority.toLowerCase();
    if (lower.includes('low')) {
      return 'LOW';
    } else if (lower.includes('medium') || lower.includes('normal')) {
      return 'MEDIUM';
    } else if (lower.includes('high')) {
      return 'HIGH';
    } else if (lower.includes('urgent') || lower.includes('critical')) {
      return 'URGENT';
    }
    
    return null;
  }

  private validateCSVStructure(headers: string[], fieldMapping: Record<string, string>, totalRows: number) {
    const errors: Array<{ message: string; severity: 'error' | 'warning' }> = [];
    const warnings: Array<{ message: string; severity: 'error' | 'warning' }> = [];

    // Check for required fields
    const requiredFields = ['title', 'projectName'];
    const missingFields = requiredFields.filter(field => 
      !Object.values(fieldMapping).includes(field) || 
      !headers.some(header => fieldMapping[header] === field)
    );

    if (missingFields.length > 0) {
      errors.push({
        message: `Missing required fields: ${missingFields.join(', ')}`,
        severity: 'error'
      });
    }

    // Check for duplicate headers
    const duplicateHeaders = headers.filter((header, index) => headers.indexOf(header) !== index);
    if (duplicateHeaders.length > 0) {
      warnings.push({
        message: `Duplicate headers found: ${duplicateHeaders.join(', ')}`,
        severity: 'warning'
      });
    }

    // Check for unmapped columns
    const unmappedHeaders = headers.filter(header => !fieldMapping[header]);
    if (unmappedHeaders.length > 0) {
      warnings.push({
        message: `Unmapped columns will be ignored: ${unmappedHeaders.join(', ')}`,
        severity: 'warning'
      });
    }

    // Warn about large imports
    if (totalRows > 1000) {
      warnings.push({
        message: `Large import detected (${totalRows} rows). Consider processing in smaller batches.`,
        severity: 'warning'
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  private validateCSVRow(values: string[], headers: string[], fieldMapping: Record<string, string>, rowNumber: number) {
    const errors: Array<{ row: number; field?: string; message: string; severity: 'error' | 'warning' }> = [];
    const warnings: Array<{ row: number; field?: string; message: string; severity: 'error' | 'warning' }> = [];

    // Check column count
    if (values.length !== headers.length) {
      errors.push({
        row: rowNumber,
        message: `Row has ${values.length} columns but header has ${headers.length}`,
        severity: 'error'
      });
      return { isValid: false, errors, warnings };
    }

    // Check required field values
    headers.forEach((header, index) => {
      const mappedField = fieldMapping[header];
      const value = values[index]?.trim();

      if (mappedField === 'title' && (!value || value.length === 0)) {
        errors.push({
          row: rowNumber,
          field: header,
          message: 'Task title is required',
          severity: 'error'
        });
      }

      if (mappedField === 'projectName' && (!value || value.length === 0)) {
        errors.push({
          row: rowNumber,
          field: header,
          message: 'Project name is required',
          severity: 'error'
        });
      }

      // Validate email format for assignee
      if (mappedField === 'assigneeEmail' && value && !this.isValidEmail(value)) {
        warnings.push({
          row: rowNumber,
          field: header,
          message: `Invalid email format: ${value}`,
          severity: 'warning'
        });
      }

      // Validate date format
      if (mappedField === 'dueDate' && value && !this.isValidDate(value)) {
        warnings.push({
          row: rowNumber,
          field: header,
          message: `Invalid date format: ${value}. Expected YYYY-MM-DD or MM/DD/YYYY`,
          severity: 'warning'
        });
      }
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  private validateTaskData(task: any, rowNumber: number) {
    const errors: Array<{ row: number; field?: string; message: string; severity: 'error' | 'warning' }> = [];
    const warnings: Array<{ row: number; field?: string; message: string; severity: 'error' | 'warning' }> = [];

    // Validate title length
    if (task.title && task.title.length > 255) {
      warnings.push({
        row: rowNumber,
        field: 'title',
        message: 'Task title is very long and may be truncated',
        severity: 'warning'
      });
    }

    // Validate description length
    if (task.description && task.description.length > 10000) {
      warnings.push({
        row: rowNumber,
        field: 'description',
        message: 'Task description is very long and may be truncated',
        severity: 'warning'
      });
    }

    // Validate status
    if (task.status && !this.mapStatus(task.status)) {
      warnings.push({
        row: rowNumber,
        field: 'status',
        message: `Unknown status "${task.status}". Will default to TODO`,
        severity: 'warning'
      });
    }

    // Validate priority
    if (task.priority && !this.mapPriority(task.priority)) {
      warnings.push({
        row: rowNumber,
        field: 'priority',
        message: `Unknown priority "${task.priority}". Will default to MEDIUM`,
        severity: 'warning'
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  private transformFieldValue(fieldName: string, value: string | null): any {
    if (!value) return null;

    switch (fieldName) {
      case 'dueDate':
        return this.parseDate(value);
      case 'status':
        return this.mapStatus(value) || 'TODO';
      case 'priority':
        return this.mapPriority(value) || 'MEDIUM';
      default:
        return value;
    }
  }

  private parseDate(dateString: string): Date | null {
    if (!dateString) return null;

    // Try different date formats
    const formats = [
      /^\d{4}-\d{2}-\d{2}$/, // YYYY-MM-DD
      /^\d{2}\/\d{2}\/\d{4}$/, // MM/DD/YYYY
      /^\d{2}-\d{2}-\d{4}$/, // MM-DD-YYYY
    ];

    for (const format of formats) {
      if (format.test(dateString)) {
        const date = new Date(dateString);
        if (!isNaN(date.getTime())) {
          return date;
        }
      }
    }

    return null;
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  private isValidDate(dateString: string): boolean {
    return this.parseDate(dateString) !== null;
  }

  private async processBatch(orgId: string, userId: string, tasks: any[], options: ImportOptions, result: ImportResult): Promise<void> {
    // This would be the actual import logic for a batch of tasks
    // For now, we'll use the existing importTasks method
    const batchResult = await this.importTasks(orgId, userId, tasks, options, {
      success: false,
      imported: { projects: 0, boards: 0, lists: 0, tasks: 0, comments: 0 },
      errors: [],
      warnings: []
    });

    // Merge results
    result.imported.projects += batchResult.imported.projects;
    result.imported.boards += batchResult.imported.boards;
    result.imported.lists += batchResult.imported.lists;
    result.imported.tasks += batchResult.imported.tasks;
    result.imported.comments += batchResult.imported.comments;
    result.errors.push(...batchResult.errors);
    if (batchResult.warnings) {
      result.warnings.push(...batchResult.warnings);
    }
  }

  async createImportJob(orgId: string, userId: string, data: string, options: ImportOptions): Promise<string> {
    // For now, we'll process imports synchronously
    // In a production system, this would create a background job
    const jobId = `import_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
    
    // Store job metadata (in a real system, this would go to a job queue)
    console.log(`Created import job ${jobId} for org ${orgId} by user ${userId}`);
    
    return jobId;
  }

  private async importJiraJSON(orgId: string, userId: string, jsonData: string, options: ImportOptions, result: ImportResult): Promise<ImportResult> {
    let jiraData: JiraExport;
    
    try {
      jiraData = JSON.parse(jsonData);
    } catch (error) {
      result.errors.push({
        message: 'Invalid JSON format',
        severity: 'error'
      });
      return result;
    }

    if (!jiraData.issues || !Array.isArray(jiraData.issues)) {
      result.errors.push({
        message: 'Invalid Jira export format. Expected issues array.',
        severity: 'error'
      });
      return result;
    }

    result.validationSummary!.totalRows = jiraData.issues.length;

    if (options.preview) {
      result.preview = {
        issuesCount: jiraData.issues.length,
        projects: [...new Set(jiraData.issues.map(issue => issue.fields.project.name))],
        issueTypes: [...new Set(jiraData.issues.map(issue => issue.fields.issuetype.name))],
        sampleIssues: jiraData.issues.slice(0, 10).map(issue => ({
          key: issue.key,
          summary: issue.fields.summary,
          status: issue.fields.status.name,
          project: issue.fields.project.name,
          issueType: issue.fields.issuetype.name
        }))
      };
      result.success = true;
      return result;
    }

    return await this.importJiraIssues(orgId, userId, jiraData, options, result);
  }

  private async importJiraIssues(orgId: string, userId: string, jiraData: JiraExport, options: ImportOptions, result: ImportResult): Promise<ImportResult> {
    try {
      const projectMap = new Map<string, string>();
      const boardMap = new Map<string, string>();
      const listMap = new Map<string, string>();
      const issueMap = new Map<string, string>(); // Jira key to task ID mapping

      // Group issues by project
      const issuesByProject = jiraData.issues.reduce((acc, issue) => {
        const projectKey = issue.fields.project.key;
        if (!acc[projectKey]) {
          acc[projectKey] = [];
        }
        acc[projectKey].push(issue);
        return acc;
      }, {} as Record<string, JiraIssue[]>);

      // Process each project
      for (const [projectKey, issues] of Object.entries(issuesByProject)) {
        const projectName = issues[0].fields.project.name;
        
        // Create or find project
        let projectId = projectMap.get(projectKey);
        if (!projectId) {
          let project = await this.prisma.project.findFirst({
            where: { name: projectName, orgId }
          });

          if (!project && options.createMissingProjects) {
            project = await this.prisma.project.create({
              data: {
                name: projectName,
                description: `Imported from Jira project ${projectKey}`,
                orgId
              }
            });
            result.imported.projects++;
          } else if (!project) {
            result.errors.push({
              message: `Project "${projectName}" not found and createMissingProjects is false`,
              severity: 'error'
            });
            continue;
          }

          projectId = project!.id;
          projectMap.set(projectKey, projectId);
        }

        // Create board for this project
        const boardName = `${projectName} (Jira Import)`;
        let boardId = boardMap.get(projectKey);
        if (!boardId) {
          const board = await this.prisma.board.create({
            data: {
              name: boardName,
              type: 'KANBAN',
              projectId
            }
          });
          boardId = board.id;
          boardMap.set(projectKey, boardId);
          result.imported.boards++;
        }

        // Create standard lists based on Jira statuses
        const statusLists = new Set(issues.map(issue => issue.fields.status.name));
        for (const statusName of statusLists) {
          const listKey = `${boardId}:${statusName}`;
          if (!listMap.has(listKey)) {
            const maxPosition = await this.prisma.list.findFirst({
              where: { boardId },
              orderBy: { position: 'desc' },
              select: { position: true }
            });

            const list = await this.prisma.list.create({
              data: {
                name: statusName,
                position: (maxPosition?.position || 0) + 1,
                boardId
              }
            });
            listMap.set(listKey, list.id);
            result.imported.lists++;
          }
        }

        // Import issues (excluding subtasks first)
        const mainIssues = issues.filter(issue => !issue.fields.parent);
        for (const issue of mainIssues) {
          try {
            const listKey = `${boardId}:${issue.fields.status.name}`;
            const listId = listMap.get(listKey);
            
            if (!listId) {
              result.errors.push({
                message: `List for status "${issue.fields.status.name}" not found`,
                severity: 'error'
              });
              continue;
            }

            // Find assignee
            let assigneeId = null;
            if (issue.fields.assignee?.emailAddress) {
              const assignee = await this.prisma.user.findFirst({
                where: { email: issue.fields.assignee.emailAddress, orgId }
              });
              if (assignee) {
                assigneeId = assignee.id;
              } else {
                result.warnings.push({
                  message: `User with email "${issue.fields.assignee.emailAddress}" not found for issue ${issue.key}`,
                  severity: 'warning'
                });
              }
            }

            const maxPosition = await this.prisma.task.findFirst({
              where: { listId },
              orderBy: { position: 'desc' },
              select: { position: true }
            });

            const task = await this.prisma.task.create({
              data: {
                title: issue.fields.summary,
                description: issue.fields.description || null,
                status: this.mapJiraStatus(issue.fields.status.name),
                priority: this.mapJiraPriority(issue.fields.priority?.name),
                dueDate: issue.fields.duedate ? new Date(issue.fields.duedate) : null,
                assigneeId,
                listId,
                position: (maxPosition?.position || 0) + 1
              }
            });

            issueMap.set(issue.key, task.id);
            result.imported.tasks++;
            result.validationSummary!.validRows++;

          } catch (error) {
            result.errors.push({
              message: `Failed to import issue ${issue.key}: ${error instanceof Error ? error.message : 'Unknown error'}`,
              severity: 'error'
            });
            result.validationSummary!.invalidRows++;
          }
        }

        // Import subtasks
        const subtasks = issues.filter(issue => issue.fields.parent);
        for (const subtask of subtasks) {
          try {
            const parentTaskId = issueMap.get(subtask.fields.parent!.key);
            if (!parentTaskId) {
              result.warnings.push({
                message: `Parent task ${subtask.fields.parent!.key} not found for subtask ${subtask.key}`,
                severity: 'warning'
              });
              continue;
            }

            const parentTask = await this.prisma.task.findUnique({
              where: { id: parentTaskId },
              select: { listId: true }
            });

            if (!parentTask) {
              result.warnings.push({
                message: `Parent task not found in database for subtask ${subtask.key}`,
                severity: 'warning'
              });
              continue;
            }

            let assigneeId = null;
            if (subtask.fields.assignee?.emailAddress) {
              const assignee = await this.prisma.user.findFirst({
                where: { email: subtask.fields.assignee.emailAddress, orgId }
              });
              if (assignee) {
                assigneeId = assignee.id;
              }
            }

            const maxPosition = await this.prisma.task.findFirst({
              where: { parentId: parentTaskId },
              orderBy: { position: 'desc' },
              select: { position: true }
            });

            await this.prisma.task.create({
              data: {
                title: subtask.fields.summary,
                description: subtask.fields.description || null,
                status: this.mapJiraStatus(subtask.fields.status.name),
                priority: this.mapJiraPriority(subtask.fields.priority?.name),
                assigneeId,
                listId: parentTask.listId,
                parentId: parentTaskId,
                position: (maxPosition?.position || 0) + 1
              }
            });

            result.imported.tasks++;
            result.validationSummary!.validRows++;

          } catch (error) {
            result.errors.push({
              message: `Failed to import subtask ${subtask.key}: ${error instanceof Error ? error.message : 'Unknown error'}`,
              severity: 'error'
            });
            result.validationSummary!.invalidRows++;
          }
        }
      }

      result.success = result.errors.filter(e => e.severity === 'error').length === 0 || result.imported.tasks > 0;
      return result;

    } catch (error) {
      result.errors.push({
        message: `Failed to import Jira data: ${error instanceof Error ? error.message : 'Unknown error'}`,
        severity: 'error'
      });
      return result;
    }
  }

  private mapJiraStatus(jiraStatus: string): 'TODO' | 'IN_PROGRESS' | 'DONE' | 'BLOCKED' {
    const lower = jiraStatus.toLowerCase();
    
    if (lower.includes('done') || lower.includes('closed') || lower.includes('resolved')) {
      return 'DONE';
    } else if (lower.includes('progress') || lower.includes('review') || lower.includes('testing')) {
      return 'IN_PROGRESS';
    } else if (lower.includes('block') || lower.includes('stuck') || lower.includes('impediment')) {
      return 'BLOCKED';
    } else {
      return 'TODO';
    }
  }

  private mapJiraPriority(jiraPriority?: string): 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' {
    if (!jiraPriority) return 'MEDIUM';
    
    const lower = jiraPriority.toLowerCase();
    
    if (lower.includes('blocker') || lower.includes('highest') || lower.includes('critical')) {
      return 'URGENT';
    } else if (lower.includes('high') || lower.includes('major')) {
      return 'HIGH';
    } else if (lower.includes('low') || lower.includes('minor') || lower.includes('trivial')) {
      return 'LOW';
    } else {
      return 'MEDIUM';
    }
  }

  async getImportJobStatus(jobId: string): Promise<{ status: string; progress?: number; error?: string; result?: ImportResult }> {
    // Mock implementation - in production this would check actual job status
    return {
      status: 'completed',
      progress: 100
    };
  }
}
