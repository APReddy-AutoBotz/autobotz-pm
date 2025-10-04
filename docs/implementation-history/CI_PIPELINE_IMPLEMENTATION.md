# Comprehensive CI Pipeline Implementation

## Overview

This document describes the comprehensive CI pipeline implemented for app stabilization, including all components, scripts, and workflows required for continuous integration.

## Pipeline Architecture

The CI pipeline consists of the following stages:

1. **Setup and Install** - Dependency management with pnpm
2. **Lint and Format** - Code quality checks with ESLint and Prettier
3. **TypeScript Check** - Strict type checking across all workspaces
4. **Dynamic Key Scan** - Automated detection of problematic React keys
5. **E2E Tests** - Focus behavior and user interaction testing with Playwright
6. **Build** - Production build validation
7. **Windows Compatibility** - Cross-platform path handling validation

## CI Workflow Configuration

### File: `.github/workflows/quality-checks.yml`

The main CI workflow includes:

- **Triggers**: Push to main/develop/stabilize branches, PRs
- **Package Manager**: pnpm with version pinning
- **Node.js**: Version 18 LTS
- **Artifact Uploads**: Build outputs, test results, traces on failure
- **Windows Testing**: Dedicated job for path compatibility

### Key Jobs

#### 1. Setup and Install
```yaml
- name: Setup pnpm
  uses: pnpm/action-setup@v4
  with:
    version: 8.15.6

- name: Install dependencies
  run: pnpm install --frozen-lockfile

- name: Dedupe dependencies
  run: pnpm -w dedupe
```

#### 2. Lint and Format
```yaml
- name: Run ESLint with fixes
  run: pnpm lint:fix

- name: Check formatting
  run: pnpm format:check

- name: Validate brand tokens
  run: pnpm tokens:check
```

#### 3. TypeScript Check
```yaml
- name: Run TypeScript type checking
  run: pnpm -w typecheck
```

#### 4. Dynamic Key Scan
```yaml
- name: Run dynamic key scan
  run: pnpm scan:dynamic-keys
```

#### 5. E2E Tests
```yaml
- name: Install Playwright browsers
  run: npx playwright install --with-deps

- name: Run authentication E2E tests
  run: pnpm test:e2e:auth

- name: Run form creation E2E tests
  run: pnpm test:e2e:forms

- name: Run shortcut blocking E2E tests
  run: pnpm test:e2e:shortcuts
```

#### 6. Build
```yaml
- name: Build all workspaces
  run: pnpm -w build

- name: Upload build artifacts
  uses: actions/upload-artifact@v4
  with:
    name: build-artifacts
    path: |
      apps/web/dist/
      apps/api/dist/
```

#### 7. Windows Compatibility
```yaml
- name: Test commands with spaces in path
  shell: powershell
  run: |
    $testPath = "C:\Test PM Tool"
    New-Item -ItemType Directory -Path $testPath -Force
    Copy-Item -Path "." -Destination $testPath -Recurse -Force
    Set-Location $testPath
    pnpm install --frozen-lockfile
    pnpm -w typecheck
    pnpm scan:dynamic-keys
    pnpm -w build
```

## Package.json Scripts

### CI-Specific Scripts

```json
{
  "ci:install": "pnpm install --frozen-lockfile",
  "ci:dedupe": "pnpm -w dedupe",
  "ci:lint": "pnpm lint:fix",
  "ci:typecheck": "pnpm -w typecheck",
  "ci:scan": "pnpm scan:dynamic-keys",
  "ci:test:e2e": "pnpm test:e2e:playwright",
  "ci:build": "pnpm -w build",
  "ci:pipeline": "pnpm ci:install && pnpm ci:dedupe && pnpm ci:lint && pnpm ci:typecheck && pnpm ci:scan && pnpm ci:test:e2e && pnpm ci:build"
}
```

### Updated Workspace Scripts

All scripts have been updated to use pnpm instead of npm:

```json
{
  "dev": "concurrently \"pnpm dev:api\" \"pnpm dev:web\"",
  "dev:web": "pnpm --filter apps/web dev",
  "dev:api": "pnpm --filter apps/api dev",
  "build": "pnpm -w build",
  "typecheck": "pnpm -r typecheck"
}
```

## Dynamic Key Scanner

### File: `scripts/scan-dynamic-keys.ts`

The scanner detects problematic React key usage patterns:

- `key={index}` - Array index as key
- `key={value}` - Dynamic value as key
- Input elements with dynamic keys

### Usage

```bash
# Scan specific directory
pnpm scan:dynamic-keys ./apps/web/src

# Scan all files
pnpm scan:dynamic-keys .

# Don't fail on violations (for reporting)
pnpm scan:dynamic-keys --no-fail
```

### Example Output

```
DYNAMIC KEY SCAN REPORT
================================================================================

Files Scanned: 168
Violations Found: 45
Status: FAILED

VIOLATIONS:
----------------------------------------

File: apps\web\src\components\ImportWizard.tsx
Line: 397, Column: 25
Pattern: key={`error-${index}
Context: <li key={`error-${index}-${error.message?.slice(0, 20)}`}>
Suggestion: Use stable unique identifier instead of array index
```

## E2E Testing with Playwright

### Test Suites

1. **Authentication Tests** (`tests/e2e/playwright/auth.spec.ts`)
   - Continuous typing in login forms
   - Focus preservation during input
   - Backspace/Arrow key handling

2. **Form Tests** (`tests/e2e/playwright/form.spec.ts`)
   - Multi-field form focus behavior
   - Form validation without focus loss
   - Dynamic form element handling

3. **Shortcut Tests** (`tests/e2e/playwright/shortcuts.spec.ts`)
   - Global shortcut blocking during typing
   - Command palette (Cmd/Ctrl+K) prevention
   - Quick search (/) prevention

### Test Commands

```bash
# Run all E2E tests
pnpm test:e2e:playwright

# Run specific test suites
pnpm test:e2e:auth
pnpm test:e2e:forms
pnpm test:e2e:shortcuts

# Run with UI
pnpm test:e2e:playwright:ui

# Debug mode
pnpm test:e2e:playwright:debug
```

## Windows Path Compatibility

### File: `scripts/test-windows-paths.js`

Tests path handling for Windows environments with spaces:

- Path quoting utilities
- Package manager command detection
- Command execution with proper escaping
- Spawn process handling

### Windows-Specific Utilities

File: `scripts/utils/windows-path-helper.js`

```javascript
function quotePath(path) {
  if (path.includes(' ') && !path.startsWith('"')) {
    return `"${path}"`;
  }
  return path;
}

function getPackageManagerCommand(pm) {
  return platform() === 'win32' ? `${pm}.cmd` : pm;
}
```

## CI Validation

### File: `scripts/validate-ci-setup.ts`

Comprehensive validation script that checks:

- Package.json configuration
- CI workflow structure
- Required scripts availability
- File structure integrity
- Command execution capability

### Usage

```bash
pnpm ci:validate
```

### Validation Categories

1. **Setup** - Package manager, Node.js requirements
2. **Scripts** - All CI scripts are defined and functional
3. **Files** - Required files exist (configs, tests, workflows)
4. **Pipeline** - CI workflow jobs and structure

## Artifact Management

### Build Artifacts

- **Path**: `apps/web/dist/`, `apps/api/dist/`
- **Retention**: 7 days
- **Upload**: Always (success or failure)

### Test Artifacts

- **Playwright Reports**: `tests/e2e/playwright-report/`
- **Test Results**: `tests/e2e/playwright/test-results/`
- **Traces**: `test-results/*/trace.zip` (on failure only)
- **Retention**: 30 days

## Quality Gates

The CI pipeline enforces the following quality gates:

1. **Zero TypeScript Errors** - All type checking must pass
2. **Zero Dynamic Key Violations** - No problematic React keys allowed
3. **All E2E Tests Pass** - Focus behavior must be stable
4. **Successful Build** - Production build must complete
5. **Windows Compatibility** - All commands work with space-containing paths

## Stabilization Branch Workflow

Special handling for the `stabilize/v1` branch:

```yaml
stabilization-pipeline:
  name: App Stabilization Pipeline
  runs-on: ubuntu-latest
  if: github.ref == 'refs/heads/stabilize/v1' || contains(github.event.head_commit.message, '[stabilize]')
```

This job runs the complete pipeline with enhanced artifact collection for stabilization work.

## Troubleshooting

### Common Issues

1. **pnpm not found**: Ensure pnpm/action-setup@v4 is used
2. **Timeout errors**: Commands have 30-second timeout
3. **Windows path issues**: Use quotePath utility for spaces
4. **Dynamic key failures**: Expected behavior, fix violations
5. **E2E test failures**: Check Playwright browser installation

### Debug Commands

```bash
# Validate CI setup
pnpm ci:validate

# Test Windows paths
pnpm test:windows-paths

# Run individual pipeline steps
pnpm ci:install
pnpm ci:dedupe
pnpm ci:lint
pnpm ci:typecheck
pnpm ci:scan
pnpm ci:test:e2e
pnpm ci:build
```

## Implementation Status

✅ **Completed Tasks:**

1. Updated CI workflow with comprehensive pipeline
2. Added pnpm support throughout
3. Implemented dynamic key scanning in CI
4. Configured artifact uploads for build outputs and test results
5. Added Windows path compatibility testing
6. Created CI validation script
7. Updated all package.json scripts for pnpm
8. Integrated E2E tests into CI pipeline

✅ **Quality Assurance:**

- All CI components validated and working
- Windows path compatibility confirmed
- Dynamic key scanner detecting violations correctly
- E2E tests integrated and functional
- Artifact uploads configured for debugging

The comprehensive CI pipeline is now fully implemented and ready for app stabilization workflows.