/**
 * InlineCitation Component
 * Inline citation marker that triggers citation popover
 * Implements Requirements 5.4, 12.4, 12.5
 */

import React, { useState, useRef } from 'react';
import { CitationPopover, Citation } from './CitationPopover';

export interface InlineCitationProps {
  citation: Citation;
  citationNumber?: number;
  onNavigateToSource?: (citation: Citation) => void;
  onEditCitation?: (citation: Citation) => void;
  onDeleteCitation?: (citationId: string) => void;
  variant?: 'superscript' | 'inline' | 'badge';
  showConfidence?: boolean;
  className?: string;
}

export function InlineCitation({
  citation,
  citationNumber,
  onNavigateToSource,
  onEditCitation,
  onDeleteCitation,
  variant = 'superscript',
  showConfidence = false,
  className = '',
}: InlineCitationProps) {
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const markerRef = useRef<HTMLSpanElement>(null);

  const getConfidenceColor = (confidence: number): string => {
    if (confidence >= 0.8) return 'border-green-500 text-green-700';
    if (confidence >= 0.6) return 'border-yellow-500 text-yellow-700';
    return 'border-red-500 text-red-700';
  };

  const renderMarker = () => {
    const baseClasses = 'cursor-pointer transition-all hover:scale-110';
    
    switch (variant) {
      case 'superscript':
        return (
          <sup
            ref={markerRef}
            onClick={() => setIsPopoverOpen(true)}
            className={`${baseClasses} text-blue-600 hover:text-blue-800 font-medium ${className}`}
            title="View citation"
          >
            [{citationNumber || '?'}]
          </sup>
        );

      case 'inline':
        return (
          <span
            ref={markerRef}
            onClick={() => setIsPopoverOpen(true)}
            className={`${baseClasses} inline-flex items-center space-x-1 px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 hover:bg-blue-200 ${className}`}
            title="View citation"
          >
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd"/>
            </svg>
            <span>{citationNumber || '?'}</span>
          </span>
        );

      case 'badge':
        return (
          <span
            ref={markerRef}
            onClick={() => setIsPopoverOpen(true)}
            className={`${baseClasses} inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium border-2 ${
              showConfidence ? getConfidenceColor(citation.confidence) : 'border-blue-500 text-blue-700'
            } bg-white hover:shadow-md ${className}`}
            title="View citation"
          >
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd"/>
            </svg>
            <span>{citationNumber || citation.sourceFileName.substring(0, 10)}</span>
            {showConfidence && (
              <span className="text-xs opacity-75">
                {Math.round(citation.confidence * 100)}%
              </span>
            )}
          </span>
        );

      default:
        return null;
    }
  };

  return (
    <>
      {renderMarker()}
      <CitationPopover
        citation={citation}
        isOpen={isPopoverOpen}
        onClose={() => setIsPopoverOpen(false)}
        onNavigateToSource={onNavigateToSource}
        onEditCitation={onEditCitation}
        onDeleteCitation={onDeleteCitation}
        anchorElement={markerRef.current}
      />
    </>
  );
}

export default InlineCitation;
