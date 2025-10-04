# Enterprise Platform Transformation - Implementation Tasks

## Phase 1: Unified Design System Foundation

- [x] 1. Establish Complete Tailwind Token System


  - Update apps/web/tailwind.config.cjs with brand tokens (primary, elevated, surface, accent, paper, gray)
  - Add state colors (success, warn, danger) and typography (Inter font family)
  - Implement spacing rhythm, border radius, and shadow elevation system
  - Add focus ring token and transition duration tokens
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 2. Create Global CSS Foundation


  - Update apps/web/src/styles/globals.css with body backgrounds (brand.paper for marketing, brand.surface for app)
  - Implement .focus-ring class using shadow-focus token
  - Add prefers-reduced-motion support for accessibility
  - Remove all legacy CSS classes and raw hex codes
  - _Requirements: 1.4, 1.7, 6.5_

- [x] 3. Build Brand Configuration System

  - Create apps/web/src/content/brand.json with APP_NAME, COMPANY_NAME, TAGLINE
  - Implement brand token validation utilities
  - Set up TypeScript definitions for design tokens
  - Create brand consistency checking tools
  - _Requirements: 1.1, 10.1_

## Phase 2: Complete UI Kit Component Library

- [x] 4. Build Core UI Kit Components



  - Create apps/web/src/components/ui/Button.tsx with variants (primary, secondary, ghost) and 48px height
  - Implement Input.tsx/Textarea.tsx/Select.tsx with labels, helper text, and error states using state.danger
  - Build Checkbox.tsx/Radio.tsx/Switch.tsx with full keyboard and accessibility support
  - Add password visibility toggle to Input component
  - _Requirements: 5.1, 5.2, 5.7_

- [x] 5. Build Layout & Display Components


  - Create Card.tsx with subtle border and shadow-elev-1, hover to elev-2
  - Implement Badge.tsx for priorities and statuses using state colors
  - Build Tabs.tsx with underline style and auto scroll on overflow
  - Create Table.tsx with sticky header, dense rows, and EmptyState slot
  - _Requirements: 5.3, 5.4_

- [x] 6. Build Overlay & Feedback Components


  - Create Modal.tsx/Drawer.tsx with focus trap, ESC close, and ARIA properties
  - Implement Toast.tsx with 4 types (info/success/warn/error) positioned top-right
  - Build Skeleton.tsx for loading placeholders instead of blank states
  - Create EmptyState.tsx with icon, title, supporting copy, and primary CTA
  - _Requirements: 5.4, 5.5_

- [x] 7. Build Navigation & Utility Components


  - Create PageHeader.tsx with title, subtitle, actions, and breadcrumb slot
  - Implement CommandPalette.tsx stub that opens on ⌘K/Ctrl+K
  - Build ShortcutsDialog.tsx for keyboard help with ? key activation
  - Ensure all components consume only brand tokens with NO raw hex codes
  - _Requirements: 5.6, 5.7_

## Phase 3: Page Templates & Layout System

- [x] 8. Build AppShell Layout Component




  - Create apps/web/src/components/layout/AppShell.tsx with left nav on brand.primary
  - Implement main area with bg-brand.surface and collapsible navigation for small screens
  - Add global search integration and user menu with consistent styling
  - Integrate CommandPalette component with ⌘K activation
  - _Requirements: 3.1, 3.3, 3.6_

- [x] 9. Create Page Template System


  - Build apps/web/src/pages/_templates/CrudListPage.tsx with PageHeader, filters, and Table
  - Create CrudDetailPage.tsx with 2-column forms and activity panels
  - Implement DashboardPage.tsx with compact KPI row and 2-grid layout
  - Build DocsPage.tsx with editor toolbar and export button grouping
  - _Requirements: 7.1, 7.2, 7.3_

- [x] 10. Build Specialized Page Templates



  - Create FlowsPage.tsx with canvas area and side panel using Card components
  - Implement consistent navigation with keyboard shortcuts (N, /, G+P, G+B, ⌘K, ?)
  - Add theme toggle stub and consistent dropdown styling throughout
  - Ensure all templates use PageHeader component with proper slots
  - _Requirements: 7.4, 3.2, 3.6_

## Phase 4: Authentication & App Page Refactoring

- [x] 11. Refactor Authentication Pages



  - Update src/pages/auth/Login.tsx to use Card, Input, Button components with brand tokens
  - Remove all debug text ("Focus Debug") and marketing navigation elements
  - Implement helper text and error states using tokenized colors (state.danger)
  - Add proper ARIA labels and focus management using shadow-focus token
  - _Requirements: 2.1, 2.3, 2.7_

- [x] 12. Transform Home Page to Enterprise Dashboard



  - Refactor src/pages/app/Home.tsx to use DashboardPage template
  - Replace "Welcome back, !" with data-driven headers using brand.json
  - Implement My Work, Team Activity, Quick Create using Card and Button components
  - Add compact insights tiles using Badge components for status indicators
  - _Requirements: 4.1, 4.2, 4.3, 4.5_

- [x] 13. Refactor Projects & Task Management Pages



  - Update Projects/Boards/Tasks pages to use CrudListPage and CrudDetailPage templates
  - Implement task drawer using Drawer component with Tabs (Details/Subtasks/Comments/Attachments/History)
  - Use Button primary (brand.accent) for CTAs and state.danger for destructive actions
  - Add EmptyState components with proper messaging and next actions
  - _Requirements: 7.1, 7.2, 5.4_

- [x] 14. Transform Documents & Flows Pages





  - Refactor Docs pages to use DocsPage template with editor toolbar
  - Update Flows pages to use FlowsPage template with canvas and properties panel
  - Group export buttons on the right using consistent Button components
  - Ensure all panels use Card components with proper elevation
  - _Requirements: 7.3, 7.4_

## Phase 5: Reports, Admin & Marketing Page Polish

- [x] 15. Refactor Reports & Analytics Pages


  - Update Reports pages to use DashboardPage template with compact charts
  - Remove loud gradients and use subtle brand token-based styling
  - Implement consistent Table components with proper empty states
  - Add export functionality using grouped Button components
  - _Requirements: 7.5, 5.3_

- [x] 16. Transform Admin & Settings Pages


  - Refactor Admin pages to use segmented controls and forms with Input/Select/Switch components
  - Implement sticky save bars with consistent Button styling
  - Use proper form validation with helper text and error states
  - Add settings organization using Card components and proper spacing
  - _Requirements: 7.6, 5.1_

- [x] 17. Polish Marketing & Landing Pages


  - Update landing pages with consistent py-20/py-12 padding using spacing tokens
  - Replace all non-token colors with proper brand system usage
  - Ensure CTAs use Button primary component with brand.accent colors
  - Eliminate layout shift on header/logo rendering
  - _Requirements: 8.1, 8.2, 8.3, 8.5_

- [x] 18. Implement Consistent Dialog & Toast System



  - Replace all ad-hoc modals with Modal/Drawer components throughout the app
  - Implement Toast component usage for all feedback messages
  - Ensure proper focus management and keyboard navigation in all overlays
  - Add consistent ARIA labeling and screen reader support
  - _Requirements: 5.4, 6.2, 6.3_

## Phase 6: Quality Assurance & Automated Checks

- [x] 19. Implement Token Validation & CI Checks



  - Create scripts/check-tokens.ts to fail build on raw hex colors in src/
  - Add Lighthouse CI for Auth & Home pages with A11y ≥95, Performance ≥90, Best Practices ≥90
  - Implement E2E tests for login flow, task creation, drawer opening, and doc saving
  - Add automated checks for focus ring visibility and keyboard navigation
  - _Requirements: 9.1, 9.2, 9.3, 9.5_

- [x] 20. Comprehensive Accessibility Implementation





  - Add ARIA labels for all icon-only buttons and interactive elements
  - Implement aria-live regions for Toast components and dynamic content
  - Ensure all interactive elements are reachable via TAB with visible focus rings
  - Add screen reader testing and semantic markup validation
  - _Requirements: 6.1, 6.2, 6.3_

- [x] 21. Performance Optimization & Bundle Management






  - Optimize CSS bundle to ≤ 100KB with efficient token usage
  - Implement code splitting and lazy loading for improved paint times
  - Add prefers-reduced-motion support for all animations
  - Ensure no 404 assets and consistent performance across pages
  - _Requirements: 6.4, 6.5, 6.6_

- [x] 22. Legacy Code Cleanup & Consistency





  - Remove all legacy CSS classes and ad-hoc styling throughout the codebase
  - Run codemod to replace old buttons/inputs with new UI kit components
  - Eliminate "Welcome back, !" and debug strings with data-driven content
  - Ensure consistent PageHeader usage and unified visual hierarchy
  - _Requirements: 1.7, 7.7_

## Phase 7: Documentation & Design System Governance

- [x] 23. Create Comprehensive Design System Documentation



  - Build DESIGN_SYSTEM.md documenting all tokens, components, and usage patterns
  - Add component examples with proper token usage and accessibility guidelines
  - Document keyboard interaction standards and focus management patterns
  - Create governance guidelines for design system evolution and maintenance
  - _Requirements: 10.1, 10.2, 10.4_

- [x] 24. Build Component Documentation & Examples






  - Create interactive component examples showing all variants and states
  - Document proper composition patterns and token application
  - Add accessibility examples and screen reader testing guidelines
  - Build developer onboarding materials for design system usage
  - _Requirements: 10.2, 10.3, 10.6_

- [x] 25. Implement Design System Governance





  - Create clear patterns for extending components while maintaining consistency
  - Document review processes for design system changes
  - Add training materials for proper component usage and token application
  - Establish maintenance procedures for long-term design system health
  - _Requirements: 10.3, 10.5, 10.6_

- [x] 26. Final Quality Assurance & Polish





  - Conduct comprehensive cross-browser testing and compatibility validation
  - Perform final accessibility audit with both automated and manual testing
  - Validate performance benchmarks and optimize any remaining bottlenecks
  - Ensure complete elimination of raw hex codes and legacy styling
  - _Requirements: 9.4, 9.5, 6.1, 1.7_

