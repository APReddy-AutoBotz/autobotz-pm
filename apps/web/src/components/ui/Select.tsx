import React from 'react';
import { cn } from '../../utils/cn';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  children: React.ReactNode;
  className?: string;
}

export const Select: React.FC<SelectProps> = ({
  children,
  className,
  ...props
}) => {
  return (
    <select
      className={cn(
        'w-full px-3 py-2 border border-brand-gray/30 rounded-lg',
        'focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent',
        'bg-white text-brand-surface',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
};

export default Select;