/**
 * Emergency Stubs Tests
 * Verify that emergency stubs work correctly and prevent app crashes
 */

import React from 'react';
import { render } from '@testing-library/react';
import { 
  DocumentEditorStub, 
  KanbanBoardStub, 
  HomePageStub,
  EMERGENCY_STUBS 
} from '../EmergencyStubs';
import { ComponentStubBoundary } from '../ComponentStubBoundary';
import { emergencyStubManager } from '../../utils/emergencyStubManager';

// Mock console.warn to capture stub warnings
const mockConsoleWarn = jest.fn();
const originalConsoleWarn = console.warn;

beforeEach(() => {
  console.warn = mockConsoleWarn;
  mockConsoleWarn.mockClear();
  emergencyStubManager.clearFailures();
});

afterEach(() => {
  console.warn = originalConsoleWarn;
});

describe('Emergency Stubs', () => {
  test('DocumentEditorStub renders null and logs warning', () => {
    const { container } = render(<DocumentEditorStub />);
    
    expect(container.firstChild).toBeNull();
    expect(mockConsoleWarn).toHaveBeenCalledWith(
      expect.stringContaining('[EMERGENCY STUB] DocumentEditor failed to load')
    );
  });

  test('KanbanBoardStub renders null and logs warning', () => {
    const { container } = render(<KanbanBoardStub />);
    
    expect(container.firstChild).toBeNull();
    expect(mockConsoleWarn).toHaveBeenCalledWith(
      expect.stringContaining('[EMERGENCY STUB] KanbanBoard failed to load')
    );
  });

  test('HomePageStub renders null and logs warning with ticket ID', () => {
    const { container } = render(<HomePageStub />);
    
    expect(container.firstChild).toBeNull();
    expect(mockConsoleWarn).toHaveBeenCalledWith(
      expect.stringContaining('(Ticket: STAB-009)')
    );
  });

  test('All emergency stubs are available in EMERGENCY_STUBS object', () => {
    expect(EMERGENCY_STUBS.DocumentEditor).toBeDefined();
    expect(EMERGENCY_STUBS.KanbanBoard).toBeDefined();
    expect(EMERGENCY_STUBS.HomePage).toBeDefined();
    expect(EMERGENCY_STUBS.TemplatesPage).toBeDefined();
    expect(EMERGENCY_STUBS.AdminPage).toBeDefined();
    
    // Verify all stubs are React components
    Object.values(EMERGENCY_STUBS).forEach(StubComponent => {
      expect(typeof StubComponent).toBe('function');
    });
  });
});

describe('ComponentStubBoundary', () => {
  // Component that throws an error for testing
  const FailingComponent: React.FC = () => {
    throw new Error('Test component failure');
  };

  test('catches component errors and renders stub', () => {
    const { container } = render(
      <ComponentStubBoundary componentName="TestComponent">
        <FailingComponent />
      </ComponentStubBoundary>
    );

    // Should render null (stub behavior)
    expect(container.firstChild).toBeNull();
    
    // Should have logged the component failure
    expect(emergencyStubManager.hasComponentFailed('TestComponent')).toBe(true);
  });

  test('renders children normally when no error occurs', () => {
    const WorkingComponent: React.FC = () => <div>Working component</div>;
    
    const { getByText } = render(
      <ComponentStubBoundary componentName="WorkingComponent">
        <WorkingComponent />
      </ComponentStubBoundary>
    );

    expect(getByText('Working component')).toBeInTheDocument();
    expect(emergencyStubManager.hasComponentFailed('WorkingComponent')).toBe(false);
  });

  test('uses custom fallback component when provided', () => {
    const CustomFallback: React.FC = () => <div>Custom fallback</div>;
    
    const { getByText } = render(
      <ComponentStubBoundary 
        componentName="TestComponent" 
        fallback={CustomFallback}
      >
        <FailingComponent />
      </ComponentStubBoundary>
    );

    expect(getByText('Custom fallback')).toBeInTheDocument();
  });
});

describe('Emergency Stub Manager', () => {
  test('tracks component failures', () => {
    const error = new Error('Test error');
    
    emergencyStubManager.handleComponentFailure('TestComponent', error);
    
    expect(emergencyStubManager.hasComponentFailed('TestComponent')).toBe(true);
    expect(emergencyStubManager.getFailedComponents()).toContain('TestComponent');
    expect(emergencyStubManager.getFailureHistory()).toHaveLength(1);
  });

  test('generates failure report', () => {
    const error = new Error('Test error');
    emergencyStubManager.handleComponentFailure('TestComponent', error);
    
    const report = emergencyStubManager.generateFailureReport();
    
    expect(report).toContain('EMERGENCY STUB MANAGER REPORT');
    expect(report).toContain('Total Failed Components: 1');
    expect(report).toContain('TestComponent');
  });

  test('clears failures correctly', () => {
    const error = new Error('Test error');
    emergencyStubManager.handleComponentFailure('TestComponent', error);
    
    expect(emergencyStubManager.getFailedComponents()).toHaveLength(1);
    
    emergencyStubManager.clearFailures();
    
    expect(emergencyStubManager.getFailedComponents()).toHaveLength(0);
    expect(emergencyStubManager.getFailureHistory()).toHaveLength(0);
  });
});