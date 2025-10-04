#!/usr/bin/env node

import { execSync } from 'child_process'
import { performance } from 'perf_hooks'
import fs from 'fs'
import path from 'path'

interface TestResult {
  testSuite: string
  duration: number
  status: 'passed' | 'failed' | 'skipped'
  details: string
  memoryUsage?: {
    before: NodeJS.MemoryUsage
    after: NodeJS.MemoryUsage
    peak: number
  }
}

class PerformanceTestRunner {
  private results: TestResult[] = []
  private startTime: number = 0
  private reportPath: string

  constructor() {
    this.reportPath = path.join(__dirname, '../reports/performance-report.json')
    this.ensureReportDirectory()
  }

  private ensureReportDirectory() {
    const reportDir = path.dirname(this.reportPath)
    if (!fs.existsSync(reportDir)) {
      fs.mkdirSync(reportDir, { recursive: true })
    }
  }

  private logWithTimestamp(message: string) {
    const timestamp = new Date().toISOString()
    console.log(`[${timestamp}] ${message}`)
  }

  private measureMemory(): NodeJS.MemoryUsage {
    return process.memoryUsage()
  }

  private formatMemory(memory: NodeJS.MemoryUsage): string {
    return `Heap: ${(memory.heapUsed / 1024 / 1024).toFixed(2)}MB, RSS: ${(memory.rss / 1024 / 1024).toFixed(2)}MB`
  }

  private async runTestSuite(suiteName: string, testCommand: string): Promise<TestResult> {
    this.logWithTimestamp(`Starting ${suiteName}...`)
    
    const memoryBefore = this.measureMemory()
    const startTime = performance.now()
    let peakMemory = memoryBefore.heapUsed

    // Monitor memory usage during test
    const memoryMonitor = setInterval(() => {
      const currentMemory = this.measureMemory()
      if (currentMemory.heapUsed > peakMemory) {
        peakMemory = currentMemory.heapUsed
      }
    }, 1000)

    try {
      const output = execSync(testCommand, {
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: 300000, // 5 minute timeout
        env: {
          ...process.env,
          NODE_ENV: 'test',
          FORCE_COLOR: '0' // Disable colors for cleaner output
        }
      })

      clearInterval(memoryMonitor)
      const duration = performance.now() - startTime
      const memoryAfter = this.measureMemory()

      this.logWithTimestamp(`✅ ${suiteName} completed in ${duration.toFixed(2)}ms`)
      this.logWithTimestamp(`Memory usage - Before: ${this.formatMemory(memoryBefore)}, After: ${this.formatMemory(memoryAfter)}`)

      return {
        testSuite: suiteName,
        duration,
        status: 'passed',
        details: output,
        memoryUsage: {
          before: memoryBefore,
          after: memoryAfter,
          peak: peakMemory
        }
      }
    } catch (error: any) {
      clearInterval(memoryMonitor)
      const duration = performance.now() - startTime
      const memoryAfter = this.measureMemory()

      this.logWithTimestamp(`❌ ${suiteName} failed after ${duration.toFixed(2)}ms`)
      this.logWithTimestamp(`Error: ${error.message}`)

      return {
        testSuite: suiteName,
        duration,
        status: 'failed',
        details: error.message,
        memoryUsage: {
          before: memoryBefore,
          after: memoryAfter,
          peak: peakMemory
        }
      }
    }
  }

  private async runDatabaseOptimization(): Promise<TestResult> {
    return this.runTestSuite(
      'Database Optimization Tests',
      'npx vitest run tests/performance/database-optimization.test.ts --reporter=verbose'
    )
  }

  private async runAPIPerformance(): Promise<TestResult> {
    return this.runTestSuite(
      'API Performance Tests',
      'npx vitest run tests/performance/api-performance.test.ts --reporter=verbose'
    )
  }

  private async runLoadTesting(): Promise<TestResult> {
    return this.runTestSuite(
      'Load Testing and Scalability',
      'npx vitest run tests/performance/load-testing.test.ts --reporter=verbose'
    )
  }

  private async runSecurityTesting(): Promise<TestResult> {
    return this.runTestSuite(
      'Security Penetration Testing',
      'npx vitest run tests/security/penetration-testing.test.ts --reporter=verbose'
    )
  }

  private async runIntegrationValidation(): Promise<TestResult> {
    return this.runTestSuite(
      'System Integration Validation',
      'npx vitest run tests/integration/comprehensive-system.test.ts --reporter=verbose'
    )
  }

  private generateReport() {
    const totalDuration = this.results.reduce((sum, result) => sum + result.duration, 0)
    const passedTests = this.results.filter(r => r.status === 'passed').length
    const failedTests = this.results.filter(r => r.status === 'failed').length

    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalTests: this.results.length,
        passed: passedTests,
        failed: failedTests,
        totalDuration: totalDuration,
        overallStatus: failedTests === 0 ? 'PASSED' : 'FAILED'
      },
      results: this.results,
      systemInfo: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        cpus: require('os').cpus().length,
        totalMemory: require('os').totalmem(),
        freeMemory: require('os').freemem()
      },
      recommendations: this.generateRecommendations()
    }

    // Write detailed JSON report
    fs.writeFileSync(this.reportPath, JSON.stringify(report, null, 2))

    // Generate summary report
    const summaryPath = path.join(path.dirname(this.reportPath), 'performance-summary.md')
    this.generateMarkdownSummary(report, summaryPath)

    return report
  }

  private generateRecommendations(): string[] {
    const recommendations: string[] = []

    // Analyze results and provide recommendations
    const failedTests = this.results.filter(r => r.status === 'failed')
    if (failedTests.length > 0) {
      recommendations.push('❌ Some tests failed. Review failed test details and address performance bottlenecks.')
    }

    const slowTests = this.results.filter(r => r.duration > 60000) // Tests taking more than 1 minute
    if (slowTests.length > 0) {
      recommendations.push('⚠️ Some tests are running slowly. Consider optimizing database queries and API endpoints.')
    }

    const highMemoryTests = this.results.filter(r => 
      r.memoryUsage && (r.memoryUsage.peak - r.memoryUsage.before.heapUsed) > 200 * 1024 * 1024
    )
    if (highMemoryTests.length > 0) {
      recommendations.push('🧠 High memory usage detected. Review memory leaks and optimize data structures.')
    }

    if (recommendations.length === 0) {
      recommendations.push('✅ All performance tests passed successfully!')
      recommendations.push('🚀 System is performing within acceptable parameters.')
      recommendations.push('📊 Consider running these tests regularly to monitor performance trends.')
    }

    return recommendations
  }

  private generateMarkdownSummary(report: any, summaryPath: string) {
    const markdown = `# Performance Test Report

## Summary
- **Timestamp**: ${report.timestamp}
- **Total Tests**: ${report.summary.totalTests}
- **Passed**: ${report.summary.passed}
- **Failed**: ${report.summary.failed}
- **Total Duration**: ${(report.summary.totalDuration / 1000).toFixed(2)} seconds
- **Overall Status**: ${report.summary.overallStatus}

## Test Results

${report.results.map((result: TestResult) => `
### ${result.testSuite}
- **Status**: ${result.status === 'passed' ? '✅ PASSED' : '❌ FAILED'}
- **Duration**: ${(result.duration / 1000).toFixed(2)} seconds
- **Memory Usage**: 
  - Before: ${result.memoryUsage ? this.formatMemory(result.memoryUsage.before) : 'N/A'}
  - After: ${result.memoryUsage ? this.formatMemory(result.memoryUsage.after) : 'N/A'}
  - Peak: ${result.memoryUsage ? (result.memoryUsage.peak / 1024 / 1024).toFixed(2) + 'MB' : 'N/A'}

${result.status === 'failed' ? `**Error Details**: \`\`\`\n${result.details}\n\`\`\`` : ''}
`).join('\n')}

## System Information
- **Node Version**: ${report.systemInfo.nodeVersion}
- **Platform**: ${report.systemInfo.platform}
- **Architecture**: ${report.systemInfo.arch}
- **CPU Cores**: ${report.systemInfo.cpus}
- **Total Memory**: ${(report.systemInfo.totalMemory / 1024 / 1024 / 1024).toFixed(2)} GB
- **Free Memory**: ${(report.systemInfo.freeMemory / 1024 / 1024 / 1024).toFixed(2)} GB

## Recommendations

${report.recommendations.map((rec: string) => `- ${rec}`).join('\n')}

## Next Steps

1. Review any failed tests and address underlying issues
2. Monitor performance trends over time
3. Set up automated performance testing in CI/CD pipeline
4. Consider implementing performance budgets for critical operations
5. Optimize database queries and API endpoints based on test results

---
*Report generated by AutoBotz PM Performance Test Suite*
`

    fs.writeFileSync(summaryPath, markdown)
  }

  async runAllTests(): Promise<void> {
    this.startTime = performance.now()
    this.logWithTimestamp('🚀 Starting comprehensive performance and security test suite...')

    // Run all test suites
    const testSuites = [
      () => this.runDatabaseOptimization(),
      () => this.runAPIPerformance(),
      () => this.runLoadTesting(),
      () => this.runSecurityTesting(),
      () => this.runIntegrationValidation()
    ]

    for (const testSuite of testSuites) {
      try {
        const result = await testSuite()
        this.results.push(result)
      } catch (error) {
        this.logWithTimestamp(`❌ Unexpected error running test suite: ${error}`)
      }

      // Brief pause between test suites to allow system recovery
      await new Promise(resolve => setTimeout(resolve, 2000))
    }

    // Generate comprehensive report
    const totalTime = performance.now() - this.startTime
    this.logWithTimestamp(`🏁 All tests completed in ${(totalTime / 1000).toFixed(2)} seconds`)

    const report = this.generateReport()
    
    this.logWithTimestamp(`📊 Performance report generated: ${this.reportPath}`)
    this.logWithTimestamp(`📋 Summary report: ${path.join(path.dirname(this.reportPath), 'performance-summary.md')}`)

    // Print summary to console
    console.log('\n' + '='.repeat(80))
    console.log('PERFORMANCE TEST SUMMARY')
    console.log('='.repeat(80))
    console.log(`Overall Status: ${report.summary.overallStatus}`)
    console.log(`Tests Passed: ${report.summary.passed}/${report.summary.totalTests}`)
    console.log(`Total Duration: ${(report.summary.totalDuration / 1000).toFixed(2)} seconds`)
    console.log('\nRecommendations:')
    report.recommendations.forEach((rec: string) => console.log(`  ${rec}`))
    console.log('='.repeat(80))

    // Exit with appropriate code
    process.exit(report.summary.failed > 0 ? 1 : 0)
  }
}

// Run the performance test suite
if (require.main === module) {
  const runner = new PerformanceTestRunner()
  runner.runAllTests().catch(error => {
    console.error('❌ Fatal error running performance tests:', error)
    process.exit(1)
  })
}

export { PerformanceTestRunner }