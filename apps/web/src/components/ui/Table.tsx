import React, { forwardRef } from 'react';
import { ChevronUp, ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  children: React.ReactNode;
}

export interface TableHeaderProps extends React.HTMLAttributes<HTMLTableSectionElement> {
  children: React.ReactNode;
}

export interface TableBodyProps extends React.HTMLAttributes<HTMLTableSectionElement> {
  children: React.ReactNode;
}

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  children: React.ReactNode;
}

export interface TableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  sortable?: boolean;
  sortDirection?: 'asc' | 'desc' | null;
  onSort?: () => void;
  children: React.ReactNode;
}

export interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  children: React.ReactNode;
}

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

/**
 * Enterprise Table Component
 * 
 * A comprehensive table component with sticky headers, sorting capabilities,
 * and empty state support following the enterprise design system.
 */
export const Table = forwardRef<HTMLTableElement, TableProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <div className="relative overflow-auto">
        <table
          ref={ref}
          className={cn(
            'w-full caption-bottom text-sm border-collapse',
            className
          )}
          {...props}
        >
          {children}
        </table>
      </div>
    );
  }
);

/**
 * Table Header Component
 * 
 * Sticky header section with enterprise styling.
 */
export const TableHeader = forwardRef<HTMLTableSectionElement, TableHeaderProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <thead
        ref={ref}
        className={cn(
          'sticky top-0 z-10 bg-brand-paper',
          'border-b border-brand-gray/20',
          className
        )}
        {...props}
      >
        {children}
      </thead>
    );
  }
);

/**
 * Table Body Component
 * 
 * Main content area of the table.
 */
export const TableBody = forwardRef<HTMLTableSectionElement, TableBodyProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <tbody
        ref={ref}
        className={cn('[&_tr:last-child]:border-0', className)}
        {...props}
      >
        {children}
      </tbody>
    );
  }
);

/**
 * Table Row Component
 * 
 * Individual table row with hover effects.
 */
export const TableRow = forwardRef<HTMLTableRowElement, TableRowProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <tr
        ref={ref}
        className={cn(
          'border-b border-brand-gray/10 transition-colors duration-fast',
          'hover:bg-brand-gray/5',
          'data-[state=selected]:bg-brand-accent/5',
          className
        )}
        {...props}
      >
        {children}
      </tr>
    );
  }
);

/**
 * Table Head Component
 * 
 * Header cell with optional sorting functionality.
 */
export const TableHead = forwardRef<HTMLTableCellElement, TableHeadProps>(
  ({ 
    sortable = false, 
    sortDirection = null, 
    onSort, 
    className, 
    children, 
    ...props 
  }, ref) => {
    const content = (
      <>
        {children}
        {sortable && (
          <span className="ml-2 flex flex-col">
            <ChevronUp 
              className={cn(
                'h-3 w-3 -mb-1',
                sortDirection === 'asc' ? 'text-brand-primary' : 'text-brand-gray/40'
              )} 
            />
            <ChevronDown 
              className={cn(
                'h-3 w-3',
                sortDirection === 'desc' ? 'text-brand-primary' : 'text-brand-gray/40'
              )} 
            />
          </span>
        )}
      </>
    );

    if (sortable && onSort) {
      return (
        <th
          ref={ref}
          className={cn(
            'h-12 px-4 text-left align-middle font-semibold text-brand-primary',
            'cursor-pointer select-none transition-colors duration-fast',
            'hover:bg-brand-gray/5 focus:bg-brand-gray/5',
            'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:ring-inset',
            '[&:has([role=checkbox])]:pr-0',
            className
          )}
          onClick={onSort}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSort();
            }
          }}
          tabIndex={0}
          role="columnheader"
          aria-sort={
            sortDirection === 'asc' ? 'ascending' : 
            sortDirection === 'desc' ? 'descending' : 'none'
          }
          aria-label={`Sort by ${children}${
            sortDirection === 'asc' ? ', currently sorted ascending' :
            sortDirection === 'desc' ? ', currently sorted descending' :
            ', not sorted'
          }`}
          {...props}
        >
          <div className="flex items-center">
            {content}
          </div>
        </th>
      );
    }

    return (
      <th
        ref={ref}
        className={cn(
          'h-12 px-4 text-left align-middle font-semibold text-brand-primary',
          '[&:has([role=checkbox])]:pr-0',
          className
        )}
        role="columnheader"
        {...props}
      >
        {content}
      </th>
    );
  }
);

/**
 * Table Cell Component
 * 
 * Standard data cell with consistent padding and alignment.
 */
export const TableCell = forwardRef<HTMLTableCellElement, TableCellProps>(
  ({ className, children, ...props }, ref) => {
    return (
      <td
        ref={ref}
        className={cn(
          'p-4 align-middle text-brand-surface',
          '[&:has([role=checkbox])]:pr-0',
          className
        )}
        {...props}
      >
        {children}
      </td>
    );
  }
);

/**
 * Empty State Component
 * 
 * Displays when table has no data with helpful messaging and actions.
 */
export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(
  ({ icon: Icon, title, description, action, className, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'flex flex-col items-center justify-center py-12 px-4 text-center',
          className
        )}
        {...props}
      >
        {Icon && (
          <Icon className="h-12 w-12 text-brand-gray/40 mb-4" />
        )}
        <h3 className="text-lg font-semibold text-brand-primary mb-2">
          {title}
        </h3>
        {description && (
          <p className="text-brand-gray mb-6 max-w-md">
            {description}
          </p>
        )}
        {action}
      </div>
    );
  }
);

Table.displayName = 'Table';
TableHeader.displayName = 'TableHeader';
TableBody.displayName = 'TableBody';
TableRow.displayName = 'TableRow';
TableHead.displayName = 'TableHead';
TableCell.displayName = 'TableCell';
EmptyState.displayName = 'EmptyState';

export default Table;