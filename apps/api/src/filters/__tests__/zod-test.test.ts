import { describe, it, expect } from 'vitest';
import { z } from 'zod';

describe('Zod Test', () => {
  it('should validate with Zod', () => {
    const schema = z.object({
      name: z.string(),
    });
    
    const result = schema.safeParse({ name: 'test' });
    expect(result.success).toBe(true);
  });
});
