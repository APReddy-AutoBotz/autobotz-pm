import { describe, it, expect } from 'vitest';
import { ApiTokenService } from '../service.js';

describe('ApiTokenService - Simple Test', () => {
  it('should create service instance', () => {
    const mockPrisma = {} as any;
    const service = new ApiTokenService(mockPrisma);
    expect(service).toBeDefined();
  });

  it('should have hasPermission method', () => {
    const mockPrisma = {} as any;
    const service = new ApiTokenService(mockPrisma);
    
    const result = service.hasPermission(['read:tasks'], 'read:tasks');
    expect(result).toBe(true);
    
    const result2 = service.hasPermission(['read:tasks'], 'write:tasks');
    expect(result2).toBe(false);
  });
});
