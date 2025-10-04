# E2E Tests CI Integration

This document describes the E2E test integration with CI/CD pipeline for the app stabilization effort.

## Package.json Scripts

The following scripts have been added to support E2E testing in CI:

### Individual Test Scripts
- `test:e2e:auth` - Run authentication flow tests
- `test:e2e:forms` - Run form creation tests  
- `test:e2e:shortcuts` - Run shortcut blocking tests
- `test:e2e:focus` - Run all focus-related tests (auth + forms + shortcuts)

### CI Integration Scripts
- `ci:e2e` - Run all Playwright E2E tests
- `ci:full` - Run complete CI pipeline (checks + E2E)
- `ci:validate` - Validate CI setup configuration

## GitHub Actions Integration

### Jobs Added/Modified

#### 1. Dynamic Key Scanning (`dynamic-key-scan`)
- Runs `scripts/scan-dynamic-keys.ts` to detect problematic key usage
- Fails CI if violations are found
- Prevents focus-breaking patterns from being merged

#### 2. Enhanced E2E Tests (`e2e-tests`)
- Installs Playwright browsers with dependencies
- Validates setup before running tests
- Runs individual test suites (auth, forms, shortcuts)
- Uploads comprehensive artifacts on failure:
  - Playwright HTML report
  - Test results JSON
  - Trace files for debugging

#### 3. Stabilization Pipeline (`stabilization-pipeline`)
- Runs only on `stabilize/v1` branch or commits with `[stabilize]`
- Complete pipeline: install → dedupe → lint → typecheck → scan → e2e → build
- Uploads build artifacts and failure diagnostics

#### 4. Windows Compatibility (`windows-compatibility`)
- Tests commands with spaces in paths (e.g., "C:\PM Tool")
- Validates Windows-specific path handling
- Ensures cross-platform compatibility

## Artifact Upload Strategy

### Always Uploaded
- `playwright-report/` - HTML test report
- `playwright-test-results/` - JSON results and screenshots
- `build-artifacts/` - Production build outputs

### On Failure Only
- `playwright-traces/` - Detailed execution traces
- `stabilization-playwright-artifacts/` - Combined failure diagnostics

## Requirements Satisfied

This implementation satisfies the following stabilization requirements:

### Requirement 6.4: E2E Integration
✅ E2E tests integrated into package.json scripts
✅ Individual test commands for auth, forms, shortcuts
✅ CI pipeline includes E2E test execution

### Requirement 6.5: GitHub Actions Integration
✅ E2E tests run in GitHub Actions workflow
✅ Proper artifact upload on failure
✅ Test results preserved for debugging

### Requirement 12.3: CI Pipeline
✅ Complete CI steps: install, dedupe, lint, typecheck, test:e2e, build
✅ Dynamic key scanning integrated into CI
✅ Artifact upload for traces and build outputs

### Requirement 12.4: Windows Compatibility
✅ Windows job tests space-containing paths
✅ Commands validated with quoted paths
✅ Cross-platform CI validation

## Usage Examples

### Local Development
```bash
# Run all E2E tests
npm run test:e2e:playwright

# Run specific test suites
npm run test:e2e:auth
npm run test:e2e:forms
npm run test:e2e:shortcuts

# Run with UI for debugging
npm run test:e2e:playwright:ui

# Validate CI setup
npm run ci:validate
```

### CI Pipeline
```bash
# Full CI pipeline
npm run ci:full

# Just E2E tests
npm run ci:e2e

# Individual components
npm run scan:dynamic-keys
npm run test:e2e:focus
```

## Debugging Failed Tests

When E2E tests fail in CI:

1. **Download Artifacts**: Check the Actions tab for uploaded artifacts
2. **Review HTML Report**: Open `playwright-report/index.html`
3. **Examine Traces**: Use `npx playwright show-trace trace.zip`
4. **Check Screenshots**: Review failure screenshots in test results
5. **Validate Setup**: Run `npm run test:e2e:playwright:validate` locally

## Configuration Files

- `playwright.config.ts` - Main Playwright configuration
- `.github/workflows/quality-checks.yml` - CI workflow
- `tests/e2e/playwright/setup/global-setup.ts` - Test environment setup
- `tests/e2e/playwright/setup/global-teardown.ts` - Cleanup after tests

## Next Steps

After this implementation:

1. Tests will run automatically on PR/push to main branches
2. Stabilization branch gets full pipeline validation
3. Windows compatibility is continuously validated
4. Focus regression prevention is automated
5. Comprehensive debugging artifacts are preserved

The E2E test integration is now complete and ready for the app stabilization workflow.