import React from 'react';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { AdminPage } from '../AdminPage';

// Mock the hooks
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: '1', role: 'ADMIN', orgId: 'org1' },
  }),
}));

vi.mock('../../hooks/useApi', () => ({
  useApi: () => ({
    apiCall: vi.fn().mockResolvedValue({ data: [] }),
  }),
}));

// Mock the UI components
vi.mock('@autobotz-pm/ui', () => ({
  DataTable: ({ emptyMessage }: any) => <div>{emptyMessage}</div>,
  Modal: ({ children, isOpen }: any) => isOpen ? <div>{children}</div> : null,
  Button: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button>,
  Form: ({ children, onSubmit }: any) => <form onSubmit={onSubmit}>{children}</form>,
  FormField: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormInput: ({ value, onChange, ...props }: any) => (
    <input value={value} onChange={onChange} {...props} />
  ),
  FormSelect: ({ children, value, onChange }: any) => (
    <select value={value} onChange={onChange}>{children}</select>
  ),
  FormCheckbox: ({ label, checked, onChange }: any) => (
    <label>
      <input type="checkbox" checked={checked} onChange={onChange} />
      {label}
    </label>
  ),
}));

describe('AdminPage', () => {
  it('renders admin page for admin user', () => {
    render(<AdminPage />);
    
    expect(screen.getByText('Administration')).toBeInTheDocument();
    expect(screen.getByText('Members')).toBeInTheDocument();
    expect(screen.getByText('API Tokens')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('shows access denied for non-admin user', () => {
    // Mock non-admin user
    vi.mocked(require('../../hooks/useAuth').useAuth).mockReturnValue({
      user: { id: '1', role: 'MEMBER', orgId: 'org1' },
    });

    render(<AdminPage />);
    
    expect(screen.getByText('Access Denied')).toBeInTheDocument();
    expect(screen.getByText('You need administrator privileges to access this page.')).toBeInTheDocument();
  });
});