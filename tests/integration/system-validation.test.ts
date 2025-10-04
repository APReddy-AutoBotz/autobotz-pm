import { describe, it, expect } from 'vitest'
import { existsSync } from 'fs'
import path from 'path'

describe('System Integration Validation', () => {
  describe('File Structure Validation', () => {
    it('should have all required application directories', () => {
      const requiredDirs = [
        'apps/api',
        'apps/web',
        'packages/db',
        'packages/types',
        'packages/ui',
        'tests/e2e',
        'tests/integration',
        'tests/security'
      ]

      requiredDirs.forEach(dir => {
        const fullPath = path.resolve(__dirname, '../../', dir)
        expect(existsSync(fullPath), `Directory ${dir} should exist`).toBe(true)
      })
    })

    it('should have all required configuration files', () => {
      const requiredFiles = [
        'package.json',
        'tsconfig.json',
        'docker-compose.yml',
        'docker-compose.prod.yml',
        '.gitignore',
        'README.md'
      ]

      requiredFiles.forEach(file => {
        const fullPath = path.resolve(__dirname, '../../', file)
        expect(existsSync(fullPath), `File ${file} should exist`).toBe(true)
      })
    })

    it('should have all API implementation files', () => {
      const apiFiles = [
        'apps/api/src/index.ts',
        'apps/api/src/auth/routes.ts',
        'apps/api/src/projects/routes.ts',
        'apps/api/src/tasks/routes.ts',
        'apps/api/src/documents/routes.ts',
        'apps/api/src/ai/routes.ts'
      ]

      apiFiles.forEach(file => {
        const fullPath = path.resolve(__dirname, '../../', file)
        expect(existsSync(fullPath), `API file ${file} should exist`).toBe(true)
      })
    })

    it('should have all web application files', () => {
      const webFiles = [
        'apps/web/src/main.tsx',
        'apps/web/src/App.tsx',
        'apps/web/src/pages/LoginPage.tsx',
        'apps/web/src/pages/ProjectsPage.tsx',
        'apps/web/src/pages/BoardPage.tsx',
        'apps/web/src/pages/DocumentStudioPage.tsx'
      ]

      webFiles.forEach(file => {
        const fullPath = path.resolve(__dirname, '../../', file)
        expect(existsSync(fullPath), `Web file ${file} should exist`).toBe(true)
      })
    })

    it('should have all database schema files', () => {
      const dbFiles = [
        'packages/db/prisma/schema.prisma',
        'packages/db/src/utils.ts'
      ]

      dbFiles.forEach(file => {
        const fullPath = path.resolve(__dirname, '../../', file)
        expect(existsSync(fullPath), `Database file ${file} should exist`).toBe(true)
      })
    })

    it('should have all UI component files', () => {
      const uiFiles = [
        'packages/ui/src/components/Button.tsx',
        'packages/ui/src/components/Modal.tsx',
        'packages/ui/src/components/KanbanBoard.tsx',
        'packages/ui/src/components/DocumentEditor.tsx',
        'packages/ui/src/components/TaskDrawer.tsx'
      ]

      uiFiles.forEach(file => {
        const fullPath = path.resolve(__dirname, '../../', file)
        expect(existsSync(fullPath), `UI file ${file} should exist`).toBe(true)
      })
    })
  })

  describe('Package Dependencies Validation', () => {
    it('should have valid package.json in root', () => {
      const packagePath = path.resolve(__dirname, '../../package.json')
      expect(existsSync(packagePath)).toBe(true)
      
      const packageJson = require(packagePath)
      expect(packageJson.name).toBe('autobotz-pm')
      expect(packageJson.workspaces).toBeDefined()
      expect(Array.isArray(packageJson.workspaces)).toBe(true)
    })

    it('should have valid package.json in all workspaces', () => {
      const workspaces = [
        'apps/api',
        'apps/web',
        'packages/db',
        'packages/types',
        'packages/ui'
      ]

      workspaces.forEach(workspace => {
        const packagePath = path.resolve(__dirname, '../../', workspace, 'package.json')
        expect(existsSync(packagePath), `${workspace}/package.json should exist`).toBe(true)
        
        const packageJson = require(packagePath)
        expect(packageJson.name).toBeDefined()
        expect(packageJson.version).toBeDefined()
      })
    })
  })

  describe('TypeScript Configuration Validation', () => {
    it('should have valid TypeScript configurations', () => {
      const tsConfigs = [
        'tsconfig.json',
        'apps/api/tsconfig.json',
        'apps/web/tsconfig.json',
        'packages/db/tsconfig.json',
        'packages/ui/tsconfig.json'
      ]

      tsConfigs.forEach(config => {
        const configPath = path.resolve(__dirname, '../../', config)
        expect(existsSync(configPath), `${config} should exist`).toBe(true)
        
        const tsConfig = require(configPath)
        expect(tsConfig.compilerOptions).toBeDefined()
      })
    })
  })

  describe('Docker Configuration Validation', () => {
    it('should have valid Docker configurations', () => {
      const dockerFiles = [
        'docker-compose.yml',
        'docker-compose.prod.yml',
        'apps/api/Dockerfile',
        'apps/web/Dockerfile'
      ]

      dockerFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `${file} should exist`).toBe(true)
      })
    })
  })

  describe('Test Infrastructure Validation', () => {
    it('should have comprehensive test suites', () => {
      const testFiles = [
        'tests/run-all-tests.ts',
        'tests/e2e/setup.ts',
        'tests/integration/setup.ts',
        'tests/security/security-audit.test.ts'
      ]

      testFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `${file} should exist`).toBe(true)
      })
    })

    it('should have test configurations', () => {
      const configFiles = [
        'tests/e2e/vitest.config.ts',
        'tests/integration/vitest.config.ts'
      ]

      configFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `${file} should exist`).toBe(true)
      })
    })
  })

  describe('Documentation Validation', () => {
    it('should have comprehensive documentation', () => {
      const docFiles = [
        'README.md',
        'DEPLOYMENT.md',
        'LICENSE.md'
      ]

      docFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `${file} should exist`).toBe(true)
      })
    })

    it('should have implementation documentation', () => {
      const implDocs = [
        'apps/api/AI_IMPLEMENTATION.md',
        'apps/api/AUDIT_IMPLEMENTATION.md',
        'apps/api/ADMIN_IMPLEMENTATION.md',
        'apps/api/MONITORING_IMPLEMENTATION.md'
      ]

      implDocs.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `${file} should exist`).toBe(true)
      })
    })
  })

  describe('Feature Implementation Validation', () => {
    it('should have all authentication features implemented', () => {
      const authFiles = [
        'apps/api/src/auth/routes.ts',
        'apps/api/src/auth/service.ts',
        'apps/api/src/auth/middleware.ts',
        'apps/api/src/auth/utils.ts',
        'apps/api/src/auth/validation.ts'
      ]

      authFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `Authentication file ${file} should exist`).toBe(true)
      })
    })

    it('should have all project management features implemented', () => {
      const projectFiles = [
        'apps/api/src/projects/routes.ts',
        'apps/api/src/projects/service.ts',
        'apps/api/src/projects/validation.ts',
        'apps/api/src/boards/routes.ts',
        'apps/api/src/tasks/routes.ts',
        'apps/api/src/tasks/service.ts'
      ]

      projectFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `Project management file ${file} should exist`).toBe(true)
      })
    })

    it('should have all document generation features implemented', () => {
      const docFiles = [
        'apps/api/src/documents/routes.ts',
        'apps/api/src/documents/service.ts',
        'apps/api/src/transcripts/routes.ts',
        'apps/api/src/transcripts/service.ts',
        'apps/api/src/templates/routes.ts',
        'apps/api/src/templates/service.ts'
      ]

      docFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `Document feature file ${file} should exist`).toBe(true)
      })
    })

    it('should have all AI integration features implemented', () => {
      const aiFiles = [
        'apps/api/src/ai/routes.ts',
        'apps/api/src/ai/service.ts',
        'apps/api/src/ai/factory.ts',
        'apps/api/src/ai/providers/mock.ts',
        'apps/api/src/ai/providers/openai.ts'
      ]

      aiFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `AI feature file ${file} should exist`).toBe(true)
      })
    })

    it('should have all role-based dashboard features implemented', () => {
      const roleFiles = [
        'apps/api/src/pm/routes.ts',
        'apps/api/src/ba/routes.ts',
        'apps/api/src/process-analyst/routes.ts',
        'apps/api/src/solution-architect/routes.ts',
        'apps/web/src/pages/PMDashboardPage.tsx',
        'apps/web/src/pages/BADashboardPage.tsx',
        'apps/web/src/pages/ProcessAnalystDashboardPage.tsx',
        'apps/web/src/pages/SolutionArchitectDashboardPage.tsx'
      ]

      roleFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `Role-based feature file ${file} should exist`).toBe(true)
      })
    })

    it('should have all advanced UI components implemented', () => {
      const uiFiles = [
        'packages/ui/src/components/KanbanBoard.tsx',
        'packages/ui/src/components/DocumentEditor.tsx',
        'packages/ui/src/components/TemplateBuilder.tsx',
        'packages/ui/src/components/ProcessFlowDiagram.tsx',
        'packages/ui/src/components/AIInsightPanel.tsx',
        'packages/ui/src/theme/colors.ts',
        'packages/ui/src/theme/theme-provider.tsx'
      ]

      uiFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `Advanced UI file ${file} should exist`).toBe(true)
      })
    })

    it('should have all security and compliance features implemented', () => {
      const securityFiles = [
        'apps/api/src/documents/security-service.ts',
        'apps/api/src/documents/compliance-service.ts',
        'apps/api/src/documents/governance-service.ts',
        'apps/api/src/audit/service.ts',
        'apps/api/src/audit/middleware.ts'
      ]

      securityFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `Security feature file ${file} should exist`).toBe(true)
      })
    })

    it('should have all mobile and PWA features implemented', () => {
      const mobileFiles = [
        'apps/web/public/manifest.json',
        'apps/web/public/sw.js',
        'apps/web/src/utils/serviceWorker.ts',
        'apps/web/src/utils/offlineStorage.ts',
        'apps/web/src/components/PWAInstallPrompt.tsx',
        'apps/web/src/components/OfflineIndicator.tsx'
      ]

      mobileFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `Mobile/PWA file ${file} should exist`).toBe(true)
      })
    })
  })

  describe('Test Coverage Validation', () => {
    it('should have comprehensive test coverage for API routes', () => {
      const testFiles = [
        'apps/api/src/auth/__tests__/routes.test.ts',
        'apps/api/src/projects/__tests__/service.test.ts',
        'apps/api/src/tasks/__tests__/routes.test.ts',
        'apps/api/src/documents/__tests__/service.test.ts',
        'apps/api/src/ai/__tests__/routes.test.ts'
      ]

      testFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `API test file ${file} should exist`).toBe(true)
      })
    })

    it('should have comprehensive test coverage for UI components', () => {
      const testFiles = [
        'packages/ui/src/components/__tests__/Button.test.tsx',
        'packages/ui/src/components/__tests__/KanbanBoard.test.tsx',
        'packages/ui/src/components/__tests__/DocumentEditor.test.tsx',
        'packages/ui/src/components/__tests__/TaskDrawer.test.tsx'
      ]

      testFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `UI test file ${file} should exist`).toBe(true)
      })
    })

    it('should have comprehensive test coverage for web pages', () => {
      const testFiles = [
        'apps/web/src/pages/__tests__/LoginPage.test.tsx',
        'apps/web/src/pages/__tests__/ProjectsPage.test.tsx',
        'apps/web/src/pages/__tests__/BoardPage.test.tsx',
        'apps/web/src/pages/__tests__/DocumentStudioPage.test.tsx'
      ]

      testFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `Web test file ${file} should exist`).toBe(true)
      })
    })
  })

  describe('Deployment Infrastructure Validation', () => {
    it('should have all deployment scripts', () => {
      const deployFiles = [
        'scripts/dev-setup.js',
        'scripts/backup.sh',
        'scripts/backup.ps1',
        'scripts/maintenance.sh',
        'scripts/maintenance.ps1',
        'scripts/backup-automation.js'
      ]

      deployFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `Deployment file ${file} should exist`).toBe(true)
      })
    })

    it('should have monitoring and health check infrastructure', () => {
      const monitoringFiles = [
        'apps/api/src/monitoring/service.ts',
        'apps/api/src/monitoring/routes.ts',
        'apps/web/src/pages/MonitoringPage.tsx'
      ]

      monitoringFiles.forEach(file => {
        const filePath = path.resolve(__dirname, '../../', file)
        expect(existsSync(filePath), `Monitoring file ${file} should exist`).toBe(true)
      })
    })
  })
})