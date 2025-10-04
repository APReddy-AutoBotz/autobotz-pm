import React, { forwardRef, useEffect, useRef } from 'react';
import { isTypingContext } from '../../lib/dom/isTypingContext';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { useFocusTrap } from '../../hooks/useAccessibility';

export interface ModalProps extends React.HTMLAttributes<HTMLDivElement> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

export interface ModalContentProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  children: React.ReactNode;
}

export interface ModalHeaderProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export interface ModalBodyProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export interface ModalFooterProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/**
 * Enterprise Modal Component
 * 
 * A comprehensive modal component with focus management, ESC key handling,
 * and proper ARIA attributes following the enterprise design system.
 */
export const Modal = forwardRef<HTMLDivElement, ModalProps>(
  ({ 
    open, 
    onOpenChange, 
    className, 
    children, 
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    ...props 
  }, ref) => {
    const overlayRef = useRef<HTMLDivElement>(null);
    const focusTrapRef = useFocusTrap(open);

    // Handle ESC key and body scroll
    useEffect(() => {
      const handleEscape = (event: KeyboardEvent) => {
        // Exit early if user is typing in an input field
        if (isTypingContext(event.target)) return;
        
        // Normalize key to lowercase for consistent handling
        const key = event.key.toLowerCase();
        
        if (key === 'escape' && open) {
          onOpenChange(false);
        }
      };

      if (open) {
        document.addEventListener('keydown', handleEscape);
        // Prevent body scroll
        document.body.style.overflow = 'hidden';
        // Add modal open class for additional styling
        document.body.classList.add('modal-open');
      } else {
        // Restore body scroll
        document.body.style.overflow = '';
        document.body.classList.remove('modal-open');
      }

      return () => {
        document.removeEventListener('keydown', handleEscape);
        document.body.style.overflow = '';
        document.body.classList.remove('modal-open');
      };
    }, [open, onOpenChange]);

    // Handle overlay click
    const handleOverlayClick = (event: React.MouseEvent) => {
      if (event.target === overlayRef.current) {
        onOpenChange(false);
      }
    };

    if (!open) {
      return null;
    }

    return (
      <div
        ref={ref}
        className={cn(
          'fixed inset-0 z-50 flex items-center justify-center p-4',
          className
        )}
        {...props}
      >
        {/* Overlay */}
        <div
          ref={overlayRef}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm animate-fade-in"
          onClick={handleOverlayClick}
          aria-hidden="true"
        />
        
        {/* Modal Content */}
        <div 
          ref={focusTrapRef}
          className="relative z-10 w-full animate-slide-up"
          role="dialog"
          aria-modal="true"
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
        >
          {children}
        </div>
      </div>
    );
  }
);

/**
 * Modal Content Component
 * 
 * Main content container with size variants and focus management.
 */
export const ModalContent = forwardRef<HTMLDivElement, ModalContentProps>(
  ({ size = 'md', className, children, ...props }, ref) => {

    // Size styles
    const sizeStyles = {
      sm: 'max-w-sm',
      md: 'max-w-md',
      lg: 'max-w-lg',
      xl: 'max-w-2xl',
      full: 'max-w-full mx-4'
    };

    return (
      <div
        ref={ref}
        className={cn(
          'mx-auto bg-white rounded-xl2 shadow-elev-2 border border-brand-gray/20',
          'focus:outline-none',
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

/**
 * Modal Header Component
 * 
 * Header section with title and close button.
 */
export const ModalHeader = forwardRef<HTMLDivElement, ModalHeaderProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'flex items-center justify-between p-6 border-b border-brand-gray/20',
          className
        )}
        {...props}
      >
        <div className="flex-1 pr-4">
          {children}
        </div>
      </div>
    );
  }
);

/**
 * Modal Body Component
 * 
 * Main content area with appropriate padding.
 */
export const ModalBody = forwardRef<HTMLDivElement, ModalBodyProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn('p-6', className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

/**
 * Modal Footer Component
 * 
 * Footer section for actions and buttons.
 */
export const ModalFooter = forwardRef<HTMLDivElement, ModalFooterProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'flex items-center justify-end gap-3 p-6 border-t border-brand-gray/20',
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

/**
 * Modal Close Button Component
 * 
 * Standardized close button for modal headers.
 */
export const ModalCloseButton = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { onClose: () => void; modalTitle?: string }
>(({ onClose, modalTitle, className, ...props }, ref) => {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClose}
      className={cn(
        'rounded-lg p-2 text-brand-gray hover:text-brand-primary',
        'hover:bg-brand-gray/10 transition-colors duration-fast',
        'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2',
        className
      )}
      aria-label={modalTitle ? `Close ${modalTitle} dialog` : 'Close dialog'}
      {...props}
    >
      <X className="h-4 w-4" />
      <span className="sr-only">Close</span>
    </button>
  );
});

Modal.displayName = 'Modal';
ModalContent.displayName = 'ModalContent';
ModalHeader.displayName = 'ModalHeader';
ModalBody.displayName = 'ModalBody';
ModalFooter.displayName = 'ModalFooter';
ModalCloseButton.displayName = 'ModalCloseButton';

export default Modal;