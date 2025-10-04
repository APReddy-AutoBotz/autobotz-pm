# App Stabilization Requirements

## Introduction

This spec addresses the critical need to stabilize the application by creating a dedicated stabilization branch, fixing continuous typing focus loss, resolving compile/runtime errors, cleaning up dependencies, and establishing smoke E2E tests to prevent regressions. The goal is to produce a working dev server and production build with comprehensive error resolution.

## Requirements

### Requirement 1: Branch Management and Preflight

**User Story:** As a developer, I want to create a stabilization branch with a comprehensive preflight report, so that I can track the current state and all fixes applied during stabilization.

#### Acceptance Criteria

1. WHEN creating the stabilization branch THEN it SHALL be named "stabilize/v1"
2. WHEN starting stabilization THEN a preflight report SHALL be created at "apps/web/STABILIZE_REPORT.md"
3. WHEN documenting the current state THEN all existing errors and warnings SHALL be captured in the preflight report
4. WHEN tracking progress THEN the report SHALL be updated with before/after error counts
5. WHEN completing stabilization THEN the report SHALL include a summary of all fixes applied

### Requirement 2: Dependency and Configuration Management

**User Story:** As a developer, I want clean, aligned dependencies and TypeScript/JSX configuration, so that the build system works reliably without version conflicts.

#### Acceptance Criteria

1. WHEN checking Node version THEN it SHALL be Node ≥18
2. WHEN managing packages THEN PNPM SHALL be used consistently across the workspace
3. WHEN installing dependencies THEN "pnpm install" and "pnpm -w dedupe" SHALL run successfully
4. WHEN configuring TypeScript THEN "jsx": "react-jsx" SHALL be set in apps/web/tsconfig.json
5. WHEN configuring TypeScript THEN "lib" SHALL include "DOM" and "skipLibCheck": true SHALL be set
6. WHEN checking React plugin THEN Vite React plugin SHALL be present and configured
7. WHEN verifying React versions THEN there SHALL be no duplicate React imports across packages

### Requirement 3: Build and Type Error Resolution

**User Story:** As a developer, I want all TypeScript and build errors resolved, so that the application compiles successfully without warnings.

#### Acceptance Criteria

1. WHEN running "pnpm -w typecheck" THEN it SHALL complete without TypeScript errors
2. WHEN running "pnpm -w build" THEN it SHALL complete successfully without build errors
3. WHEN encountering "[plugin:vite:react-babel] Missing initializer" errors THEN they SHALL be resolved
4. WHEN finding anonymous const parameter lists THEN they SHALL be replaced with named identifiers
5. WHEN checking exports THEN every "export * from './X'" SHALL have real exports in the target file
6. WHEN verifying components THEN there SHALL be no duplicate default exports

### Requirement 4: Input Focus Stability

**User Story:** As a user, I want to type continuously in all input fields without losing focus, so that I can enter text naturally without having to re-click for each character.

#### Acceptance Criteria

1. WHEN implementing focus utilities THEN "apps/web/src/lib/dom/isTypingContext.ts" SHALL be created
2. WHEN checking typing context THEN the utility SHALL detect input, textarea, and contenteditable elements
3. WHEN handling global keyboard shortcuts THEN they SHALL early return when user is typing in a field
4. WHEN normalizing keys THEN they SHALL be converted to lowercase without preventDefault during typing
5. WHEN using input keys THEN dynamic keys tied to values or array indices SHALL be eliminated
6. WHEN managing controlled inputs THEN all text inputs SHALL use "value={state ?? ''}" with proper onChange
7. WHEN implementing autofocus THEN it SHALL only focus on first mount using useEffect
8. WHEN using React Hook Form THEN "shouldUnregister: false" and stable defaultValue SHALL be configured

### Requirement 5: Component Stability and Re-render Prevention

**User Story:** As a developer, I want components to avoid unnecessary re-renders that steal focus, so that user input remains stable during typing.

#### Acceptance Criteria

1. WHEN finding input remount issues THEN "<input key={value|index} ...>" patterns SHALL be fixed
2. WHEN keying parent elements THEN stable IDs SHALL be used instead of array indices
3. WHEN preventing re-renders THEN React.memo SHALL be applied to heavy form rows
4. WHEN managing effects THEN focus-stealing effects during typing SHALL be removed
5. WHEN handling uncontrolled/controlled flips THEN they SHALL be prevented
6. WHEN cleaning up effects THEN focus-related event listeners SHALL be properly removed

### Requirement 6: Smoke E2E Testing

**User Story:** As a developer, I want automated E2E tests for critical user flows, so that regressions in login and form functionality are caught early.

#### Acceptance Criteria

1. WHEN setting up E2E testing THEN Playwright or Cypress SHALL be configured
2. WHEN testing login typing THEN users SHALL be able to type email continuously without re-clicking
3. WHEN testing form creation THEN users SHALL be able to type full titles without interruption
4. WHEN running E2E tests THEN they SHALL be integrated into package.json scripts
5. WHEN adding to CI THEN E2E tests SHALL be included in GitHub Actions workflow if present

### Requirement 7: Build Verification and Emergency Fallbacks

**User Story:** As a developer, I want the application to load reliably even if some components fail, so that users can access core functionality during stabilization.

#### Acceptance Criteria

1. WHEN running typecheck THEN it SHALL pass without errors
2. WHEN running build THEN it SHALL complete successfully
3. WHEN starting dev server THEN main routes SHALL load without crashes
4. WHEN components fail THEN emergency stubs SHALL be implemented with console.warn
5. WHEN tracking stubs THEN they SHALL be documented in STABILIZE_REPORT.md with tickets for proper fixes

### Requirement 8: Production Readiness

**User Story:** As a user, I want a stable production build that works reliably, so that the application can be deployed without critical issues.

#### Acceptance Criteria

1. WHEN building for production THEN the build SHALL complete without errors
2. WHEN running the production build THEN core functionality SHALL work correctly
3. WHEN testing critical paths THEN login and basic form operations SHALL function properly
4. WHEN documenting changes THEN a changelog summary SHALL be provided
5. WHEN committing changes THEN the message SHALL follow the format "chore(stabilize): fix input focus + compile errors, add e2e, working build"

### Requirement 9: Toolchain Hardening and Configuration Lock-down

**User Story:** As a developer, I want locked-down toolchain configuration with strict linting and type checking, so that code quality issues are caught early and prevented.

#### Acceptance Criteria

1. WHEN pinning dependencies THEN exact versions SHALL be used with "packageManager": "pnpm@<current>" and "engines": { "node": ">=18.18" }
2. WHEN configuring workspace THEN .nvmrc (18 LTS) and pnpm-workspace.yaml SHALL be present
3. WHEN setting TypeScript strictness THEN "noImplicitAny": true and "noUncheckedIndexedAccess": true SHALL be enabled
4. WHEN creating base config THEN tsconfig.base.json SHALL be created in repo root with apps extending it
5. WHEN configuring ESLint THEN react-hooks/rules-of-hooks: error, jsx-a11y/no-autofocus: error SHALL be enforced
6. WHEN preventing dynamic keys THEN no-restricted-syntax SHALL disallow key={index} and key={value} on inputs
7. WHEN setting up pre-commit THEN husky SHALL run lint --fix and typecheck
8. WHEN configuring Vite THEN @vitejs/plugin-react SHALL be present with optimizeDeps.include for common libs

### Requirement 10: Input Focus Enforcement and Error Boundaries

**User Story:** As a developer, I want unbreakable input focus behavior with automated scanning and error boundaries, so that focus issues cannot be reintroduced and component failures don't crash the app.

#### Acceptance Criteria

1. WHEN scanning for violations THEN scripts/scan-dynamic-keys.ts SHALL fail CI if it finds dynamic keys on inputs
2. WHEN centralizing focus guards THEN isTypingContext() SHALL be imported in all keyboard listeners
3. WHEN handling component errors THEN AppErrorBoundary.tsx SHALL wrap the app shell with soft fallbacks
4. WHEN logging errors THEN unknown component errors SHALL be logged while rendering fallbacks
5. WHEN preventing regressions THEN the scan script SHALL be run in CI to catch violations

### Requirement 11: Comprehensive E2E Testing with Playwright

**User Story:** As a developer, I want comprehensive E2E tests that catch focus regressions and shortcut conflicts, so that user experience remains stable across releases.

#### Acceptance Criteria

1. WHEN configuring Playwright THEN it SHALL run headless by default with traces and screenshots on failure
2. WHEN testing auth flow THEN continuous typing SHALL work including Backspace/Arrow keys maintaining focus
3. WHEN testing shortcuts THEN global shortcuts SHALL NOT trigger while typing in inputs (Cmd/Ctrl+K, /)
4. WHEN testing forms THEN multi-field forms SHALL preserve focus when toggling side panels/tabs
5. WHEN running Lighthouse CI THEN accessibility score SHALL be ≥95 on /auth/login and /app routes

### Requirement 12: Windows Path Handling and CI Pipeline

**User Story:** As a developer working on Windows with spaces in paths, I want all scripts and CI to handle paths correctly, so that builds work reliably regardless of repository location.

#### Acceptance Criteria

1. WHEN updating scripts THEN all paths SHALL be quoted to handle spaces in "C:\PM Tool"
2. WHEN using spawn/process calls THEN repo paths SHALL be wrapped in quotes
3. WHEN running CI THEN steps SHALL include: install, dedupe, lint, typecheck, test:e2e, build, scan-dynamic-keys
4. WHEN CI fails THEN Playwright traces/screenshots and build artifacts SHALL be uploaded
5. WHEN validating Windows compatibility THEN dev/build/test commands SHALL succeed with spaces in repo path

### Requirement 13: Acceptance Criteria Enforcement

**User Story:** As a quality gate, I want automated enforcement of all stabilization criteria, so that the stabilized branch meets all requirements before merge.

#### Acceptance Criteria

1. WHEN running lint THEN there SHALL be no ESLint errors with jsx-a11y/no-autofocus and react-hooks/rules-of-hooks passing
2. WHEN running scan THEN scan-dynamic-keys.ts SHALL find 0 violations
3. WHEN testing shortcuts THEN E2E SHALL prove Cmd/Ctrl+K and / do not fire while typing
4. WHEN testing error handling THEN breaking non-critical components SHALL show ErrorBoundary fallback without app crash
5. WHEN validating Windows support THEN all commands SHALL succeed with repo path containing spaces

### Requirement 14: Documentation and Handoff

**User Story:** As a future developer, I want comprehensive documentation of all fixes applied, so that I can understand what was changed and why.

#### Acceptance Criteria

1. WHEN documenting fixes THEN STABILIZE_REPORT.md SHALL include summary of changes, ESLint rules, and TS options
2. WHEN tracking errors THEN before/after error counts SHALL be documented
3. WHEN providing reproduction steps THEN test procedures and scan-dynamic-keys.ts usage SHALL be outlined
4. WHEN linking evidence THEN Playwright traces for fixes SHALL be included
5. WHEN identifying remaining work THEN non-blocking TODOs SHALL be listed with proper fix tickets