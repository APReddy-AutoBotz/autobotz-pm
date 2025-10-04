module.exports = {
  ci: {
    collect: {
      // URLs to test
      url: [
        'http://localhost:3000/',
        'http://localhost:3000/login',
        'http://localhost:3000/projects',
        'http://localhost:3000/documents'
      ],
      // Lighthouse settings
      settings: {
        chromeFlags: '--no-sandbox --headless',
        preset: 'desktop',
        onlyCategories: ['accessibility', 'performance', 'best-practices'],
      },
      numberOfRuns: 3,
    },
    assert: {
      // Performance thresholds
      assertions: {
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['error', { minScore: 0.9 }],
        
        // Performance Budget Thresholds: LCP ≤ 1.5s, TTI ≤ 2.0s, CLS < 0.02, JS ≤ 1.2MB
        'first-contentful-paint': ['warn', { maxNumericValue: 1000 }], // 1.0s
        'largest-contentful-paint': ['error', { maxNumericValue: 1500 }], // 1.5s
        'interactive': ['error', { maxNumericValue: 2000 }], // TTI ≤ 2.0s
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.02 }], // CLS < 0.02
        'total-byte-weight': ['warn', { maxNumericValue: 1200000 }], // 1.2MB total
        
        // Accessibility specific
        'color-contrast': 'error',
        'heading-order': 'error',
        'aria-allowed-attr': 'error',
        'aria-required-attr': 'error',
        'button-name': 'error',
        'link-name': 'error',
        'image-alt': 'error',
        'label': 'error',
        'focus-traps': 'error',
        'focusable-controls': 'error',
        'interactive-element-affordance': 'error',
        'logical-tab-order': 'error',
        'managed-focus': 'error',
        
        // Performance specific
        'unused-css-rules': ['warn', { maxLength: 10 }],
        'unused-javascript': ['warn', { maxLength: 10 }],
        'render-blocking-resources': 'warn',
        'unminified-css': 'error',
        'unminified-javascript': 'error',
        
        // Best practices
        'uses-https': 'error',
        'uses-http2': 'warn',
        'no-vulnerable-libraries': 'error',
        'csp-xss': 'warn',
      },
    },
    upload: {
      target: 'temporary-public-storage',
    },
  },
};