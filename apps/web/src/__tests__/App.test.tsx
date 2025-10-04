import { render, screen } from '@testing-library/react';
import App from '../App';

// Mock the auth context to avoid complex setup
jest.mock('../contexts/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  useAuth: () => ({
    user: null,
    token: null,
    isLoading: false,
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
    refreshToken: jest.fn(),
  }),
}));

describe('App', () => {
  it('should render without crashing', () => {
    render(<App />);
    expect(screen.getByText('AutoBotZ PM')).toBeInTheDocument();
  });
});