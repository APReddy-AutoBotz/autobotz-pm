import { describe, it, expect } from 'vitest';
import { 
  createProjectSchema,
  updateProjectSchema,
  createBoardSchema,
  updateBoardSchema,
  createListSchema,
  updateListSchema,
  reorderListsSchema,
  getProjectsQuerySchema,
  getBoardsQuerySchema,
  getListsQuerySchema
} from '../validation.js';

describe('Project Validation', () => {
  describe('createProjectSchema', () => {
    it('should validate valid project data', () => {
      const validData = { 
        name: 'Test Project',
        description: 'A test project description'
      };
      const result = createProjectSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should validate project without description', () => {
      const validData = { name: 'Test Project' };
      const result = createProjectSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should reject empty name', () => {
      expect(() => createProjectSchema.parse({ name: '' }))
        .toThrow();
    });

    it('should reject name that is too long', () => {
      const longName = 'a'.repeat(101);
      expect(() => createProjectSchema.parse({ name: longName }))
        .toThrow();
    });

    it('should reject description that is too long', () => {
      const longDescription = 'a'.repeat(501);
      expect(() => createProjectSchema.parse({ 
        name: 'Test',
        description: longDescription
      })).toThrow();
    });

    it('should trim whitespace from name and description', () => {
      const result = createProjectSchema.parse({ 
        name: '  Test Project  ',
        description: '  Test description  '
      });
      expect(result.name).toBe('Test Project');
      expect(result.description).toBe('Test description');
    });
  });

  describe('createBoardSchema', () => {
    it('should validate valid board data', () => {
      const validData = { 
        name: 'Test Board',
        type: 'KANBAN' as const
      };
      const result = createBoardSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should default type to KANBAN', () => {
      const data = { name: 'Test Board' };
      const result = createBoardSchema.parse(data);
      expect(result.type).toBe('KANBAN');
    });

    it('should accept LIST type', () => {
      const data = { name: 'Test Board', type: 'LIST' as const };
      const result = createBoardSchema.parse(data);
      expect(result.type).toBe('LIST');
    });

    it('should reject invalid type', () => {
      expect(() => createBoardSchema.parse({ 
        name: 'Test Board',
        type: 'INVALID'
      })).toThrow();
    });

    it('should reject empty name', () => {
      expect(() => createBoardSchema.parse({ name: '' }))
        .toThrow();
    });
  });

  describe('createListSchema', () => {
    it('should validate valid list data', () => {
      const validData = { 
        name: 'Test List',
        position: 0
      };
      const result = createListSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should validate list without position', () => {
      const data = { name: 'Test List' };
      const result = createListSchema.parse(data);
      expect(result.name).toBe('Test List');
      expect(result.position).toBeUndefined();
    });

    it('should reject negative position', () => {
      expect(() => createListSchema.parse({ 
        name: 'Test List',
        position: -1
      })).toThrow();
    });

    it('should reject empty name', () => {
      expect(() => createListSchema.parse({ name: '' }))
        .toThrow();
    });
  });

  describe('reorderListsSchema', () => {
    it('should validate valid reorder data', () => {
      const validData = {
        lists: [
          { id: 'list1', position: 0 },
          { id: 'list2', position: 1 },
          { id: 'list3', position: 2 }
        ]
      };
      const result = reorderListsSchema.parse(validData);
      expect(result).toEqual(validData);
    });

    it('should reject negative positions', () => {
      expect(() => reorderListsSchema.parse({
        lists: [
          { id: 'list1', position: -1 }
        ]
      })).toThrow();
    });

    it('should reject missing id', () => {
      expect(() => reorderListsSchema.parse({
        lists: [
          { position: 0 }
        ]
      })).toThrow();
    });
  });

  describe('getProjectsQuerySchema', () => {
    it('should apply defaults', () => {
      const result = getProjectsQuerySchema.parse({});
      expect(result).toEqual({
        limit: 20,
        offset: 0
      });
    });

    it('should validate query parameters', () => {
      const result = getProjectsQuerySchema.parse({
        limit: '10',
        offset: '5',
        search: 'test'
      });
      expect(result).toEqual({
        limit: 10,
        offset: 5,
        search: 'test'
      });
    });

    it('should reject invalid limit', () => {
      expect(() => getProjectsQuerySchema.parse({ limit: '0' }))
        .toThrow();
    });

    it('should reject limit over 100', () => {
      expect(() => getProjectsQuerySchema.parse({ limit: '101' }))
        .toThrow();
    });

    it('should trim search string', () => {
      const result = getProjectsQuerySchema.parse({ search: '  test  ' });
      expect(result.search).toBe('test');
    });
  });

  describe('getBoardsQuerySchema', () => {
    it('should apply defaults', () => {
      const result = getBoardsQuerySchema.parse({});
      expect(result).toEqual({
        limit: 20,
        offset: 0
      });
    });

    it('should validate type filter', () => {
      const result = getBoardsQuerySchema.parse({ type: 'KANBAN' });
      expect(result.type).toBe('KANBAN');
    });

    it('should reject invalid type', () => {
      expect(() => getBoardsQuerySchema.parse({ type: 'INVALID' }))
        .toThrow();
    });
  });

  describe('getListsQuerySchema', () => {
    it('should apply defaults', () => {
      const result = getListsQuerySchema.parse({});
      expect(result).toEqual({
        includeTaskCount: false
      });
    });

    it('should parse boolean values', () => {
      const result = getListsQuerySchema.parse({ includeTaskCount: 'true' });
      expect(result.includeTaskCount).toBe(true);
    });
  });
});
