/**
 * CitationPopover Component
 * Displays citation information with source transcript snippets and timestamp links
 * Implements Requirements 5.4, 12.4, 12.5
 */

import React, { useState, useRef, useEffect } from 'react';

export interface Citation {
  id: string;
  sourceId: string;
  sourceType: 'transcript' | 'document' | 'audio' | 'video';
  sourceFileName: string;
  textSnippet: string;
  startTime?: number;
  endTime?: number;
  confidence: number;
  pageNumber?: number;
  lineNumber?: number;
  metadata?: Record<string, any>;
}

export interface CitationPopoverProps {
  citation: Citation;
  isOpen: boolean;
  onClose: () => void;
  onNavigateToSource?: (citation: Citation) => void;
  onEditCitation?: (citation: Citation) => void;
  onDeleteCitation?: (citationId: string) => void;
  anchorElement?: HTMLElement | null;
  className?: string;
}

export function CitationPopover({
  citation,
  isOpen,
  onClose,
  onNavigateToSource,
  onEditCitation,
  onDeleteCitation,
  anchorElement,
  className = '',
}: CitationPopoverProps) {
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const popoverRef = useRef<HTMLDivElement>(null);

  // Calculate popover position relative to anchor element
  useEffect(() => {
    if (isOpen && anchorElement && popoverRef.current) {
      const anchorRect = anchorElement.getBoundingClientRect();
      const popoverRect = popoverRef.current.getBoundingClientRect();
      
      let top = anchorRect.bottom + window.scrollY + 8;
      let left = anchorRect.left + window.scrollX;

      // Adjust if popover goes off-screen
      if (left + popoverRect.width > window.innerWidth) {
        left = window.innerWidth - popoverRect.width - 16;
      }

      if (top + popoverRect.height > window.innerHeight + window.scrollY) {
        top = anchorRect.top + window.scrollY - popoverRect.height - 8;
      }

      setPosition({ top, left });
    }
  }, [isOpen, anchorElement]);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node) &&
        anchorElement &&
        !anchorElement.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onClose, anchorElement]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const formatTime = (seconds?: number): string => {
    if (seconds === undefined) return '';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getSourceIcon = () => {
    switch (citation.sourceType) {
      case 'transcript':
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.841 8.841 0 01-4.083-.98L2 17l1.338-3.123C2.493 12.767 2 11.434 2 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM7 9H5v2h2V9zm8 0h-2v2h2V9zM9 9h2v2H9V9z" clipRule="evenodd"/>
          </svg>
        );
      case 'audio':
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path d="M18 3a1 1 0 00-1.196-.98l-10 2A1 1 0 006 5v9.114A4.369 4.369 0 005 14c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V7.82l8-1.6v5.894A4.37 4.37 0 0015 12c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V3z"/>
          </svg>
        );
      case 'video':
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z"/>
          </svg>
        );
      default:
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd"/>
          </svg>
        );
    }
  };

  const getConfidenceColor = (confidence: number): string => {
    if (confidence >= 0.8) return 'text-green-600 bg-green-100';
    if (confidence >= 0.6) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  return (
    <div
      ref={popoverRef}
      className={`fixed z-50 w-96 bg-white rounded-lg shadow-xl border border-gray-200 ${className}`}
      style={{ top: `${position.top}px`, left: `${position.left}px` }}
    >
      {/* Header */}
      <div className="flex items-start justify-between p-4 border-b border-gray-200">
        <div className="flex items-center space-x-2 flex-1">
          <div className="text-blue-600">{getSourceIcon()}</div>
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-gray-900 text-sm truncate">
              {citation.sourceFileName}
            </h4>
            <p className="text-xs text-gray-500 capitalize">{citation.sourceType}</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 transition-colors"
          aria-label="Close citation"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"/>
          </svg>
        </button>
      </div>

      {/* Content */}
      <div className="p-4 space-y-3">
        {/* Text Snippet */}
        <div>
          <label className="text-xs font-medium text-gray-700 uppercase tracking-wide">
            Source Excerpt
          </label>
          <div className="mt-1 p-3 bg-gray-50 rounded border border-gray-200">
            <p className="text-sm text-gray-800 italic leading-relaxed">
              "{citation.textSnippet}"
            </p>
          </div>
        </div>

        {/* Timestamp (for audio/video/transcript) */}
        {(citation.startTime !== undefined || citation.endTime !== undefined) && (
          <div>
            <label className="text-xs font-medium text-gray-700 uppercase tracking-wide">
              Timestamp
            </label>
            <div className="mt-1 flex items-center space-x-2">
              <div className="flex items-center space-x-1 text-sm text-gray-700">
                <svg className="w-4 h-4 text-gray-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd"/>
                </svg>
                <span className="font-mono">
                  {formatTime(citation.startTime)}
                  {citation.endTime && ` - ${formatTime(citation.endTime)}`}
                </span>
              </div>
              {onNavigateToSource && (
                <button
                  onClick={() => onNavigateToSource(citation)}
                  className="text-xs text-blue-600 hover:text-blue-800 font-medium flex items-center space-x-1"
                >
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/>
                    <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd"/>
                  </svg>
                  <span>Jump to Source</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Page/Line Number (for documents) */}
        {(citation.pageNumber !== undefined || citation.lineNumber !== undefined) && (
          <div>
            <label className="text-xs font-medium text-gray-700 uppercase tracking-wide">
              Location
            </label>
            <div className="mt-1 text-sm text-gray-700">
              {citation.pageNumber && <span>Page {citation.pageNumber}</span>}
              {citation.pageNumber && citation.lineNumber && <span>, </span>}
              {citation.lineNumber && <span>Line {citation.lineNumber}</span>}
            </div>
          </div>
        )}

        {/* Confidence Score */}
        <div>
          <label className="text-xs font-medium text-gray-700 uppercase tracking-wide">
            Confidence
          </label>
          <div className="mt-1 flex items-center space-x-2">
            <div className="flex-1 bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full ${
                  citation.confidence >= 0.8 ? 'bg-green-500' :
                  citation.confidence >= 0.6 ? 'bg-yellow-500' :
                  'bg-red-500'
                }`}
                style={{ width: `${citation.confidence * 100}%` }}
              />
            </div>
            <span className={`text-xs font-medium px-2 py-1 rounded ${getConfidenceColor(citation.confidence)}`}>
              {Math.round(citation.confidence * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end space-x-2 p-4 border-t border-gray-200 bg-gray-50 rounded-b-lg">
        {onEditCitation && (
          <button
            onClick={() => onEditCitation(citation)}
            className="px-3 py-1.5 text-sm text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded transition-colors flex items-center space-x-1"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"/>
            </svg>
            <span>Edit</span>
          </button>
        )}
        {onDeleteCitation && (
          <button
            onClick={() => {
              if (confirm('Are you sure you want to delete this citation?')) {
                onDeleteCitation(citation.id);
                onClose();
              }
            }}
            className="px-3 py-1.5 text-sm text-red-600 hover:text-red-800 hover:bg-red-50 rounded transition-colors flex items-center space-x-1"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"/>
            </svg>
            <span>Delete</span>
          </button>
        )}
      </div>
    </div>
  );
}

export default CitationPopover;
