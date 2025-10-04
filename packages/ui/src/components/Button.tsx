import React from 'react';
import { clsx } from 'clsx';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'icon' | 'glass' | 'gradient';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  loading?: boolean;
  fullWidth?: boolean;
  gradient?: 'ocean' | 'sunset' | 'emerald' | 'royal' | 'cosmic';
}

const buttonVariants = {
  primary: 'glass-button bg-gradient-ocean text-white hover-lift hover-glow',
  secondary: 'glass-button hover-lift premium-border-hover',
  icon: 'glass-morphism hover-lift p-2 rounded-xl',
  glass: 'glass-button hover-lift hover-glow',
  gradient: 'glass-button text-white hover-lift hover-glow'
};

const buttonSizes = {
  sm: 'px-3 py-2 text-sm',
  md: 'px-4 py-3 text-sm font-medium',
  lg: 'px-6 py-4 text-base font-semibold',
  xl: 'px-8 py-5 text-lg font-bold'
};

const gradientVariants = {
  ocean: 'bg-gradient-ocean',
  sunset: 'bg-gradient-sunset',
  emerald: 'bg-gradient-emerald',
  royal: 'bg-gradient-royal',
  cosmic: 'bg-gradient-cosmic'
};

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  disabled,
  gradient = 'ocean',
  className,
  ...props
}) => {
  const isDisabled = disabled || loading;

  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center rounded-xl transition-all duration-300 focus:outline-none focus:ring-4 focus:ring-blue-500/20 relative overflow-hidden',
        buttonVariants[variant],
        variant === 'gradient' && gradientVariants[gradient],
        variant !== 'icon' && buttonSizes[size],
        fullWidth && 'w-full',
        isDisabled && 'opacity-50 cursor-not-allowed pointer-events-none',
        className
      )}
      disabled={isDisabled}
      {...props}
    >
      {/* Shimmer effect */}
      {!isDisabled && (
        <div className="absolute inset-0 -top-px bg-gradient-to-r from-transparent via-white/20 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-500 transform -skew-x-12 -translate-x-full hover:translate-x-full"></div>
      )}
      
      {loading && (
        <div className="animate-spin rounded-full h-4 w-4 border-2 border-current border-t-transparent mr-2"></div>
      )}
      
      <span className="relative z-10">
        {children}
      </span>
    </button>
  );
};