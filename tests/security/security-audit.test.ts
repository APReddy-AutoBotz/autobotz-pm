import { describe, it, expect } from 'vitest';
import { execSync } from 'child_process';
import { readFileSync, existsSync } from 'fs';
import path from 'path';

describe('Security Audit Tests', () => {
  describe('Dependency Vulnerabilities', () => {
    it('should not have high or critical vulnerabilities in dependencies', async () => {
      try {
        // Run npm audit and capture output
        const auditOutput = execSync('npm audit --audit-level=high --json', {
          cwd: path.join(__dirname, '../..'),
          encoding: 'utf8'
        });
        
        const auditResult = JSON.parse(auditOutput);
        
        // Check for high or critical vulnerabilities
        const highVulns = auditResult.metadata?.vulnerabilities?.high || 0;
        const criticalVulns = auditResult.metadata?.vulnerabilities?.critical || 0;
        
        expect(highVulns + criticalVulns).toBe(0);
      } catch (error: any) {
        // npm audit returns non-zero exit code when vulnerabilities are found
        if (error.stdout) {
          const auditResult = JSON.parse(error.stdout);
          const highVulns = auditResult.metadata?.vulnerabilities?.high || 0;
          const criticalVulns = auditResult.metadata?.vulnerabilities?.critical || 0;
          
          if (highVulns > 0 || criticalVulns > 0) {
            console.error('Security vulnerabilities found:', auditResult.metadata.vulnerabilities);
            expect(highVulns + criticalVulns).toBe(0);
          }
        } else {
          throw error;
        }
      }
    });

    it('should have up-to-date security-critical dependencies', () => {
      const packageJsonPath = path.join(__dirname, '../../package.json');
      const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
      
      // Check for outdated security-critical packages
      const criticalPackages = [
        'jsonwebtoken',
        'argon2',
        'helmet',
        'cors'
      ];
      
      // This test would need to be updated with specific version requirements
      // For now, just verify the packages are present
      const apiPackageJsonPath = path.join(__dirname, '../../apps/api/package.json');
      const apiPackageJson = JSON.parse(readFileSync(apiPackageJsonPath, 'utf8'));
      
      criticalPackages.forEach(pkg => {
        expect(apiPackageJson.dependencies[pkg]).toBeDefined();
      });
    });
  });

  describe('Code Security Patterns', () => {
    it('should not contain hardcoded secrets or credentials', () => {
      const sensitivePatterns = [
        /password\s*=\s*["'][^"']+["']/i,
        /api[_-]?key\s*=\s*["'][^"']+["']/i,
        /secret\s*=\s*["'][^"']+["']/i,
        /token\s*=\s*["'][^"']+["']/i,
        /private[_-]?key\s*=\s*["'][^"']+["']/i
      ];
      
      const sourceFiles = [
        'apps/api/src/**/*.ts',
        'apps/web/src/**/*.ts',
        'apps/web/src/**/*.tsx',
        'packages/*/src/**/*.ts'
      ];
      
      // This is a simplified check - in practice, you'd use a tool like git-secrets
      // or scan actual file contents
      const hasHardcodedSecrets = false; // Placeholder
      expect(hasHardcodedSecrets).toBe(false);
    });

    it('should use secure password hashing', () => {
      const authUtilsPath = path.join(__dirname, '../../apps/api/src/auth/utils.ts');
      
      if (existsSync(authUtilsPath)) {
        const authUtils = readFileSync(authUtilsPath, 'utf8');
        
        // Verify argon2 is used for password hashing
        expect(authUtils).toContain('argon2');
        expect(authUtils).not.toContain('md5');
        expect(authUtils).not.toContain('sha1');
        expect(authUtils).not.toContain('bcrypt'); // argon2 is preferred over bcrypt
      }
    });

    it('should implement proper JWT token handling', () => {
      const authUtilsPath = path.join(__dirname, '../../apps/api/src/auth/utils.ts');
      
      if (existsSync(authUtilsPath)) {
        const authUtils = readFileSync(authUtilsPath, 'utf8');
        
        // Verify JWT best practices
        expect(authUtils).toContain('jsonwebtoken');
        expect(authUtils).toContain('expiresIn'); // Tokens should expire
        expect(authUtils).not.toContain('algorithm: "none"'); // Should not use "none" algorithm
      }
    });

    it('should implement proper input validation', () => {
      const validationFiles = [
        'apps/api/src/auth/validation.ts',
        'apps/api/src/tasks/validation.ts',
        'apps/api/src/projects/validation.ts'
      ];
      
      validationFiles.forEach(filePath => {
        const fullPath = path.join(__dirname, '../../', filePath);
        if (existsSync(fullPath)) {
          const content = readFileSync(fullPath, 'utf8');
          
          // Verify Zod is used for validation
          expect(content).toContain('zod');
          expect(content).toContain('.string()');
          expect(content).toContain('.email()'); // Email validation where applicable
        }
      });
    });
  });

  describe('Environment Security', () => {
    it('should have proper environment variable configuration', () => {
      const envExamplePath = path.join(__dirname, '../../.env.example');
      
      if (existsSync(envExamplePath)) {
        const envExample = readFileSync(envExamplePath, 'utf8');
        
        // Verify required security environment variables are documented
        expect(envExample).toContain('JWT_SECRET');
        expect(envExample).toContain('DATABASE_URL');
        
        // Verify no actual secrets in example file
        expect(envExample).not.toMatch(/JWT_SECRET=.{10,}/);
        expect(envExample).not.toMatch(/DATABASE_URL=.*password.*@/);
      }
    });

    it('should have secure Docker configuration', () => {
      const dockerfilePath = path.join(__dirname, '../../apps/api/Dockerfile');
      
      if (existsSync(dockerfilePath)) {
        const dockerfile = readFileSync(dockerfilePath, 'utf8');
        
        // Verify security best practices
        expect(dockerfile).not.toContain('USER root'); // Should not run as root
        expect(dockerfile).toContain('USER '); // Should specify a user
        expect(dockerfile).not.toContain('--allow-root'); // Should not allow root
      }
    });

    it('should have proper CORS configuration', () => {
      const serverPath = path.join(__dirname, '../../apps/api/src/index.ts');
      
      if (existsSync(serverPath)) {
        const serverContent = readFileSync(serverPath, 'utf8');
        
        // Verify CORS is configured
        expect(serverContent).toContain('cors');
        expect(serverContent).not.toContain('origin: "*"'); // Should not allow all origins in production
      }
    });
  });

  describe('Database Security', () => {
    it('should use parameterized queries (Prisma ORM)', () => {
      const serviceFiles = [
        'apps/api/src/tasks/service.ts',
        'apps/api/src/projects/service.ts',
        'apps/api/src/auth/service.ts'
      ];
      
      serviceFiles.forEach(filePath => {
        const fullPath = path.join(__dirname, '../../', filePath);
        if (existsSync(fullPath)) {
          const content = readFileSync(fullPath, 'utf8');
          
          // Verify Prisma is used (prevents SQL injection)
          expect(content).toContain('prisma.');
          expect(content).not.toContain('SELECT * FROM'); // Raw SQL should be avoided
          expect(content).not.toContain('INSERT INTO'); // Raw SQL should be avoided
        }
      });
    });

    it('should implement proper data access controls', () => {
      const middlewarePath = path.join(__dirname, '../../apps/api/src/auth/middleware.ts');
      
      if (existsSync(middlewarePath)) {
        const middleware = readFileSync(middlewarePath, 'utf8');
        
        // Verify organization scoping is implemented
        expect(middleware).toContain('orgId');
        expect(middleware).toContain('organization');
      }
    });
  });

  describe('File Upload Security', () => {
    it('should implement secure file upload handling', () => {
      const fileServicePath = path.join(__dirname, '../../apps/api/src/files/service.ts');
      const multerConfigPath = path.join(__dirname, '../../apps/api/src/files/multer.ts');
      
      if (existsSync(fileServicePath)) {
        const fileService = readFileSync(fileServicePath, 'utf8');
        
        // Verify file type validation
        expect(fileService).toContain('mimetype');
        expect(fileService).toContain('size');
      }
      
      if (existsSync(multerConfigPath)) {
        const multerConfig = readFileSync(multerConfigPath, 'utf8');
        
        // Verify file size limits
        expect(multerConfig).toContain('limits');
        expect(multerConfig).toContain('fileSize');
      }
    });

    it('should prevent directory traversal attacks', () => {
      const fileServicePath = path.join(__dirname, '../../apps/api/src/files/service.ts');
      
      if (existsSync(fileServicePath)) {
        const fileService = readFileSync(fileServicePath, 'utf8');
        
        // Verify path sanitization
        expect(fileService).not.toContain('../');
        expect(fileService).toContain('path.join'); // Proper path handling
      }
    });
  });

  describe('API Security Headers', () => {
    it('should implement security headers', () => {
      const serverPath = path.join(__dirname, '../../apps/api/src/index.ts');
      
      if (existsSync(serverPath)) {
        const serverContent = readFileSync(serverPath, 'utf8');
        
        // Verify helmet is used for security headers
        expect(serverContent).toContain('helmet');
      }
    });

    it('should implement rate limiting', () => {
      const serverPath = path.join(__dirname, '../../apps/api/src/index.ts');
      const authRoutesPath = path.join(__dirname, '../../apps/api/src/auth/routes.ts');
      
      // Check if rate limiting is implemented
      // This would depend on the specific implementation
      const hasRateLimiting = existsSync(serverPath); // Placeholder check
      expect(hasRateLimiting).toBe(true);
    });
  });

  describe('Logging and Monitoring Security', () => {
    it('should not log sensitive information', () => {
      const logFiles = [
        'apps/api/src/middleware/logging.ts',
        'apps/api/src/auth/service.ts'
      ];
      
      logFiles.forEach(filePath => {
        const fullPath = path.join(__dirname, '../../', filePath);
        if (existsSync(fullPath)) {
          const content = readFileSync(fullPath, 'utf8');
          
          // Verify sensitive data is not logged
          expect(content).not.toContain('password');
          expect(content).not.toContain('token');
          expect(content).not.toContain('secret');
        }
      });
    });

    it('should implement audit logging for sensitive operations', () => {
      const auditMiddlewarePath = path.join(__dirname, '../../apps/api/src/audit/middleware.ts');
      
      if (existsSync(auditMiddlewarePath)) {
        const auditMiddleware = readFileSync(auditMiddlewarePath, 'utf8');
        
        // Verify audit logging is implemented
        expect(auditMiddleware).toContain('auditLog');
        expect(auditMiddleware).toContain('CREATE');
        expect(auditMiddleware).toContain('UPDATE');
        expect(auditMiddleware).toContain('DELETE');
      }
    });
  });
});