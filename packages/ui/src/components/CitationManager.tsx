/**
 * CitationManager Component
 * Manages citations for a document with validation and broken link detection
 * Implements Requirements 5.4, 12.4, 12.5
 */

import { useState, useCallback, useMemo } from 'react';
import type { Citation } from './CitationPopover';

export interface CitationManagerProps {
  citations: Citation[];
  onAddCitation?: (citation: Omit<Citation, 'id'>) => void;
  onUpdateCitation?: (citationId: string, updates: Partial<Citation>) => void;
  onDeleteCitation?: (citationId: string) => void;
  onValidateCitations?: () => Promise<ValidationResult[]>;
  onNavigateToSource?: (citation: Citation) => void;
  className?: string;
}

export interface ValidationResult {
  citationId: string;
  isValid: boolean;
  issues: string[];
  warnings: string[];
}

export function CitationManager({
  citations,
  onAddCitation,
  onUpdateCitation,
  onDeleteCitation,
  onValidateCitations,
  onNavigateToSource,
  className = '',
}: CitationManagerProps) {
  const [validationResults, setValidationResults] = useState<ValidationResult[]>([]);
  const [isValidating, setIsValidating] = useState(false);
  const [filterType, setFilterType] = useState<'all' | Citation['sourceType']>('all');
  const [sortBy, setSortBy] = useState<'confidence' | 'source' | 'timestamp'>('confidence');
  const [searchQuery, setSearchQuery] = useState('');

  // Validate all citations
  const handleValidate = useCallback(async () => {
    if (!onValidateCitations) return;
    
    setIsValidating(true);
    try {
      const results = await onValidateCitations();
      setValidationResults(results);
    } catch (error) {
      console.error('Citation validation failed:', error);
    } finally {
      setIsValidating(false);
    }
  }, [onValidateCitations]);

  // Filter and sort citations
  const filteredAndSortedCitations = useMemo(() => {
    let filtered = citations;

    // Apply type filter
    if (filterType !== 'all') {
      filtered = filtered.filter(c => c.sourceType === filterType);
    }

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(c =>
        c.sourceFileName.toLowerCase().includes(query) ||
        c.textSnippet.toLowerCase().includes(query)
      );
    }

    // Apply sorting
    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'confidence':
          return b.confidence - a.confidence;
        case 'source':
          return a.sourceFileName.localeCompare(b.sourceFileName);
        case 'timestamp':
          return (a.startTime || 0) - (b.startTime || 0);
        default:
          return 0;
      }
    });

    return sorted;
  }, [citations, filterType, sortBy, searchQuery]);

  // Get validation result for a citation
  const getValidationResult = useCallback((citationId: string) => {
    return validationResults.find(r => r.citationId === citationId);
  }, [validationResults]);

  // Statistics
  const stats = useMemo(() => {
    const total = citations.length;
    const byType = citations.reduce((acc, c) => {
      acc[c.sourceType] = (acc[c.sourceType] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const avgConfidence = citations.length > 0
      ? citations.reduce((sum, c) => sum + c.confidence, 0) / citations.length
      : 0;
    
    const lowConfidence = citations.filter(c => c.confidence < 0.6).length;
    const brokenLinks = validationResults.filter(r => !r.isValid).length;

    return { total, byType, avgConfidence, lowConfidence, brokenLinks };
  }, [citations, validationResults]);

  return (
    <div className={`citation-manager bg-white rounded-lg shadow-sm border border-gray-200 ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Citation Manager</h3>
            <p className="text-sm text-gray-500 mt-1">
              {stats.total} citation{stats.total !== 1 ? 's' : ''} • 
              Avg confidence: {Math.round(stats.avgConfidence * 100)}%
              {stats.lowConfidence > 0 && (
                <span className="text-yellow-600 ml-2">
                  • {stats.lowConfidence} low confidence
                </span>
              )}
              {stats.brokenLinks > 0 && (
                <span className="text-red-600 ml-2">
                  • {stats.brokenLinks} broken link{stats.brokenLinks !== 1 ? 's' : ''}
                </span>
              )}
            </p>
          </div>
          
          {onValidateCitations && (
            <button
              onClick={handleValidate}
              disabled={isValidating}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors flex items-center space-x-2"
            >
              {isValidating ? (
                <>
                  <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                  </svg>
                  <span>Validating...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
                  </svg>
                  <span>Validate All</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Search and Filters */}
        <div className="flex items-center space-x-3">
          <div className="flex-1 relative">
            <input
              type="text"
              placeholder="Search citations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd"/>
            </svg>
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="all">All Types ({stats.total})</option>
            {Object.entries(stats.byType).map(([type, count]) => (
              <option key={type} value={type}>
                {type.charAt(0).toUpperCase() + type.slice(1)} ({count})
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            <option value="confidence">Sort by Confidence</option>
            <option value="source">Sort by Source</option>
            <option value="timestamp">Sort by Timestamp</option>
          </select>
        </div>
      </div>

      {/* Citation List */}
      <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
        {filteredAndSortedCitations.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            <svg className="w-12 h-12 mx-auto mb-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
            </svg>
            <p className="font-medium">No citations found</p>
            <p className="text-sm mt-1">
              {searchQuery ? 'Try adjusting your search or filters' : 'Citations will appear here as you add them'}
            </p>
          </div>
        ) : (
          filteredAndSortedCitations.map((citation, index) => {
            const validation = getValidationResult(citation.id);
            const hasIssues = validation && !validation.isValid;
            const hasWarnings = validation && validation.warnings.length > 0;

            return (
              <div
                key={citation.id}
                className={`p-4 hover:bg-gray-50 transition-colors ${
                  hasIssues ? 'bg-red-50' : hasWarnings ? 'bg-yellow-50' : ''
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2 mb-2">
                      <span className="text-sm font-medium text-gray-900">
                        [{index + 1}]
                      </span>
                      <span className="text-sm text-gray-600 truncate">
                        {citation.sourceFileName}
                      </span>
                      <span className={`px-2 py-0.5 text-xs rounded-full ${
                        citation.confidence >= 0.8 ? 'bg-green-100 text-green-700' :
                        citation.confidence >= 0.6 ? 'bg-yellow-100 text-yellow-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        {Math.round(citation.confidence * 100)}%
                      </span>
                      <span className="px-2 py-0.5 text-xs rounded bg-gray-100 text-gray-700 capitalize">
                        {citation.sourceType}
                      </span>
                    </div>

                    <p className="text-sm text-gray-700 line-clamp-2 mb-2">
                      "{citation.textSnippet}"
                    </p>

                    {(citation.startTime !== undefined || citation.pageNumber !== undefined) && (
                      <div className="flex items-center space-x-3 text-xs text-gray-500">
                        {citation.startTime !== undefined && (
                          <span className="flex items-center space-x-1">
                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd"/>
                            </svg>
                            <span>{Math.floor(citation.startTime / 60)}:{(citation.startTime % 60).toString().padStart(2, '0')}</span>
                          </span>
                        )}
                        {citation.pageNumber !== undefined && (
                          <span>Page {citation.pageNumber}</span>
                        )}
                      </div>
                    )}

                    {/* Validation Issues */}
                    {validation && (
                      <div className="mt-2 space-y-1">
                        {validation.issues.map((issue, i) => (
                          <div key={i} className="flex items-start space-x-1 text-xs text-red-600">
                            <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd"/>
                            </svg>
                            <span>{issue}</span>
                          </div>
                        ))}
                        {validation.warnings.map((warning, i) => (
                          <div key={i} className="flex items-start space-x-1 text-xs text-yellow-600">
                            <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd"/>
                            </svg>
                            <span>{warning}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center space-x-2 ml-4">
                    {onNavigateToSource && (
                      <button
                        onClick={() => onNavigateToSource(citation)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        title="Navigate to source"
                      >
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/>
                          <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd"/>
                        </svg>
                      </button>
                    )}
                    {onUpdateCitation && (
                      <button
                        onClick={() => onUpdateCitation(citation.id, {})}
                        className="p-2 text-gray-600 hover:bg-gray-100 rounded transition-colors"
                        title="Edit citation"
                      >
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"/>
                        </svg>
                      </button>
                    )}
                    {onDeleteCitation && (
                      <button
                        onClick={() => {
                          if (confirm('Are you sure you want to delete this citation?')) {
                            onDeleteCitation(citation.id);
                          }
                        }}
                        className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                        title="Delete citation"
                      >
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"/>
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default CitationManager;