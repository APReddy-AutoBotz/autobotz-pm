/**
 * Test to verify comment routes are properly structured
 */

import { describe, it, expect } from 'vitest';

describe('Comment Routes Structure', () => {
  it('should export a router', async () => {
    const routesModule = await import('../routes');
    expect(routesModule.default).toBeDefined();
    expect(typeof routesModule.default).toBe('function'); // Express router is a function
  });

  it('should have validation schemas', async () => {
    const validationModule = await import('../validation');
    expect(validationModule.createCommentSchema).toBeDefined();
    expect(validationModule.updateCommentSchema).toBeDefined();
    expect(validationModule.getCommentsQuerySchema).toBeDefined();
  });

  it('should have service functions', async () => {
    const serviceModule = await import('../service');
    expect(serviceModule.commentService).toBeDefined();
    expect(serviceModule.commentService.createComment).toBeDefined();
    expect(serviceModule.commentService.getComments).toBeDefined();
    expect(serviceModule.commentService.getComment).toBeDefined();
    expect(serviceModule.commentService.updateComment).toBeDefined();
    expect(serviceModule.commentService.deleteComment).toBeDefined();
    expect(serviceModule.commentService.getTaskComments).toBeDefined();
  });
});
