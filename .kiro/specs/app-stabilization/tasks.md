# Implementation Plan

- [x] 1. Create stabilization branch and preflight assessment





  - Create `stabilize/v1` branch from current main/master
  - Generate comprehensive preflight report at `apps/web/STABILIZE_REPORT.md`
  - Document current Node/PNPM versions and dependency state
  - Capture all existing TypeScript, build, and ESLint errors
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

- [x] 2. Pin dependencies and configure package manager





  - Update root `package.json` with exact `packageManager` and `engines` fields
  - Create `.nvmrc` file with Node 18 LTS version
  - Create `pnpm-workspace.yaml` if missing
  - Run `pnpm install` and `pnpm -w dedupe` to clean dependencies
  - Verify no duplicate React versions across packages
  - _Requirements: 2.1, 2.2, 2.3, 2.7_

- [x] 3. Create TypeScript base configuration and enhance strictness





  - Create `tsconfig.base.json` in repository root with strict settings
  - Update `apps/web/tsconfig.json` to extend base config
  - Enable `noImplicitAny: true` and `noUncheckedIndexedAccess: true`
  - Ensure `jsx: "react-jsx"`, `moduleResolution: "bundler"`, and `skipLibCheck: true`
  - Verify `lib` includes `DOM` and required libraries
  - _Requirements: 2.4, 2.5, 9.3, 9.4_

- [x] 4. Enhance ESLint configuration with React and accessibility rules





  - Add `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y` dependencies
  - Update `.eslintrc.json` with React and accessibility rules
  - Add `react-hooks/rules-of-hooks: error` and `jsx-a11y/no-autofocus: error`
  - Configure `no-restricted-syntax` to disallow `key={index}` and `key={value}` on inputs
  - Set up Prettier integration and `.editorconfig`
  - _Requirements: 9.5, 9.6, 13.1_

- [x] 5. Set up pre-commit hooks and Vite optimization





  - Install and configure Husky for pre-commit hooks
  - Add pre-commit script to run `lint --fix` and `typecheck`
  - Verify `@vitejs/plugin-react` is present in Vite config
  - Configure `optimizeDeps.include` for common libraries
  - Ensure single React version in Vite optimization
  - _Requirements: 9.7, 2.6_

- [x] 6. Run comprehensive build and type audit





  - Execute `pnpm -w typecheck` and capture all TypeScript errors
  - Execute `pnpm -w build` and capture all build errors
  - Document all errors in STABILIZE_REPORT.md under "Pre-fix errors" section
  - Categorize errors by type (missing initializer, export issues, type errors)
  - _Requirements: 3.1, 3.2, 1.3_

- [x] 7. Fix TypeScript missing initializer errors





  - Scan codebase for `[plugin:vite:react-babel] Missing initializer` patterns
  - Replace anonymous const parameter lists like `const ({ open }) => {}` with named identifiers
  - Convert to format: `const ComponentName: React.FC<Props> = ({ open, onOpenChange }) => { ... }`
  - Ensure proper default exports for all converted components
  - _Requirements: 3.3, 3.4_

- [x] 8. Resolve export and import inconsistencies





  - Find all `export * from './X'` statements and verify target files have real exports
  - Fix duplicate default exports across components
  - Ensure all component imports resolve correctly
  - Update index files to properly re-export components
  - _Requirements: 3.5, 3.6_

- [x] 9. Create typing context detection utility





  - Create `apps/web/src/lib/dom/isTypingContext.ts` with typing detection logic
  - Implement function to detect input, textarea, and contenteditable elements
  - Add utility to check if element is within typing context
  - Export utility for use in global keyboard handlers
  - _Requirements: 4.1, 4.2_

- [x] 10. Update global keyboard shortcut handlers





  - Find all global keyboard event handlers (Cmd+K palette, / quick search, etc.)
  - Import and use `isTypingContext()` utility in each handler
  - Add early return when `isTypingContext(e.target)` is true
  - Normalize keys to lowercase and avoid preventDefault during typing
  - _Requirements: 4.3, 4.4_

- [x] 11. Create dynamic key scanning script







  - Create `scripts/scan-dynamic-keys.ts` to detect problematic key usage
  - Scan for `<input key={value}`, `<input key={index}`, and similar patterns
  - Generate report of violations with file locations and suggestions
  - Configure script to fail CI if violations are found
  - _Requirements: 10.1, 13.2_

- [x] 12. Fix input component key and remount issues





  - Find and fix all `<input key={value|index} ...>` patterns
  - Replace with stable keys or remove key prop entirely
  - Ensure parent elements of form rows use stable IDs instead of array indices
  - Verify no components remount during user typing
  - _Requirements: 4.5, 5.1, 5.2_

- [x] 13. Implement stable controlled input patterns





  - Update all text inputs to use `value={state ?? ''}` with proper onChange
  - Remove effects that reset input values on each render
  - Prevent uncontrolled/controlled component flips
  - Ensure React Hook Form uses `shouldUnregister: false` and stable defaultValue
  - _Requirements: 4.6, 4.8, 5.4_

- [x] 14. Fix autofocus and focus-stealing effects





  - Update autofocus to only focus on first mount: `useEffect(() => { ref.current?.focus(); }, [])`
  - Remove effects that focus other elements during typing
  - Clean up focus-related event listeners in component unmount
  - Apply React.memo to heavy form rows to prevent re-renders
  - _Requirements: 4.7, 5.3, 5.5_

- [x] 15. Create App Error Boundary component





  - Create `apps/web/src/components/AppErrorBoundary.tsx`
  - Implement error boundary that wraps app shell with soft fallbacks
  - Add error logging and fallback UI rendering for component failures
  - Ensure unknown component errors don't crash the entire app
  - _Requirements: 10.3, 10.4_

- [x] 16. Set up Playwright E2E testing framework





  - Install and configure Playwright with headless default
  - Configure traces on failure and screenshots on failure
  - Set up test projects for different browsers
  - Create base test setup and utilities
  - _Requirements: 11.1_

- [x] 17. Implement authentication flow E2E tests





  - Create `apps/web/e2e/auth.spec.ts` for login typing tests
  - Test continuous typing in email field without re-clicking
  - Test Backspace and Arrow keys maintain focus during editing
  - Verify login form submission works after continuous typing
  - _Requirements: 6.2, 11.2_

- [x] 18. Create form creation E2E tests





  - Create `apps/web/e2e/form.spec.ts` for project/task creation forms
  - Test typing full titles without interruption or re-clicking
  - Test multi-field forms preserve focus when toggling UI elements
  - Verify form validation doesn't break focus behavior
  - _Requirements: 6.3, 11.4_

- [x] 19. Implement global shortcut blocking tests





  - Create `apps/web/e2e/shortcuts.spec.ts` for shortcut conflict testing
  - Test Cmd/Ctrl+K command palette doesn't trigger while typing
  - Test / quick search doesn't activate during input focus
  - Verify other global shortcuts are blocked during typing
  - _Requirements: 11.3, 13.3_

- [x] 20. Add E2E tests to package.json and CI





  - Update `package.json` scripts with E2E test commands
  - Integrate Playwright tests into existing CI workflow
  - Configure CI to upload test artifacts on failure
  - Ensure tests run in GitHub Actions if workflow exists
  - _Requirements: 6.4, 6.5_

- [x] 21. Handle Windows path compatibility





  - Update all scripts to quote paths containing spaces
  - Modify spawn/exec calls to handle `"C:\PM Tool"` path format
  - Test all npm/pnpm commands work with quoted paths
  - Verify dev, build, and test commands succeed with spaces in repo path
  - _Requirements: 12.1, 12.2, 12.5_

- [x] 22. Create comprehensive CI pipeline





  - Update CI workflow with: install, dedupe, lint, typecheck, test:e2e, build
  - Add `scripts/scan-dynamic-keys.ts` execution to CI
  - Configure artifact upload for Playwright traces and build outputs
  - Ensure all commands work on Windows with space-containing paths
  - _Requirements: 12.3, 12.4_

- [x] 23. Implement emergency component stubs





  - Identify components that may still fail after fixes
  - Create safe placeholder components that return null with console.warn
  - Document all stubs in STABILIZE_REPORT.md with tickets for proper fixes
  - Ensure app loads even if non-critical components fail
  - _Requirements: 7.4, 7.5, 13.4_

- [x] 24. Run final build verification and testing





  - Execute `pnpm -w typecheck` and verify no TypeScript errors
  - Execute `pnpm -w build` and verify successful production build
  - Run `pnpm -w dev` and test main routes load without crashes
  - Execute `pnpm -w test:e2e` and verify all E2E tests pass
  - _Requirements: 7.1, 7.2, 7.3_

- [x] 25. Validate production build and critical paths




  - Test production build serves correctly
  - Verify login flow works with continuous typing
  - Test basic form operations function properly
  - Validate core functionality works without critical issues
  - _Requirements: 8.1, 8.2, 8.3_

- [ ] 26. Complete STABILIZE_REPORT.md documentation


  - Document summary of all fixes applied during stabilization
  - Include before/after error counts and resolution details
  - Provide clear reproduction steps for testing fixes
  - List any non-blocking TODOs with proper ticket references
  - Document emergency stubs and plans for proper fixes
  - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5_

- [ ] 27. Final commit and handoff
  - Commit all changes with message: "chore(stabilize): fix input focus + compile errors, add e2e, working build"
  - Create changelog summary of stabilization work
  - Verify stabilize/v1 branch is ready for merge review
  - Document how to reproduce tests and run quality checks locally
  - _Requirements: 8.4, 8.5_