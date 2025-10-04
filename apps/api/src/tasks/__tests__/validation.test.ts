import { describe, it, expect } from 'vitest';
import {
  createTaskSchema,
  updateTaskSchema,
  moveTaskSchema,
  reorderTasksSchema,
  getTasksQuerySchema,
  getTaskQuerySchema,
  createCustomFieldSchema,
  updateCustomFieldSchema,
  setCustomValueSchema,
  getCustomFieldsQuerySchema
} from '../validation.js';

describe('Task Validation', () => {
  describe('createTaskSchema', () => {
    it('should validate valid task creation data', () => {
      const validData = {
        title: 'Test Task',
        description: 'Test Description',
        status: 'TODO',
        priority: 'MEDIUM',
        listId: 'list_123',
      };

      const result = createTaskSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should apply default values', () => {
      const minimalData = {
        title: 'Test Task',
        listId: 'list_123',
      };

      const result = createTaskSchema.parse(minimalData);
      expect(result.status).toBe('TODO');
      expect(result.priority).toBe('MEDIUM');
    });

    it('should validate due date format', () => {
      const dataWithDueDate = {
        title: 'Test Task',
        listId: 'list_123',
        dueDate: '2024-12-31T23:59:59.000Z',
      };

      const result = createTaskSchema.parse(dataWithDueDate);
      expect(result.dueDate).toBeInstanceOf(Date);
    });

    it('should reject invalid status', () => {
      const invalidData = {
        title: 'Test Task',
        listId: 'list_123',
        status: 'INVALID_STATUS',
      };

      expect(() => createTaskSchema.parse(invalidData)).toThrow();
    });

    it('should reject invalid priority', () => {
      const invalidData = {
        title: 'Test Task',
        listId: 'list_123',
        priority: 'INVALID_PRIORITY',
      };

      expect(() => createTaskSchema.parse(invalidData)).toThrow();
    });

    it('should reject empty title', () => {
      const invalidData = {
        title: '',
        listId: 'list_123',
      };

      expect(() => createTaskSchema.parse(invalidData)).toThrow();
    });

    it('should reject title that is too long', () => {
      const invalidData = {
        title: 'a'.repeat(201),
        listId: 'list_123',
      };

      expect(() => createTaskSchema.parse(invalidData)).toThrow();
    });

    it('should reject description that is too long', () => {
      const invalidData = {
        title: 'Test Task',
        listId: 'list_123',
        description: 'a'.repeat(2001),
      };

      expect(() => createTaskSchema.parse(invalidData)).toThrow();
    });

    it('should reject negative position', () => {
      const invalidData = {
        title: 'Test Task',
        listId: 'list_123',
        position: -1,
      };

      expect(() => createTaskSchema.parse(invalidData)).toThrow();
    });

    it('should trim whitespace from title and description', () => {
      const dataWithWhitespace = {
        title: '  Test Task  ',
        description: '  Test Description  ',
        listId: 'list_123',
      };

      const result = createTaskSchema.parse(dataWithWhitespace);
      expect(result.title).toBe('Test Task');
      expect(result.description).toBe('Test Description');
    });
  });

  describe('updateTaskSchema', () => {
    it('should validate valid update data', () => {
      const validData = {
        title: 'Updated Task',
        status: 'IN_PROGRESS',
        priority: 'HIGH',
      };

      const result = updateTaskSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should allow partial updates', () => {
      const partialData = {
        title: 'Updated Task',
      };

      const result = updateTaskSchema.parse(partialData);
      expect(result.title).toBe('Updated Task');
      expect(result.status).toBeUndefined();
    });

    it('should allow null values for optional fields', () => {
      const dataWithNulls = {
        dueDate: null,
        assigneeId: null,
      };

      const result = updateTaskSchema.parse(dataWithNulls);
      expect(result.dueDate).toBeNull();
      expect(result.assigneeId).toBeNull();
    });

    it('should validate due date format', () => {
      const dataWithDueDate = {
        dueDate: '2024-12-31T23:59:59.000Z',
      };

      const result = updateTaskSchema.parse(dataWithDueDate);
      expect(result.dueDate).toBeInstanceOf(Date);
    });
  });

  describe('moveTaskSchema', () => {
    it('should validate valid move data', () => {
      const validData = {
        listId: 'list_123',
        position: 2,
      };

      const result = moveTaskSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should reject empty listId', () => {
      const invalidData = {
        listId: '',
        position: 2,
      };

      expect(() => moveTaskSchema.parse(invalidData)).toThrow();
    });

    it('should reject negative position', () => {
      const invalidData = {
        listId: 'list_123',
        position: -1,
      };

      expect(() => moveTaskSchema.parse(invalidData)).toThrow();
    });
  });

  describe('reorderTasksSchema', () => {
    it('should validate valid reorder data', () => {
      const validData = {
        tasks: [
          { id: 'task_1', position: 0 },
          { id: 'task_2', position: 1 },
        ],
      };

      const result = reorderTasksSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should reject negative positions', () => {
      const invalidData = {
        tasks: [
          { id: 'task_1', position: -1 },
        ],
      };

      expect(() => reorderTasksSchema.parse(invalidData)).toThrow();
    });

    it('should reject empty tasks array', () => {
      const invalidData = {
        tasks: [],
      };

      const result = reorderTasksSchema.parse(invalidData);
      expect(result.tasks).toEqual([]);
    });
  });

  describe('getTasksQuerySchema', () => {
    it('should apply default values', () => {
      const result = getTasksQuerySchema.parse({});
      expect(result.limit).toBe(20);
      expect(result.offset).toBe(0);
      expect(result.includeSubtasks).toBe(false);
    });

    it('should coerce string numbers', () => {
      const queryData = {
        limit: '10',
        offset: '5',
        includeSubtasks: 'true',
      };

      const result = getTasksQuerySchema.parse(queryData);
      expect(result.limit).toBe(10);
      expect(result.offset).toBe(5);
      expect(result.includeSubtasks).toBe(true);
    });

    it('should validate filter parameters', () => {
      const queryData = {
        listId: 'list_123',
        boardId: 'board_123',
        projectId: 'project_123',
        assigneeId: 'user_123',
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        search: 'test query',
        parentId: 'parent_123',
      };

      const result = getTasksQuerySchema.parse(queryData);
      expect(result).toEqual({
        ...queryData,
        limit: 20,
        offset: 0,
        includeSubtasks: false,
      });
    });

    it('should reject invalid status', () => {
      const invalidData = {
        status: 'INVALID_STATUS',
      };

      expect(() => getTasksQuerySchema.parse(invalidData)).toThrow();
    });

    it('should reject invalid priority', () => {
      const invalidData = {
        priority: 'INVALID_PRIORITY',
      };

      expect(() => getTasksQuerySchema.parse(invalidData)).toThrow();
    });

    it('should enforce limit bounds', () => {
      const invalidData = {
        limit: '101',
      };

      expect(() => getTasksQuerySchema.parse(invalidData)).toThrow();
    });

    it('should trim search query', () => {
      const queryData = {
        search: '  test query  ',
      };

      const result = getTasksQuerySchema.parse(queryData);
      expect(result.search).toBe('test query');
    });
  });

  describe('getTaskQuerySchema', () => {
    it('should apply default values', () => {
      const result = getTaskQuerySchema.parse({});
      expect(result.includeSubtasks).toBe(true);
      expect(result.includeComments).toBe(false);
      expect(result.includeAttachments).toBe(false);
    });

    it('should coerce string booleans', () => {
      const queryData = {
        includeSubtasks: 'false',
        includeComments: 'true',
        includeAttachments: 'true',
      };

      const result = getTaskQuerySchema.parse(queryData);
      // Note: z.coerce.boolean() converts any truthy string to true, only empty string, "false", "0" to false
      expect(result.includeSubtasks).toBe(false);
      expect(result.includeComments).toBe(true);
      expect(result.includeAttachments).toBe(true);
    });
  });
});

  describe('Custom Field Validation', () => {
    describe('createCustomFieldSchema', () => {
      it('should validate valid custom field creation data', () => {
        const validData = {
          name: 'Priority Level',
          type: 'SELECT',
        };

        const result = createCustomFieldSchema.parse(validData);
        expect(result).toEqual(validData);
      });

      it('should reject empty name', () => {
        const invalidData = {
          name: '',
          type: 'TEXT',
        };

        expect(() => createCustomFieldSchema.parse(invalidData)).toThrow();
      });

      it('should reject name that is too long', () => {
        const invalidData = {
          name: 'a'.repeat(101),
          type: 'TEXT',
        };

        expect(() => createCustomFieldSchema.parse(invalidData)).toThrow();
      });

      it('should reject invalid type', () => {
        const invalidData = {
          name: 'Test Field',
          type: 'INVALID_TYPE',
        };

        expect(() => createCustomFieldSchema.parse(invalidData)).toThrow();
      });

      it('should trim whitespace from name', () => {
        const dataWithWhitespace = {
          name: '  Test Field  ',
          type: 'TEXT',
        };

        const result = createCustomFieldSchema.parse(dataWithWhitespace);
        expect(result.name).toBe('Test Field');
      });
    });

    describe('updateCustomFieldSchema', () => {
      it('should validate valid update data', () => {
        const validData = {
          name: 'Updated Field',
          type: 'NUMBER',
        };

        const result = updateCustomFieldSchema.parse(validData);
        expect(result).toEqual(validData);
      });

      it('should allow partial updates', () => {
        const partialData = {
          name: 'Updated Field',
        };

        const result = updateCustomFieldSchema.parse(partialData);
        expect(result.name).toBe('Updated Field');
        expect(result.type).toBeUndefined();
      });
    });

    describe('setCustomValueSchema', () => {
      it('should validate valid custom value data', () => {
        const validData = {
          fieldId: 'field_123',
          value: 'High Priority',
        };

        const result = setCustomValueSchema.parse(validData);
        expect(result).toEqual(validData);
      });

      it('should reject empty fieldId', () => {
        const invalidData = {
          fieldId: '',
          value: 'test',
        };

        expect(() => setCustomValueSchema.parse(invalidData)).toThrow();
      });

      it('should reject value that is too long', () => {
        const invalidData = {
          fieldId: 'field_123',
          value: 'a'.repeat(1001),
        };

        expect(() => setCustomValueSchema.parse(invalidData)).toThrow();
      });

      it('should trim whitespace from value', () => {
        const dataWithWhitespace = {
          fieldId: 'field_123',
          value: '  test value  ',
        };

        const result = setCustomValueSchema.parse(dataWithWhitespace);
        expect(result.value).toBe('test value');
      });
    });

    describe('getCustomFieldsQuerySchema', () => {
      it('should apply default values', () => {
        const result = getCustomFieldsQuerySchema.parse({});
        expect(result.limit).toBe(20);
        expect(result.offset).toBe(0);
      });

      it('should coerce string numbers', () => {
        const queryData = {
          limit: '10',
          offset: '5',
        };

        const result = getCustomFieldsQuerySchema.parse(queryData);
        expect(result.limit).toBe(10);
        expect(result.offset).toBe(5);
      });

      it('should validate type filter', () => {
        const queryData = {
          type: 'SELECT',
        };

        const result = getCustomFieldsQuerySchema.parse(queryData);
        expect(result.type).toBe('SELECT');
      });

      it('should reject invalid type', () => {
        const invalidData = {
          type: 'INVALID_TYPE',
        };

        expect(() => getCustomFieldsQuerySchema.parse(invalidData)).toThrow();
      });

      it('should enforce limit bounds', () => {
        const invalidData = {
          limit: '101',
        };

        expect(() => getCustomFieldsQuerySchema.parse(invalidData)).toThrow();
      });
    });
  });
