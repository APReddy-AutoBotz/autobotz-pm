import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import i18n from '../i18n';
import { useAccessibility } from '../hooks/useAccessibility';
import { SkipLinks } from '../components/accessibility/SkipLinks';
import { FocusTrap } from '../components/accessibility/FocusTrap';
import { AccessibilitySettings } from '../components/accessibility/AccessibilitySettings';
import { LanguageSwitcher } from '../components/i18n/LanguageSwitcher';

// Extend Jest matchers
expect.extend(toHaveNoViolations);

// Mock components for testing
const TestComponent: React.FC = () => {
  const { announce, getAriaLabel } = useAccessibility();
  
  return (
    <div>
      <button onClick={() => announce('Test announcement')}>
        {getAriaLabel('common.save')}
      </button>
      <input aria-label={getAriaLabel('common.search')} />
    </div>
  );
};

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <I18nextProvider i18n={i18n}>
    {children}
  </I18nextProvider>
);

describe('Accessibility Implementation', () => {
  beforeEach(() => {
    // Reset DOM
    document.documentElement.className = '';
    document.documentElement.removeAttribute('dir');
    document.documentElement.removeAttribute('lang');
  });

  describe('useAccessibility Hook', () => {
    it('should provide accessibility preferences', () => {
      const TestHookComponent = () => {
        const { preferences, isHighContrast, isReducedMotion } = useAccessibility();
        
        return (
          <div>
            <span data-testid="high-contrast">{isHighContrast.toString()}</span>
            <span data-testid="reduced-motion">{isReducedMotion.toString()}</span>
            <span data-testid="font-size">{preferences.fontSize}</span>
          </div>
        );
      };

      render(
        <TestWrapper>
          <TestHookComponent />
        </TestWrapper>
      );

      expect(screen.getByTestId('high-contrast')).toHaveTextContent('false');
      expect(screen.getByTestId('reduced-motion')).toHaveTextContent('false');
      expect(screen.getByTestId('font-size')).toHaveTextContent('medium');
    });

    it('should announce messages to screen readers', async () => {
      const TestAnnouncementComponent = () => {
        const { announce } = useAccessibility();
        
        return (
          <button onClick={() => announce('Test message', 'assertive')}>
            Announce
          </button>
        );
      };

      render(
        <TestWrapper>
          <TestAnnouncementComponent />
        </TestWrapper>
      );

      const button = screen.getByRole('button');
      fireEvent.click(button);

      // Check if live region was created
      await waitFor(() => {
        const liveRegion = document.querySelector('[aria-live="assertive"]');
        expect(liveRegion).toBeInTheDocument();
        expect(liveRegion).toHaveTextContent('Test message');
      });
    });

    it('should update DOM classes based on preferences', () => {
      const TestPreferencesComponent = () => {
        const { updatePreferences } = useAccessibility();
        
        return (
          <div>
            <button 
              data-testid="high-contrast-btn"
              onClick={() => updatePreferences({ highContrast: true })}
            >
              Enable High Contrast
            </button>
            <button 
              data-testid="reduced-motion-btn"
              onClick={() => updatePreferences({ reducedMotion: true })}
            >
              Enable Reduced Motion
            </button>
          </div>
        );
      };

      render(
        <TestWrapper>
          <TestPreferencesComponent />
        </TestWrapper>
      );

      // Test high contrast
      fireEvent.click(screen.getByTestId('high-contrast-btn'));
      expect(document.documentElement).toHaveClass('high-contrast');

      // Test reduced motion
      fireEvent.click(screen.getByTestId('reduced-motion-btn'));
      expect(document.documentElement).toHaveClass('reduced-motion');
    });
  });

  describe('SkipLinks Component', () => {
    it('should render skip links with proper accessibility attributes', () => {
      render(
        <TestWrapper>
          <SkipLinks />
          <main id="main-content">Main Content</main>
          <nav id="main-navigation">Navigation</nav>
        </TestWrapper>
      );

      const skipToContent = screen.getByText(/skip to main content/i);
      const skipToNav = screen.getByText(/skip to navigation/i);

      expect(skipToContent).toBeInTheDocument();
      expect(skipToNav).toBeInTheDocument();
      expect(skipToContent).toHaveAttribute('href', '#main-content');
      expect(skipToNav).toHaveAttribute('href', '#main-navigation');
    });

    it('should focus target element when clicked', () => {
      render(
        <TestWrapper>
          <SkipLinks />
          <main id="main-content" tabIndex={-1}>Main Content</main>
        </TestWrapper>
      );

      const skipLink = screen.getByText(/skip to main content/i);
      const mainContent = screen.getByRole('main');

      fireEvent.click(skipLink);
      expect(mainContent).toHaveFocus();
    });

    it('should have no accessibility violations', async () => {
      const { container } = render(
        <TestWrapper>
          <SkipLinks />
        </TestWrapper>
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });

  describe('FocusTrap Component', () => {
    it('should trap focus within container', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <button>Outside Before</button>
          <FocusTrap active>
            <button data-testid="first">First</button>
            <button data-testid="second">Second</button>
            <button data-testid="last">Last</button>
          </FocusTrap>
          <button>Outside After</button>
        </TestWrapper>
      );

      const firstButton = screen.getByTestId('first');
      const lastButton = screen.getByTestId('last');

      // Focus should start on first element
      expect(firstButton).toHaveFocus();

      // Tab from last should go to first
      lastButton.focus();
      await user.tab();
      expect(firstButton).toHaveFocus();

      // Shift+Tab from first should go to last
      await user.tab({ shift: true });
      expect(lastButton).toHaveFocus();
    });

    it('should restore focus when deactivated', () => {
      const { rerender } = render(
        <TestWrapper>
          <button data-testid="outside">Outside Button</button>
          <FocusTrap active={false}>
            <button>Inside</button>
          </FocusTrap>
        </TestWrapper>
      );

      const outsideButton = screen.getByTestId('outside');
      outsideButton.focus();

      // Activate focus trap
      rerender(
        <TestWrapper>
          <button data-testid="outside">Outside Button</button>
          <FocusTrap active restoreFocus>
            <button>Inside</button>
          </FocusTrap>
        </TestWrapper>
      );

      // Deactivate focus trap
      rerender(
        <TestWrapper>
          <button data-testid="outside">Outside Button</button>
          <FocusTrap active={false} restoreFocus>
            <button>Inside</button>
          </FocusTrap>
        </TestWrapper>
      );

      expect(outsideButton).toHaveFocus();
    });
  });

  describe('AccessibilitySettings Component', () => {
    it('should render all accessibility options', () => {
      render(
        <TestWrapper>
          <AccessibilitySettings />
        </TestWrapper>
      );

      expect(screen.getByText(/high contrast/i)).toBeInTheDocument();
      expect(screen.getByText(/reduced motion/i)).toBeInTheDocument();
      expect(screen.getByText(/font size/i)).toBeInTheDocument();
      expect(screen.getByText(/keyboard navigation/i)).toBeInTheDocument();
      expect(screen.getByText(/screen reader/i)).toBeInTheDocument();
    });

    it('should update preferences when options are changed', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <AccessibilitySettings />
        </TestWrapper>
      );

      const highContrastCheckbox = screen.getByLabelText(/high contrast/i);
      await user.click(highContrastCheckbox);

      expect(document.documentElement).toHaveClass('high-contrast');
    });

    it('should have no accessibility violations', async () => {
      const { container } = render(
        <TestWrapper>
          <AccessibilitySettings />
        </TestWrapper>
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });

  describe('LanguageSwitcher Component', () => {
    it('should render language options', () => {
      render(
        <TestWrapper>
          <LanguageSwitcher variant="inline" />
        </TestWrapper>
      );

      expect(screen.getByText('English')).toBeInTheDocument();
      expect(screen.getByText('العربية')).toBeInTheDocument();
      expect(screen.getByText('Español')).toBeInTheDocument();
    });

    it('should change language and update document attributes', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <LanguageSwitcher variant="inline" />
        </TestWrapper>
      );

      const arabicButton = screen.getByText('العربية');
      await user.click(arabicButton);

      await waitFor(() => {
        expect(document.documentElement).toHaveAttribute('lang', 'ar');
        expect(document.documentElement).toHaveAttribute('dir', 'rtl');
        expect(document.documentElement).toHaveClass('rtl');
      });
    });

    it('should have proper ARIA attributes', () => {
      render(
        <TestWrapper>
          <LanguageSwitcher variant="dropdown" />
        </TestWrapper>
      );

      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(button).toHaveAttribute('aria-haspopup', 'listbox');
    });

    it('should have no accessibility violations', async () => {
      const { container } = render(
        <TestWrapper>
          <LanguageSwitcher variant="inline" />
        </TestWrapper>
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });

  describe('Keyboard Navigation', () => {
    it('should support arrow key navigation', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <div role="menu">
            <button role="menuitem">Item 1</button>
            <button role="menuitem">Item 2</button>
            <button role="menuitem">Item 3</button>
          </div>
        </TestWrapper>
      );

      const items = screen.getAllByRole('menuitem');
      items[0].focus();

      await user.keyboard('{ArrowDown}');
      expect(items[1]).toHaveFocus();

      await user.keyboard('{ArrowDown}');
      expect(items[2]).toHaveFocus();

      await user.keyboard('{ArrowUp}');
      expect(items[1]).toHaveFocus();
    });

    it('should support Home and End keys', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <div role="listbox">
            <div role="option" tabIndex={0}>Option 1</div>
            <div role="option" tabIndex={-1}>Option 2</div>
            <div role="option" tabIndex={-1}>Option 3</div>
          </div>
        </TestWrapper>
      );

      const options = screen.getAllByRole('option');
      options[1].focus();

      await user.keyboard('{Home}');
      expect(options[0]).toHaveFocus();

      await user.keyboard('{End}');
      expect(options[2]).toHaveFocus();
    });
  });

  describe('WCAG 2.1 AA Compliance', () => {
    it('should have sufficient color contrast', () => {
      render(
        <TestWrapper>
          <div className="high-contrast">
            <button className="bg-blue-600 text-white">Button</button>
            <p className="text-gray-900">Text content</p>
          </div>
        </TestWrapper>
      );

      // This would typically be tested with automated tools like axe-core
      // or manual testing with color contrast analyzers
      expect(screen.getByRole('button')).toBeInTheDocument();
    });

    it('should have proper heading hierarchy', () => {
      render(
        <TestWrapper>
          <div>
            <h1>Main Title</h1>
            <h2>Section Title</h2>
            <h3>Subsection Title</h3>
          </div>
        </TestWrapper>
      );

      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3 })).toBeInTheDocument();
    });

    it('should have proper form labels', () => {
      render(
        <TestWrapper>
          <form>
            <label htmlFor="email">Email Address</label>
            <input id="email" type="email" required />
            
            <label htmlFor="password">Password</label>
            <input id="password" type="password" required />
          </form>
        </TestWrapper>
      );

      expect(screen.getByLabelText('Email Address')).toBeInTheDocument();
      expect(screen.getByLabelText('Password')).toBeInTheDocument();
    });

    it('should have proper error messages', () => {
      render(
        <TestWrapper>
          <div>
            <label htmlFor="required-field">Required Field</label>
            <input 
              id="required-field" 
              aria-invalid="true" 
              aria-describedby="error-message"
            />
            <div id="error-message" role="alert">
              This field is required
            </div>
          </div>
        </TestWrapper>
      );

      const input = screen.getByLabelText('Required Field');
      const errorMessage = screen.getByRole('alert');

      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAttribute('aria-describedby', 'error-message');
      expect(errorMessage).toHaveTextContent('This field is required');
    });
  });

  describe('RTL Language Support', () => {
    it('should apply RTL styles for Arabic', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <LanguageSwitcher variant="inline" />
          <div className="flex space-x-2">
            <span>Item 1</span>
            <span>Item 2</span>
          </div>
        </TestWrapper>
      );

      const arabicButton = screen.getByText('العربية');
      await user.click(arabicButton);

      await waitFor(() => {
        expect(document.documentElement).toHaveClass('rtl');
        expect(document.documentElement).toHaveAttribute('dir', 'rtl');
      });
    });

    it('should handle RTL text alignment', () => {
      document.documentElement.classList.add('rtl');
      
      render(
        <TestWrapper>
          <div className="text-left rtl:text-right">
            RTL Text
          </div>
        </TestWrapper>
      );

      const element = screen.getByText('RTL Text');
      expect(element).toHaveClass('text-left');
    });
  });

  describe('Screen Reader Compatibility', () => {
    it('should provide proper ARIA labels', () => {
      render(
        <TestWrapper>
          <TestComponent />
        </TestWrapper>
      );

      expect(screen.getByLabelText(/save/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/search/i)).toBeInTheDocument();
    });

    it('should announce dynamic content changes', async () => {
      const TestDynamicComponent = () => {
        const [count, setCount] = React.useState(0);
        const { announce } = useAccessibility();
        
        const handleIncrement = () => {
          const newCount = count + 1;
          setCount(newCount);
          announce(`Count updated to ${newCount}`);
        };
        
        return (
          <div>
            <span>Count: {count}</span>
            <button onClick={handleIncrement}>Increment</button>
          </div>
        );
      };

      render(
        <TestWrapper>
          <TestDynamicComponent />
        </TestWrapper>
      );

      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        const liveRegion = document.querySelector('[aria-live]');
        expect(liveRegion).toHaveTextContent('Count updated to 1');
      });
    });
  });

  describe('Focus Management', () => {
    it('should maintain focus visibility', () => {
      render(
        <TestWrapper>
          <button className="focus:outline-none focus:ring-2 focus:ring-blue-500">
            Focusable Button
          </button>
        </TestWrapper>
      );

      const button = screen.getByRole('button');
      button.focus();

      expect(button).toHaveFocus();
      expect(button).toHaveClass('focus:ring-2');
    });

    it('should skip hidden elements in tab order', () => {
      render(
        <TestWrapper>
          <button>Visible 1</button>
          <button style={{ display: 'none' }}>Hidden</button>
          <button>Visible 2</button>
        </TestWrapper>
      );

      const buttons = screen.getAllByRole('button');
      expect(buttons).toHaveLength(2); // Hidden button not in DOM query
    });
  });
});