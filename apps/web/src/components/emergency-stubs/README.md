# Emergency Component Stubs

Emergency component stubs are safe placeholder components that prevent app crashes when components fail to load or render. They return `null` with `console.warn` messages and are designed to keep the application functional during the stabilization process.

## Overview

During app stabilization, some components may fail due to TypeScript errors, missing dependencies, or other issues. Emergency stubs ensure that:

1. **App doesn't crash** - Failed components are replaced with safe stubs
2. **Failures are logged** - All component failures are tracked and reported
3. **Development continues** - Developers can work on fixes while app remains functional
4. **Easy monitoring** - Visual indicators show which stubs are active

## Quick Start

### 1. Automatic Error Boundaries

Wrap potentially failing components with `ComponentStubBoundary`:

```tsx
import { ComponentStubBoundary } from './components/emergency-stubs';

<ComponentStubBoundary componentName="DocumentEditor">
  <DocumentEditor {...props} />
</ComponentStubBoundary>
```

### 2. HOC Wrapper (Recommended)

Use the higher-order component for cleaner code:

```tsx
import { withStubBoundary } from './components/emergency-stubs';

const SafeDocumentEditor = withStubBoundary(DocumentEditor, 'DocumentEditor');

// Use SafeDocumentEditor instead of DocumentEditor
<SafeDocumentEditor {...props} />
```

### 3. Direct Stub Usage

Use stubs directly when needed:

```tsx
import { EMERGENCY_STUBS } from './components/emergency-stubs';

const DocumentEditor = EMERGENCY_STUBS.DocumentEditor;
```

## Available Stubs

### Critical Priority
- **HomePage** (STAB-009) - Landing page with 38 TypeScript errors
- **FocusDebugger** (STAB-012) - Focus monitoring utility
- **FocusProductionMonitor** (STAB-013) - Production focus monitoring

### High Priority
- **DocumentEditor** (STAB-001) - Collaborative document editor
- **KanbanBoard** (STAB-002) - Drag-drop kanban functionality
- **DocumentStudioPage** (STAB-006) - Document editing interface
- **TemplatesPage** (STAB-007) - Template management interface

### Medium Priority
- **ProcessFlowDiagram** (STAB-003) - SVG flow diagrams
- **TemplateBuilder** (STAB-004) - Visual template designer
- **TaskDrawer** (STAB-005) - Task management interface
- **AdminPage** (STAB-008) - Admin dashboard
- **BADashboardPage** (STAB-014) - Business analyst dashboard
- **PMDashboardPage** (STAB-015) - Project manager dashboard
- **ProcessAnalystDashboardPage** (STAB-016) - Process analyst dashboard
- **SolutionArchitectDashboardPage** (STAB-017) - Solution architect dashboard
- **AnalyticsPage** (STAB-018) - Analytics dashboard
- **MonitoringPage** (STAB-019) - Monitoring dashboard

### Low Priority
- **PWAInstallPrompt** (STAB-010) - PWA installation prompt
- **OfflineIndicator** (STAB-011) - Offline status indicator

## Development Tools

### Stub Status Indicator

Visual indicator showing active stubs during development:

```tsx
import { StubStatusIndicator } from './components/emergency-stubs';

<StubStatusIndicator position="bottom-right" />
```

Features:
- Shows number of active stubs
- Lists failed components
- Highlights critical failures
- Provides debugging tools
- Auto-hides in production

### Emergency Stub Manager

Programmatic access to stub status:

```tsx
import { useEmergencyStubStatus } from './components/emergency-stubs';

const { failedComponents, failureCount, hasFailures, generateReport } = useEmergencyStubStatus();
```

## Configuration

### Stub Configuration

All stubs are configured in `emergencyStubConfig.ts`:

```tsx
export const STUB_CONFIGURATIONS: Record<string, StubConfig> = {
  DocumentEditor: {
    componentName: 'DocumentEditor',
    stubName: 'DocumentEditor',
    reason: '17 TypeScript errors - complex collaborative features',
    ticketId: 'STAB-001',
    priority: 'high',
    category: 'ui',
    estimatedFixTime: '2-3 days',
    dependencies: ['theme system', 'collaborative features'],
  },
  // ... more configurations
};
```

### Custom Stubs

Create custom stubs for your components:

```tsx
export const MyComponentStub: React.FC = () => (
  <EmergencyStub 
    componentName="MyComponent" 
    reason="Custom component failure reason"
    ticketId="STAB-XXX"
  />
);
```

## Integration Examples

### App-Level Integration

```tsx
import { ComponentStubBoundary, StubStatusIndicator } from './components/emergency-stubs';

export const App: React.FC = () => (
  <Router>
    <Routes>
      <Route 
        path="/" 
        element={
          <ComponentStubBoundary componentName="HomePage">
            <HomePage />
          </ComponentStubBoundary>
        } 
      />
      {/* More routes... */}
    </Routes>
    
    <StubStatusIndicator position="bottom-right" />
  </Router>
);
```

### Component-Level Integration

```tsx
import { withStubBoundary } from './components/emergency-stubs';

const MyComponent: React.FC = () => {
  // Component implementation
};

export default withStubBoundary(MyComponent, 'MyComponent');
```

## Monitoring and Debugging

### Console Logging

All stub activations are logged to console:

```
[EMERGENCY STUB] DocumentEditor failed to load: 17 TypeScript errors - complex collaborative features (Ticket: STAB-001)
```

### Failure Reports

Generate detailed failure reports:

```tsx
import { emergencyStubManager } from './components/emergency-stubs';

console.log(emergencyStubManager.generateFailureReport());
```

### Configuration Summary

View stub configuration summary:

```tsx
import { generateStubSummary } from './components/emergency-stubs';

console.log(generateStubSummary());
```

## Best Practices

### 1. Use HOC Wrapper
Prefer `withStubBoundary` over manual boundaries for cleaner code.

### 2. Meaningful Component Names
Use descriptive component names for better debugging.

### 3. Custom Error Handlers
Add custom error handlers for important components:

```tsx
<ComponentStubBoundary 
  componentName="CriticalComponent"
  onError={(error, errorInfo) => {
    // Send to error reporting service
    errorReportingService.report(error, errorInfo);
  }}
>
  <CriticalComponent />
</ComponentStubBoundary>
```

### 4. Production Considerations
- Stubs automatically hide in production
- Use `showInProduction={true}` only for debugging
- Monitor stub usage in development

### 5. Testing
Test that stubs work correctly:

```tsx
import { render } from '@testing-library/react';
import { DocumentEditorStub } from './components/emergency-stubs';

test('stub renders null and logs warning', () => {
  const { container } = render(<DocumentEditorStub />);
  expect(container.firstChild).toBeNull();
});
```

## Troubleshooting

### Stub Not Working
1. Check component name matches configuration
2. Verify stub is imported correctly
3. Check console for error messages

### Missing Stub
1. Add stub to `EmergencyStubs.tsx`
2. Update `EMERGENCY_STUBS` object
3. Add configuration to `emergencyStubConfig.ts`

### Performance Issues
1. Stubs are lightweight (return null)
2. Manager limits failure history to 100 entries
3. Status indicator updates every 5 seconds

## Files Structure

```
apps/web/src/components/emergency-stubs/
├── EmergencyStubs.tsx              # Core stub components
├── ComponentStubBoundary.tsx       # Error boundary
├── StubStatusIndicator.tsx         # Development indicator
├── AppWithStubs.example.tsx        # Integration examples
├── README.md                       # This file
├── __tests__/
│   └── EmergencyStubs.test.tsx     # Tests
└── index.ts                        # Exports

apps/web/src/utils/
└── emergencyStubManager.ts         # Stub management

apps/web/src/config/
└── emergencyStubConfig.ts          # Configuration
```

## Next Steps

1. **Fix Components**: Use ticket IDs to track and fix failing components
2. **Remove Stubs**: Remove stubs as components are fixed
3. **Monitor Usage**: Use development tools to track stub usage
4. **Update Documentation**: Keep stub configurations up to date

For more information, see the stabilization report in `apps/web/STABILIZE_REPORT.md`.