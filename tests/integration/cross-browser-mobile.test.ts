import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { chromium, firefox, webkit, Browser, Page } from 'playwright'
import { createTestUser, createTestOrganization, cleanupTestData } from '../e2e/setup'

describe('Cross-Browser and Mobile Compatibility Tests', () => {
  let browsers: Browser[] = []
  let testOrgId: string
  let testUser: any

  beforeAll(async () => {
    // Set up test data
    const org = await createTestOrganization()
    testOrgId = org.id
    testUser = await createTestUser(testOrgId, 'ADMIN')

    // Launch browsers
    browsers = await Promise.all([
      chromium.launch({ headless: true }),
      firefox.launch({ headless: true }),
      webkit.launch({ headless: true })
    ])
  })

  afterAll(async () => {
    // Close browsers
    await Promise.all(browsers.map(browser => browser.close()))
    await cleanupTestData()
  })

  const testInAllBrowsers = (testName: string, testFn: (page: Page, browserName: string) => Promise<void>) => {
    const browserNames = ['Chromium', 'Firefox', 'WebKit']
    
    browserNames.forEach((browserName, index) => {
      it(`${testName} - ${browserName}`, async () => {
        const browser = browsers[index]
        const page = await browser.newPage()
        
        try {
          await testFn(page, browserName)
        } finally {
          await page.close()
        }
      })
    })
  }

  describe('Authentication Flow Cross-Browser', () => {
    testInAllBrowsers('should handle login across browsers', async (page, browserName) => {
      await page.goto('http://localhost:3000/login')
      
      // Fill login form
      await page.fill('[data-testid="email-input"]', testUser.email)
      await page.fill('[data-testid="password-input"]', 'testpassword123')
      await page.click('[data-testid="login-button"]')
      
      // Wait for redirect to dashboard
      await page.waitForURL('**/dashboard')
      
      // Verify successful login
      const welcomeText = await page.textContent('[data-testid="welcome-message"]')
      expect(welcomeText).toContain('Welcome')
    })

    testInAllBrowsers('should persist authentication state', async (page, browserName) => {
      // Login first
      await page.goto('http://localhost:3000/login')
      await page.fill('[data-testid="email-input"]', testUser.email)
      await page.fill('[data-testid="password-input"]', 'testpassword123')
      await page.click('[data-testid="login-button"]')
      await page.waitForURL('**/dashboard')
      
      // Refresh page
      await page.reload()
      
      // Should still be logged in
      expect(page.url()).toContain('/dashboard')
    })
  })

  describe('Kanban Board Functionality', () => {
    testInAllBrowsers('should support drag and drop in all browsers', async (page, browserName) => {
      // Login and navigate to board
      await page.goto('http://localhost:3000/login')
      await page.fill('[data-testid="email-input"]', testUser.email)
      await page.fill('[data-testid="password-input"]', 'testpassword123')
      await page.click('[data-testid="login-button"]')
      await page.waitForURL('**/dashboard')
      
      // Navigate to a board (assuming one exists)
      await page.click('[data-testid="first-project-link"]')
      await page.click('[data-testid="first-board-link"]')
      
      // Test drag and drop
      const taskCard = page.locator('[data-testid="task-card"]').first()
      const targetList = page.locator('[data-testid="list-column"]').nth(1)
      
      await taskCard.dragTo(targetList)
      
      // Verify task moved
      const movedTask = targetList.locator('[data-testid="task-card"]').first()
      expect(await movedTask.isVisible()).toBe(true)
    })

    testInAllBrowsers('should handle keyboard navigation', async (page, browserName) => {
      await page.goto('http://localhost:3000/login')
      await page.fill('[data-testid="email-input"]', testUser.email)
      await page.fill('[data-testid="password-input"]', 'testpassword123')
      await page.click('[data-testid="login-button"]')
      await page.waitForURL('**/dashboard')
      
      // Navigate to board using keyboard
      await page.keyboard.press('Tab') // Focus first interactive element
      await page.keyboard.press('Enter') // Click first project
      await page.keyboard.press('Tab')
      await page.keyboard.press('Enter') // Click first board
      
      // Verify board loaded
      const boardTitle = await page.textContent('[data-testid="board-title"]')
      expect(boardTitle).toBeTruthy()
    })
  })

  describe('Document Studio Cross-Browser', () => {
    testInAllBrowsers('should handle file uploads', async (page, browserName) => {
      await page.goto('http://localhost:3000/login')
      await page.fill('[data-testid="email-input"]', testUser.email)
      await page.fill('[data-testid="password-input"]', 'testpassword123')
      await page.click('[data-testid="login-button"]')
      await page.waitForURL('**/dashboard')
      
      // Navigate to document studio
      await page.click('[data-testid="document-studio-link"]')
      
      // Test file upload
      const fileInput = page.locator('[data-testid="transcript-upload"]')
      await fileInput.setInputFiles({
        name: 'test-transcript.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('Test meeting transcript content')
      })
      
      // Verify upload success
      const uploadStatus = await page.textContent('[data-testid="upload-status"]')
      expect(uploadStatus).toContain('uploaded successfully')
    })

    testInAllBrowsers('should render document editor correctly', async (page, browserName) => {
      await page.goto('http://localhost:3000/login')
      await page.fill('[data-testid="email-input"]', testUser.email)
      await page.fill('[data-testid="password-input"]', 'testpassword123')
      await page.click('[data-testid="login-button"]')
      await page.waitForURL('**/dashboard')
      
      await page.click('[data-testid="document-studio-link"]')
      
      // Create new document
      await page.click('[data-testid="new-document-button"]')
      await page.selectOption('[data-testid="document-type-select"]', 'BRD')
      await page.fill('[data-testid="document-title"]', 'Test Document')
      await page.click('[data-testid="create-document-button"]')
      
      // Verify editor loaded
      const editor = page.locator('[data-testid="document-editor"]')
      expect(await editor.isVisible()).toBe(true)
      
      // Test rich text editing
      await editor.click()
      await page.keyboard.type('Test content with **bold** text')
      
      const content = await editor.textContent()
      expect(content).toContain('Test content')
    })
  })

  describe('Mobile Device Compatibility', () => {
    const mobileViewports = [
      { name: 'iPhone 12', width: 390, height: 844 },
      { name: 'Samsung Galaxy S21', width: 384, height: 854 },
      { name: 'iPad', width: 768, height: 1024 }
    ]

    mobileViewports.forEach(viewport => {
      it(`should be responsive on ${viewport.name}`, async () => {
        const browser = browsers[0] // Use Chromium for mobile tests
        const page = await browser.newPage()
        
        try {
          await page.setViewportSize({ width: viewport.width, height: viewport.height })
          await page.goto('http://localhost:3000/login')
          
          // Test mobile login
          await page.fill('[data-testid="email-input"]', testUser.email)
          await page.fill('[data-testid="password-input"]', 'testpassword123')
          await page.click('[data-testid="login-button"]')
          await page.waitForURL('**/dashboard')
          
          // Verify mobile navigation
          const mobileMenu = page.locator('[data-testid="mobile-menu-button"]')
          if (viewport.width < 768) {
            expect(await mobileMenu.isVisible()).toBe(true)
            await mobileMenu.click()
            
            const navigationMenu = page.locator('[data-testid="mobile-navigation"]')
            expect(await navigationMenu.isVisible()).toBe(true)
          }
          
          // Test mobile Kanban board
          await page.click('[data-testid="first-project-link"]')
          await page.click('[data-testid="first-board-link"]')
          
          const kanbanBoard = page.locator('[data-testid="kanban-board"]')
          expect(await kanbanBoard.isVisible()).toBe(true)
          
          // Test touch interactions (simulate)
          const taskCard = page.locator('[data-testid="task-card"]').first()
          if (await taskCard.isVisible()) {
            await taskCard.tap()
            
            const taskDrawer = page.locator('[data-testid="task-drawer"]')
            expect(await taskDrawer.isVisible()).toBe(true)
          }
        } finally {
          await page.close()
        }
      })
    })

    it('should handle offline functionality on mobile', async () => {
      const browser = browsers[0]
      const page = await browser.newPage()
      
      try {
        await page.setViewportSize({ width: 390, height: 844 })
        await page.goto('http://localhost:3000/login')
        
        // Login
        await page.fill('[data-testid="email-input"]', testUser.email)
        await page.fill('[data-testid="password-input"]', 'testpassword123')
        await page.click('[data-testid="login-button"]')
        await page.waitForURL('**/dashboard')
        
        // Go offline
        await page.context().setOffline(true)
        
        // Verify offline indicator appears
        const offlineIndicator = page.locator('[data-testid="offline-indicator"]')
        expect(await offlineIndicator.isVisible()).toBe(true)
        
        // Test offline functionality
        await page.click('[data-testid="first-project-link"]')
        
        // Should still work with cached data
        const projectPage = page.locator('[data-testid="project-page"]')
        expect(await projectPage.isVisible()).toBe(true)
        
        // Go back online
        await page.context().setOffline(false)
        
        // Verify sync indicator
        const syncIndicator = page.locator('[data-testid="sync-indicator"]')
        await page.waitForSelector('[data-testid="sync-indicator"]', { state: 'visible' })
      } finally {
        await page.close()
      }
    })
  })

  describe('Performance on Different Devices', () => {
    it('should load quickly on mobile devices', async () => {
      const browser = browsers[0]
      const page = await browser.newPage()
      
      try {
        // Simulate slow 3G connection
        await page.context().route('**/*', route => {
          setTimeout(() => route.continue(), 100) // Add 100ms delay
        })
        
        await page.setViewportSize({ width: 390, height: 844 })
        
        const startTime = Date.now()
        await page.goto('http://localhost:3000/login')
        
        // Wait for page to be interactive
        await page.waitForLoadState('networkidle')
        const loadTime = Date.now() - startTime
        
        // Should load within reasonable time even on slow connection
        expect(loadTime).toBeLessThan(5000) // 5 seconds
        
        // Verify critical elements are visible
        const loginForm = page.locator('[data-testid="login-form"]')
        expect(await loginForm.isVisible()).toBe(true)
      } finally {
        await page.close()
      }
    })

    it('should handle large datasets efficiently', async () => {
      const browser = browsers[0]
      const page = await browser.newPage()
      
      try {
        await page.goto('http://localhost:3000/login')
        await page.fill('[data-testid="email-input"]', testUser.email)
        await page.fill('[data-testid="password-input"]', 'testpassword123')
        await page.click('[data-testid="login-button"]')
        await page.waitForURL('**/dashboard')
        
        // Navigate to reports page (likely to have large datasets)
        await page.click('[data-testid="reports-link"]')
        
        const startTime = Date.now()
        await page.waitForSelector('[data-testid="reports-table"]')
        const renderTime = Date.now() - startTime
        
        // Should render large tables quickly
        expect(renderTime).toBeLessThan(3000) // 3 seconds
        
        // Test scrolling performance
        const table = page.locator('[data-testid="reports-table"]')
        await table.hover()
        
        for (let i = 0; i < 10; i++) {
          await page.keyboard.press('PageDown')
          await page.waitForTimeout(100)
        }
        
        // Should remain responsive during scrolling
        const isVisible = await table.isVisible()
        expect(isVisible).toBe(true)
      } finally {
        await page.close()
      }
    })
  })
})