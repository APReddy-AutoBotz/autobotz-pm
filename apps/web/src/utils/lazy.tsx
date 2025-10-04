import React, { lazy, ComponentType, LazyExoticComponent, Suspense } from 'react';
import { Skeleton } from '@/components/ui/Skeleton';

// Enhanced lazy loading with better error boundaries and loading states
export function createLazyComponent<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
  fallback?: React.ComponentType
): LazyExoticComponent<T> {
  const LazyComponent = lazy(importFn);
  
  
  LazyComponent.displayName = `Lazy(${importFn.toString().match(/import\(['"]([^'"]+)['"]\)/)?.[1] || 'Unknown'})`;
  
  return LazyComponent;
}

// Preload function for critical routes
export function preloadComponent<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>
): Promise<{ default: T }> {
  return importFn();
}

// Common loading fallbacks optimized for performance
export const PageSkeleton = () => (
  <div className="p-6 space-y-6 animate-pulse">
    <div className="h-8 w-64 bg-brand-gray/20 rounded-lg" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="h-32 bg-brand-gray/20 rounded-xl" />
      <div className="h-32 bg-brand-gray/20 rounded-xl" />
      <div className="h-32 bg-brand-gray/20 rounded-xl" />
    </div>
    <div className="h-64 bg-brand-gray/20 rounded-xl" />
  </div>
);

export const ComponentSkeleton = () => (
  <div className="space-y-4 animate-pulse">
    <div className="h-4 w-full bg-brand-gray/20 rounded" />
    <div className="h-4 w-3/4 bg-brand-gray/20 rounded" />
    <div className="h-4 w-1/2 bg-brand-gray/20 rounded" />
  </div>
);

export const TableSkeleton = () => (
  <div className="space-y-3 animate-pulse">
    <div className="h-10 w-full bg-brand-gray/20 rounded-lg" />
    {Array.from({ length: 5 }).map((_, i) => (
      <div key={`table-skeleton-row-${i}`} className="h-12 w-full bg-brand-gray/10 rounded-lg" />
    ))}
  </div>
);

export const CardSkeleton = () => (
  <div className="p-6 space-y-4 bg-white border border-brand-gray/20 rounded-xl animate-pulse">
    <div className="h-6 w-3/4 bg-brand-gray/20 rounded" />
    <div className="space-y-2">
      <div className="h-4 w-full bg-brand-gray/20 rounded" />
      <div className="h-4 w-5/6 bg-brand-gray/20 rounded" />
    </div>
    <div className="flex space-x-2">
      <div className="h-8 w-20 bg-brand-gray/20 rounded" />
      <div className="h-8 w-16 bg-brand-gray/20 rounded" />
    </div>
  </div>
);

// Lazy loading wrapper with error boundary
interface LazyWrapperProps {
  children: React.ReactNode;
  fallback?: React.ComponentType;
  errorFallback?: React.ComponentType<{ error: Error; retry: () => void }>;
}

export const LazyWrapper: React.FC<LazyWrapperProps> = ({ 
  children, 
  fallback: Fallback = PageSkeleton,
  errorFallback: ErrorFallback 
}) => {
  return (
    <Suspense fallback={<Fallback />}>
      {ErrorFallback ? (
        <ErrorBoundary fallback={ErrorFallback}>
          {children}
        </ErrorBoundary>
      ) : (
        children
      )}
    </Suspense>
  );
};

// Simple error boundary for lazy components
interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ComponentType<{ error: Error; retry: () => void }> },
  ErrorBoundaryState
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Lazy component error:', error, errorInfo);
  }

  retry = () => {
    this.setState({ hasError: false, error: undefined });
  };

  render() {
    if (this.state.hasError && this.state.error) {
      const Fallback = this.props.fallback;
      return <Fallback error={this.state.error} retry={this.retry} />;
    }

    return this.props.children;
  }
}

// Intersection Observer based lazy loading for images and components
export function useLazyLoad(threshold = 0.1) {
  const [isVisible, setIsVisible] = React.useState(false);
  const [hasLoaded, setHasLoaded] = React.useState(false);
  const ref = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    const element = ref.current;
    if (!element || hasLoaded) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          setHasLoaded(true);
          observer.disconnect();
        }
      },
      { threshold }
    );

    observer.observe(element);

    return () => observer.disconnect();
  }, [threshold, hasLoaded]);

  return { ref, isVisible, hasLoaded };
}

// Lazy image component with intersection observer
interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  placeholder?: string;
  className?: string;
}

export const LazyImage: React.FC<LazyImageProps> = ({ 
  src, 
  alt, 
  placeholder, 
  className = '',
  ...props 
}) => {
  const { ref, isVisible } = useLazyLoad();
  const [isLoaded, setIsLoaded] = React.useState(false);
  const [hasError, setHasError] = React.useState(false);

  return (
    <div ref={ref} className={`relative ${className}`}>
      {!isVisible && (
        <div className="w-full h-full bg-brand-gray/20 animate-pulse rounded" />
      )}
      
      {isVisible && !hasError && (
        <img
          src={src}
          alt={alt}
          className={`transition-opacity duration-300 ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => setIsLoaded(true)}
          onError={() => setHasError(true)}
          {...props}
        />
      )}
      
      {hasError && (
        <div className="w-full h-full bg-brand-gray/10 flex items-center justify-center rounded">
          <span className="text-brand-gray text-sm">Failed to load image</span>
        </div>
      )}
      
      {placeholder && !isLoaded && isVisible && !hasError && (
        <img
          src={placeholder}
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
      )}
    </div>
  );
};

// Performance-optimized component lazy loader
export function createPerformantLazyComponent<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>,
  options: {
    preload?: boolean;
    fallback?: React.ComponentType;
    chunkName?: string;
  } = {}
): LazyExoticComponent<T> {
  const { preload = false, fallback = ComponentSkeleton, chunkName } = options;
  
  // Add webpack magic comment for chunk naming
  const enhancedImportFn = chunkName 
    ? () => importFn()
    : importFn;
  
  const LazyComponent = lazy(enhancedImportFn);
  
  // Preload if requested
  if (preload && typeof window !== 'undefined') {
    // Preload after a short delay to not block initial render
    setTimeout(() => {
      importFn().catch(error => {
        console.warn('Failed to preload component:', error);
      });
    }, 100);
  }
  
  LazyComponent.displayName = `PerformantLazy(${chunkName || 'Unknown'})`;
  
  return LazyComponent;
}

// Hook for preloading components on hover/focus
export function usePreloadOnHover<T extends ComponentType<any>>(
  importFn: () => Promise<{ default: T }>
) {
  const [isPreloaded, setIsPreloaded] = React.useState(false);
  
  const preload = React.useCallback(() => {
    if (!isPreloaded) {
      importFn().then(() => setIsPreloaded(true)).catch(console.warn);
    }
  }, [importFn, isPreloaded]);
  
  return {
    onMouseEnter: preload,
    onFocus: preload,
    isPreloaded
  };
}