/**
 * Simple Command Palette Test
 * Basic test to verify command palette functionality
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { CommandPalette } from '../components/ui/CommandPalette';

// Mock react-router-dom
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <BrowserRouter>
    {children}
  </BrowserRouter>
);

describe('CommandPalette - Simple Test', () => {
  it('renders when open', () => {
    render(
      <TestWrapper>
        <CommandPalette 
          open={true} 
          onOpenChange={vi.fn()} 
          placeholder="Test placeholder" 
        />
      </TestWrapper>
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(
      <TestWrapper>
        <CommandPalette 
          open={false} 
          onOpenChange={vi.fn()} 
          placeholder="Test placeholder" 
        />
      </TestWrapper>
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});