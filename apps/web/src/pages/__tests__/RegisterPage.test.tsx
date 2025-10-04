import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { RegisterPage } from '../RegisterPage';

// Mock the auth context
jest.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({
    register: jest.fn(),
  }),
}));

const renderWithRouter = (component: React.ReactElement) => {
  return render(
    <BrowserRouter>
      {component}
    </BrowserRouter>
  );
};

describe('RegisterPage', () => {
  it('should render registration form', () => {
    renderWithRouter(<RegisterPage />);
    
    expect(screen.getByText('Create your account')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your full name')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your email address')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter your organization name')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Enter your password/)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Confirm your password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
  });

  it('should show password mismatch error', async () => {
    renderWithRouter(<RegisterPage />);
    
    const passwordInput = screen.getByPlaceholderText(/Enter your password/);
    const confirmPasswordInput = screen.getByPlaceholderText('Confirm your password');
    const submitButton = screen.getByRole('button', { name: /create account/i });
    
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.change(confirmPasswordInput, { target: { value: 'different123' } });
    fireEvent.click(submitButton);
    
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
  });

  it('should show password length error', async () => {
    renderWithRouter(<RegisterPage />);
    
    const passwordInput = screen.getByPlaceholderText(/Enter your password/);
    const confirmPasswordInput = screen.getByPlaceholderText('Confirm your password');
    const submitButton = screen.getByRole('button', { name: /create account/i });
    
    fireEvent.change(passwordInput, { target: { value: 'short' } });
    fireEvent.change(confirmPasswordInput, { target: { value: 'short' } });
    fireEvent.click(submitButton);
    
    expect(screen.getByText('Password must be at least 8 characters long')).toBeInTheDocument();
  });

  it('should have link to login page', () => {
    renderWithRouter(<RegisterPage />);
    
    const loginLink = screen.getByText('sign in to your existing account');
    expect(loginLink).toBeInTheDocument();
    expect(loginLink.closest('a')).toHaveAttribute('href', '/login');
  });
});