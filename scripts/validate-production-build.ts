#!/usr/bin/env tsx

import { execSync, spawn } from 'child_process';
import { existsSync } from 'fs';
import path from 'path';

interface ValidationResult {
  step: string;
  success: boolean;
  message: string;
  details?: string;
}

class ProductionBuildValidator {
  private results: ValidationResult[] = [];

  private addResult(step: string, success: boolean, message: string, details?: string) {
    this.results.push({ step, success, message, details });
    const status = success ? '✅' : '❌';
    console.log(`${status} ${step}: ${message}`);
    if (details) {
      console.log(`   ${details}`);
    }
  }

  async validateBuildExists(): Promise<boolean> {
    try {
      const distPath = path.join(process.cwd(), 'apps/web/dist');
      const indexPath = path.join(distPath, 'index.html');
      
      if (!existsSync(distPath)) {
        this.addResult('Build Directory', false, 'Build directory does not exist');
        return false;
      }

      if (!existsSync(indexPath)) {
        this.addResult('Build Files', false, 'index.html not found in build directory');
        return false;
      }

      this.addResult('Build Files', true, 'Production build files exist');
      return true;
    } catch (error) {
      this.addResult('Build Files', false, 'Error checking build files', error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  async validateBuildProcess(): Promise<boolean> {
    try {
      console.log('🔨 Running production build...');
      execSync('pnpm -w build', { 
        stdio: 'pipe',
        cwd: process.cwd(),
        timeout: 120000 // 2 minutes timeout
      });
      
      this.addResult('Build Process', true, 'Production build completed successfully');
      return true;
    } catch (error) {
      this.addResult('Build Process', false, 'Production build failed', error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  async validateTypeCheck(): Promise<boolean> {
    try {
      console.log('🔍 Running TypeScript type check...');
      execSync('pnpm -w typecheck', { 
        stdio: 'pipe',
        cwd: process.cwd(),
        timeout: 60000 // 1 minute timeout
      });
      
      this.addResult('TypeScript', true, 'TypeScript compilation passed without errors');
      return true;
    } catch (error) {
      this.addResult('TypeScript', false, 'TypeScript compilation failed', error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  async validateDynamicKeysScan(): Promise<boolean> {
    try {
      console.log('🔍 Running dynamic keys scan...');
      execSync('pnpm scan:dynamic-keys', { 
        stdio: 'pipe',
        cwd: process.cwd(),
        timeout: 30000 // 30 seconds timeout
      });
      
      this.addResult('Dynamic Keys Scan', true, 'No dynamic key violations found');
      return true;
    } catch (error) {
      this.addResult('Dynamic Keys Scan', false, 'Dynamic key violations found', error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  async validatePreviewServer(): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        console.log('🚀 Starting preview server...');
        
        const previewProcess = spawn('pnpm', ['--filter', 'apps/web', 'preview'], {
          cwd: process.cwd(),
          stdio: 'pipe'
        });

        let serverStarted = false;
        let serverOutput = '';

        previewProcess.stdout?.on('data', (data) => {
          const output = data.toString();
          serverOutput += output;
          
          if (output.includes('Local:') || output.includes('localhost')) {
            serverStarted = true;
            this.addResult('Preview Server', true, 'Production build serves correctly');
            previewProcess.kill();
            resolve(true);
          }
        });

        previewProcess.stderr?.on('data', (data) => {
          serverOutput += data.toString();
        });

        previewProcess.on('error', (error) => {
          this.addResult('Preview Server', false, 'Failed to start preview server', error.message);
          resolve(false);
        });

        // Timeout after 30 seconds
        setTimeout(() => {
          if (!serverStarted) {
            this.addResult('Preview Server', false, 'Preview server failed to start within timeout', serverOutput);
            previewProcess.kill();
            resolve(false);
          }
        }, 30000);

      } catch (error) {
        this.addResult('Preview Server', false, 'Error starting preview server', error instanceof Error ? error.message : String(error));
        resolve(false);
      }
    });
  }

  async validateFocusImplementation(): Promise<boolean> {
    try {
      const focusUtilPath = path.join(process.cwd(), 'apps/web/src/lib/dom/isTypingContext.ts');
      
      if (!existsSync(focusUtilPath)) {
        this.addResult('Focus Implementation', false, 'isTypingContext utility not found');
        return false;
      }

      this.addResult('Focus Implementation', true, 'Focus management utilities are in place');
      return true;
    } catch (error) {
      this.addResult('Focus Implementation', false, 'Error checking focus implementation', error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  async validateErrorBoundaries(): Promise<boolean> {
    try {
      const errorBoundaryPath = path.join(process.cwd(), 'apps/web/src/components/AppErrorBoundary.tsx');
      
      if (!existsSync(errorBoundaryPath)) {
        this.addResult('Error Boundaries', false, 'AppErrorBoundary component not found');
        return false;
      }

      this.addResult('Error Boundaries', true, 'Error boundary components are in place');
      return true;
    } catch (error) {
      this.addResult('Error Boundaries', false, 'Error checking error boundaries', error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  async validateCriticalPaths(): Promise<boolean> {
    try {
      // Check if critical components exist
      const criticalPaths = [
        'apps/web/src/pages/LoginPage.tsx',
        'apps/web/src/pages/ProjectsPage.tsx',
        'apps/web/src/components/ui/Input.tsx',
        'apps/web/src/components/ui/Button.tsx'
      ];

      let allExist = true;
      const missing: string[] = [];

      for (const filePath of criticalPaths) {
        const fullPath = path.join(process.cwd(), filePath);
        if (!existsSync(fullPath)) {
          allExist = false;
          missing.push(filePath);
        }
      }

      if (allExist) {
        this.addResult('Critical Components', true, 'All critical components are present');
        return true;
      } else {
        this.addResult('Critical Components', false, 'Some critical components are missing', `Missing: ${missing.join(', ')}`);
        return false;
      }
    } catch (error) {
      this.addResult('Critical Components', false, 'Error checking critical components', error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  generateReport(): void {
    console.log('\n📊 Production Build Validation Report');
    console.log('=====================================');
    
    const passed = this.results.filter(r => r.success).length;
    const failed = this.results.filter(r => r.success === false).length;
    const total = this.results.length;

    console.log(`\n📈 Summary: ${passed} passed, ${failed} failed, ${total} total\n`);

    if (failed > 0) {
      console.log('❌ Failed validations:');
      this.results
        .filter(r => !r.success)
        .forEach(r => {
          console.log(`   • ${r.step}: ${r.message}`);
          if (r.details) {
            console.log(`     ${r.details}`);
          }
        });
    }

    if (passed === total) {
      console.log('🎉 All validations passed! Production build is ready.');
    } else {
      console.log(`⚠️  ${failed} validation(s) failed. Please address the issues above.`);
    }
  }

  async runAllValidations(): Promise<boolean> {
    console.log('🚀 Starting Production Build Validation...\n');

    const validations = [
      () => this.validateBuildProcess(),
      () => this.validateBuildExists(),
      () => this.validateTypeCheck(),
      () => this.validateDynamicKeysScan(),
      () => this.validateFocusImplementation(),
      () => this.validateErrorBoundaries(),
      () => this.validateCriticalPaths(),
      () => this.validatePreviewServer()
    ];

    let allPassed = true;

    for (const validation of validations) {
      const result = await validation();
      if (!result) {
        allPassed = false;
      }
    }

    this.generateReport();
    return allPassed;
  }
}

async function main() {
  const validator = new ProductionBuildValidator();
  const success = await validator.runAllValidations();
  
  process.exit(success ? 0 : 1);
}

if (require.main === module) {
  main().catch((error) => {
    console.error('❌ Validation failed with error:', error);
    process.exit(1);
  });
}

export default ProductionBuildValidator;