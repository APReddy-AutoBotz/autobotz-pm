import { describe, it, expect } from 'vitest';
import type { UserRole } from '@autobotz-pm/types';
import { 
  requireAuth, 
  requireOrgAccess, 
  requireAdmin, 
  requireMember,
  requireRole,
  requireSelfAccess,
  requireAuthAndOrg
} from '../middleware.js';

describe('Middleware Exports', () => {
  it('should export all middleware functions', () => {
    expect(typeof requireAuth).toBe('function');
    expect(typeof requireOrgAccess).toBe('function');
    expect(typeof requireAdmin).toBe('function');
    expect(typeof requireMember).toBe('function');
    expect(typeof requireRole).toBe('function');
    expect(typeof requireSelfAccess).toBe('function');
    expect(typeof requireAuthAndOrg).toBe('function');
  });

  it('should have correct function signatures', () => {
    // requireAuth should accept 3 parameters
    expect(requireAuth.length).toBe(3);
    
    // requireOrgAccess should accept 3 parameters
    expect(requireOrgAccess.length).toBe(3);
    
    // requireAdmin should accept 3 parameters
    expect(requireAdmin.length).toBe(3);
    
    // requireMember should accept 3 parameters
    expect(requireMember.length).toBe(3);
    
    // requireRole should be a factory function
    expect(typeof requireRole).toBe('function');
    
    // requireSelfAccess should accept 3 parameters
    expect(requireSelfAccess.length).toBe(3);
    
    // requireAuthAndOrg should accept 3 parameters
    expect(requireAuthAndOrg.length).toBe(3);
  });

  it('should create middleware from requireRole factory', () => {
    const middleware = requireRole(UserRole.ADMIN, UserRole.MEMBER);
    expect(typeof middleware).toBe('function');
    expect(middleware.length).toBe(3);
  });
});
