/**
 * Virtualization and pagination for large dataset handling
 * Implements efficient rendering of large lists with virtual scrolling
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';

export interface VirtualizedListProps<T> {
  items: T[];
  itemHeight: number | ((index: number, item: T) => number);
  containerHeight: number;
  renderItem: (item: T, index: number, style: React.CSSProperties) => React.ReactNode;
  overscan?: number;
  onScroll?: (scrollTop: number, scrollLeft: number) => void;
  className?: string;
  loadMore?: () => Promise<void>;
  hasNextPage?: boolean;
  loading?: boolean;
  threshold?: number;
}

export interface VirtualizedTableProps<T> {
  data: T[];
  columns: Array<{
    key: keyof T;
    header: string;
    width?: number;
    render?: (value: any, item: T, index: number) => React.ReactNode;
  }>;
  rowHeight?: number;
  containerHeight: number;
  onRowClick?: (item: T, index: number) => void;
  loadMore?: () => Promise<void>;
  hasNextPage?: boolean;
  loading?: boolean;
}

/**
 * High-performance virtualized list component
 */
export function VirtualizedList<T>({
  items,
  itemHeight,
  containerHeight,
  renderItem,
  overscan = 5,
  onScroll,
  className = '',
  loadMore,
  hasNextPage = false,
  loading = false,
  threshold = 5,
}: VirtualizedListProps<T>) {
  const [scrollTop, setScrollTop] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const isLoadingMore = useRef(false);

  const getItemHeight = useCallback((index: number): number => {
    return typeof itemHeight === 'function' ? itemHeight(index, items[index]) : itemHeight;
  }, [itemHeight, items]);

  const { visibleRange, totalHeight, offsetY } = useMemo(() => {
    if (items.length === 0) {
      return { visibleRange: { start: 0, end: 0 }, totalHeight: 0, offsetY: 0 };
    }

    let currentHeight = 0;
    let startIndex = 0;
    let endIndex = 0;
    let offsetY = 0;

    // Find start index
    for (let i = 0; i < items.length; i++) {
      const height = getItemHeight(i);
      if (currentHeight + height > scrollTop) {
        startIndex = Math.max(0, i - overscan);
        offsetY = currentHeight - (i - startIndex) * (typeof itemHeight === 'number' ? itemHeight : 50);
        break;
      }
      currentHeight += height;
    }

    // Find end index
    currentHeight = offsetY;
    for (let i = startIndex; i < items.length; i++) {
      const height = getItemHeight(i);
      currentHeight += height;
      endIndex = i;
      if (currentHeight > scrollTop + containerHeight + overscan * (typeof itemHeight === 'number' ? itemHeight : 50)) {
        break;
      }
    }

    // Calculate total height
    let totalHeight = 0;
    for (let i = 0; i < items.length; i++) {
      totalHeight += getItemHeight(i);
    }

    return {
      visibleRange: { start: startIndex, end: Math.min(endIndex, items.length - 1) },
      totalHeight,
      offsetY: Math.max(0, offsetY),
    };
  }, [items, scrollTop, containerHeight, overscan, getItemHeight]);

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const newScrollTop = e.currentTarget.scrollTop;
    setScrollTop(newScrollTop);
    onScroll?.(newScrollTop, e.currentTarget.scrollLeft);

    // Infinite loading
    if (loadMore && hasNextPage && !loading && !isLoadingMore.current) {
      const scrollHeight = e.currentTarget.scrollHeight;
      const clientHeight = e.currentTarget.clientHeight;
      const scrollPosition = newScrollTop + clientHeight;
      
      if (scrollHeight - scrollPosition < threshold * (typeof itemHeight === 'number' ? itemHeight : 50)) {
        isLoadingMore.current = true;
        loadMore().finally(() => {
          isLoadingMore.current = false;
        });
      }
    }
  }, [onScroll, loadMore, hasNextPage, loading, threshold, itemHeight]);

  const visibleItems = useMemo(() => {
    const items_to_render = [];
    for (let i = visibleRange.start; i <= visibleRange.end; i++) {
      if (items[i]) {
        const itemStyle: React.CSSProperties = {
          position: 'absolute',
          top: offsetY + (i - visibleRange.start) * (typeof itemHeight === 'number' ? itemHeight : getItemHeight(i)),
          left: 0,
          right: 0,
          height: getItemHeight(i),
        };
        items_to_render.push(renderItem(items[i], i, itemStyle));
      }
    }
    return items_to_render;
  }, [items, visibleRange, offsetY, renderItem, getItemHeight]);

  return (
    <div
      ref={containerRef}
      className={`overflow-auto ${className}`}
      style={{ height: containerHeight }}
      onScroll={handleScroll}
    >
      <div style={{ height: totalHeight, position: 'relative' }}>
        {visibleItems}
        {loading && (
          <div className="absolute bottom-0 left-0 right-0 p-4 text-center">
            <div className="inline-flex items-center space-x-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
              <span className="text-sm text-gray-600">Loading more...</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Virtualized table component for large datasets
 */
export function VirtualizedTable<T>({
  data,
  columns,
  rowHeight = 50,
  containerHeight,
  onRowClick,
  loadMore,
  hasNextPage = false,
  loading = false,
}: VirtualizedTableProps<T>) {
  const renderRow = useCallback((item: T, index: number, style: React.CSSProperties) => {
    return (
      <div
        key={index}
        style={style}
        className={`flex border-b border-gray-200 hover:bg-gray-50 ${
          onRowClick ? 'cursor-pointer' : ''
        }`}
        onClick={() => onRowClick?.(item, index)}
      >
        {columns.map((column, colIndex) => {
          const value = item[column.key];
          const content = column.render ? column.render(value, item, index) : String(value);
          
          return (
            <div
              key={colIndex}
              className="flex-shrink-0 px-4 py-2 flex items-center"
              style={{ width: column.width || `${100 / columns.length}%` }}
            >
              {content}
            </div>
          );
        })}
      </div>
    );
  }, [columns, onRowClick]);

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex bg-gray-50 border-b border-gray-200">
        {columns.map((column, index) => (
          <div
            key={index}
            className="flex-shrink-0 px-4 py-3 font-medium text-gray-900"
            style={{ width: column.width || `${100 / columns.length}%` }}
          >
            {column.header}
          </div>
        ))}
      </div>

      {/* Virtualized rows */}
      <VirtualizedList
        items={data}
        itemHeight={rowHeight}
        containerHeight={containerHeight - 50} // Subtract header height
        renderItem={renderRow}
        loadMore={loadMore}
        hasNextPage={hasNextPage}
        loading={loading}
      />
    </div>
  );
}

/**
 * Hook for paginated data with virtualization
 */
export function usePaginatedData<T>(
  fetchFn: (page: number, pageSize: number) => Promise<{ data: T[]; hasMore: boolean; total: number }>,
  pageSize: number = 50
) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasNextPage, setHasNextPage] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<Error | null>(null);

  const loadMore = useCallback(async () => {
    if (loading || !hasNextPage) return;

    setLoading(true);
    setError(null);

    try {
      const result = await fetchFn(page, pageSize);
      
      setData(prev => [...prev, ...result.data]);
      setHasNextPage(result.hasMore);
      setTotal(result.total);
      setPage(prev => prev + 1);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to load data'));
    } finally {
      setLoading(false);
    }
  }, [fetchFn, page, pageSize, loading, hasNextPage]);

  const reset = useCallback(() => {
    setData([]);
    setPage(1);
    setHasNextPage(true);
    setTotal(0);
    setError(null);
  }, []);

  const refresh = useCallback(async () => {
    reset();
    await loadMore();
  }, [reset, loadMore]);

  // Load initial data
  useEffect(() => {
    if (data.length === 0 && !loading) {
      loadMore();
    }
  }, []);

  return {
    data,
    loading,
    hasNextPage,
    total,
    error,
    loadMore,
    reset,
    refresh,
  };
}

/**
 * Performance-optimized search with virtualization
 */
export function useVirtualizedSearch<T>(
  items: T[],
  searchFn: (item: T, query: string) => boolean,
  debounceMs: number = 300
) {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filteredItems, setFilteredItems] = useState<T[]>(items);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, debounceMs);

    return () => clearTimeout(timer);
  }, [query, debounceMs]);

  // Filter items based on debounced query
  useEffect(() => {
    if (!debouncedQuery.trim()) {
      setFilteredItems(items);
    } else {
      const filtered = items.filter(item => searchFn(item, debouncedQuery));
      setFilteredItems(filtered);
    }
  }, [items, debouncedQuery, searchFn]);

  return {
    query,
    setQuery,
    filteredItems,
    isSearching: query !== debouncedQuery,
  };
}

/**
 * Memory-efficient item renderer with recycling
 */
export class ItemRenderer<T> {
  private renderedItems = new Map<number, React.ReactElement>();
  private maxCacheSize: number;

  constructor(maxCacheSize: number = 100) {
    this.maxCacheSize = maxCacheSize;
  }

  render(
    item: T,
    index: number,
    style: React.CSSProperties,
    renderFn: (item: T, index: number, style: React.CSSProperties) => React.ReactNode
  ): React.ReactElement {
    const cacheKey = index;
    
    if (this.renderedItems.has(cacheKey)) {
      return this.renderedItems.get(cacheKey)!;
    }

    const element = React.createElement('div', { key: index }, renderFn(item, index, style));
    
    // Manage cache size
    if (this.renderedItems.size >= this.maxCacheSize) {
      const firstKey = this.renderedItems.keys().next().value;
      this.renderedItems.delete(firstKey);
    }
    
    this.renderedItems.set(cacheKey, element);
    return element;
  }

  clear(): void {
    this.renderedItems.clear();
  }
}