import { describe, it, expect } from 'vitest';
import { validateGeneratedDoc } from '../docSchemas';

describe('Simple test', () => {
  it('should pass', () => {
    expect(1 + 1).toBe(2);
  });

  it('should import docSchemas', () => {
    expect(validateGeneratedDoc).toBeDefined();
  });
});