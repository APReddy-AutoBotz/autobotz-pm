import React, { createContext, useContext, useState, forwardRef } from 'react';
import { cn } from '../../utils/cn';

interface TabsContextValue {
  value: string;
  onValueChange: (value: string) => void;
}

const TabsContext = createContext<TabsContextValue | undefined>(undefined);

const useTabsContext = () => {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error('Tabs components must be used within a Tabs provider');
  }
  return context;
};

export interface TabsProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
  onValueChange: (value: string) => void;
  children: React.ReactNode;
}

export interface TabsListProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string;
  children: React.ReactNode;
}

export interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string;
  children: React.ReactNode;
}

/**
 * Enterprise Tabs Component
 * 
 * A comprehensive tabs component with underline styling and keyboard navigation
 * following the enterprise design system.
 */
export const Tabs = forwardRef<HTMLDivElement, TabsProps>(
  ({ value, onValueChange, className, children, ...props }, ref) => {
    return (
      <TabsContext.Provider value={{ value, onValueChange }}>
        <div ref={ref} className={cn('w-full', className)} {...props}>
          {children}
        </div>
      </TabsContext.Provider>
    );
  }
);

/**
 * Tabs List Component
 * 
 * Container for tab triggers with horizontal scrolling support.
 */
export const TabsList = forwardRef<HTMLDivElement, TabsListProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'inline-flex items-center justify-start',
          'border-b border-brand-gray/20',
          'overflow-x-auto scrollbar-hide',
          'w-full',
          className
        )}
        role="tablist"
        {...props}
      >
        {children}
      </div>
    );
  }
);

/**
 * Tabs Trigger Component
 * 
 * Individual tab button with active state styling.
 */
export const TabsTrigger = forwardRef<HTMLButtonElement, TabsTriggerProps>(
  ({ value, className, children, disabled, ...props }, ref) => {
    const { value: selectedValue, onValueChange } = useTabsContext();
    const isActive = selectedValue === value;

    return (
      <button
        ref={ref}
        type="button"
        role="tab"
        aria-selected={isActive}
        aria-controls={`tabpanel-${value}`}
        id={`tab-${value}`}
        disabled={disabled}
        className={cn(
          // Base styles
          'inline-flex items-center justify-center whitespace-nowrap',
          'px-4 py-3 text-sm font-medium transition-all duration-fast',
          'border-b-2 border-transparent',
          'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          
          // State styles
          isActive
            ? 'text-brand-primary border-brand-accent bg-brand-accent/5'
            : 'text-brand-gray hover:text-brand-primary hover:border-brand-gray/50',
          
          // Disabled styles
          disabled && 'hover:text-brand-gray hover:border-transparent',
          
          className
        )}
        onClick={() => !disabled && onValueChange(value)}
        {...props}
      >
        {children}
      </button>
    );
  }
);

/**
 * Tabs Content Component
 * 
 * Content panel for each tab with proper ARIA attributes.
 */
export const TabsContent = forwardRef<HTMLDivElement, TabsContentProps>(
  ({ value, className, children, ...props }, ref) => {
    const { value: selectedValue } = useTabsContext();
    const isActive = selectedValue === value;

    if (!isActive) {
      return null;
    }

    return (
      <div
        ref={ref}
        role="tabpanel"
        id={`tabpanel-${value}`}
        aria-labelledby={`tab-${value}`}
        className={cn(
          'mt-4 focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-offset-2',
          className
        )}
        tabIndex={0}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Tabs.displayName = 'Tabs';
TabsList.displayName = 'TabsList';
TabsTrigger.displayName = 'TabsTrigger';
TabsContent.displayName = 'TabsContent';

export default Tabs;