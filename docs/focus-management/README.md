# Focus Management Documentation

This directory contains comprehensive documentation for managing input focus in the AutoBotZ PM platform.

## Contents

- [Best Practices](./best-practices.md) - Guidelines for implementing focus-safe components
- [Monitoring Guide](./monitoring.md) - Production monitoring and alerting setup
- [Troubleshooting Guide](./troubleshooting.md) - Common issues and solutions
- [Implementation Examples](./examples.md) - Code examples and patterns

## Quick Reference

### Key Components
- `StableFocusInput` - Focus-safe input wrapper
- `useFocusRestoration` - Hook for focus management
- `focusDebugger` - Development debugging utilities

### Monitoring Endpoints
- `/api/monitoring/focus-events` - Focus event tracking
- `/api/monitoring/focus-health` - System health checks

### Common Issues
- Input focus loss during typing
- Re-render causing component remounting
- Event handler conflicts
- CSS interference with focus behavior