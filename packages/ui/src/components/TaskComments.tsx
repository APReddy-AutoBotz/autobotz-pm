import React, { useState } from 'react';
import { clsx } from 'clsx';
import { 
  MessageSquare, 
  Send, 
  Edit3, 
  Trash2, 
  User,
  Clock
} from 'lucide-react';
import { Button } from './Button';
import { FormTextarea } from './Form';

export interface TaskCommentsProps {
  comments: Comment[];
  onAddComment: (content: string) => Promise<void>;
  onEditComment: (commentId: string, content: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  currentUserId: string;
  loading?: boolean;
  className?: string;
}

export interface Comment {
  id: string;
  content: string;
  authorId: string;
  author: {
    id: string;
    name: string;
    avatar?: string;
  };
  createdAt: Date;
  updatedAt: Date;
  mentions?: string[];
}

export const TaskComments: React.FC<TaskCommentsProps> = ({
  comments,
  onAddComment,
  onEditComment,
  onDeleteComment,
  currentUserId,
  loading = false,
  className
}) => {
  const [newComment, setNewComment] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAddComment = async () => {
    if (!newComment.trim()) return;

    try {
      setSubmitting(true);
      await onAddComment(newComment.trim());
      setNewComment('');
    } catch (error) {
      console.error('Failed to add comment:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditComment = async (commentId: string) => {
    if (!editingContent.trim()) return;

    try {
      setSubmitting(true);
      await onEditComment(commentId, editingContent.trim());
      setEditingCommentId(null);
      setEditingContent('');
    } catch (error) {
      console.error('Failed to edit comment:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!confirm('Are you sure you want to delete this comment?')) return;

    try {
      await onDeleteComment(commentId);
    } catch (error) {
      console.error('Failed to delete comment:', error);
    }
  };

  const startEditing = (comment: Comment) => {
    setEditingCommentId(comment.id);
    setEditingContent(comment.content);
  };

  const cancelEditing = () => {
    setEditingCommentId(null);
    setEditingContent('');
  };

  const formatDate = (date: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const renderCommentContent = (content: string) => {
    // Simple @mention highlighting
    const mentionRegex = /@(\w+)/g;
    const parts = content.split(mentionRegex);
    
    return parts.map((part, index) => {
      if (index % 2 === 1) {
        // This is a mention
        return (
          <span key={index} className="text-blue-600 font-medium">
            @{part}
          </span>
        );
      }
      return part;
    });
  };

  return (
    <div className={clsx('space-y-4', className)}>
      {/* Comments Header */}
      <div className="flex items-center space-x-2">
        <MessageSquare size={16} className="text-gray-500" />
        <h3 className="text-sm font-medium text-gray-900">
          Comments ({comments.length})
        </h3>
      </div>

      {/* Comments List */}
      <div className="space-y-4">
        {comments.length === 0 ? (
          <div className="text-center py-6 text-gray-500">
            <MessageSquare size={24} className="mx-auto mb-2 text-gray-300" />
            <p className="text-sm">No comments yet</p>
            <p className="text-xs">Be the first to add a comment</p>
          </div>
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="flex space-x-3">
              {/* Avatar */}
              <div className="flex-shrink-0">
                {comment.author.avatar ? (
                  <img
                    src={comment.author.avatar}
                    alt={comment.author.name}
                    className="w-8 h-8 rounded-full"
                  />
                ) : (
                  <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center">
                    <User size={16} className="text-gray-600" />
                  </div>
                )}
              </div>

              {/* Comment Content */}
              <div className="flex-1 min-w-0">
                <div className="bg-gray-50 rounded-lg p-3">
                  {/* Comment Header */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-medium text-gray-900">
                        {comment.author.name}
                      </span>
                      <div className="flex items-center space-x-1 text-xs text-gray-500">
                        <Clock size={12} />
                        <span>{formatDate(comment.createdAt)}</span>
                        {comment.updatedAt > comment.createdAt && (
                          <span>(edited)</span>
                        )}
                      </div>
                    </div>

                    {/* Comment Actions */}
                    {comment.authorId === currentUserId && (
                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => startEditing(comment)}
                          className="p-1 text-gray-400 hover:text-gray-600 rounded"
                          disabled={submitting}
                        >
                          <Edit3 size={12} />
                        </button>
                        <button
                          onClick={() => handleDeleteComment(comment.id)}
                          className="p-1 text-gray-400 hover:text-red-600 rounded"
                          disabled={submitting}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Comment Body */}
                  {editingCommentId === comment.id ? (
                    <div className="space-y-2">
                      <FormTextarea
                        value={editingContent}
                        onChange={(value) => setEditingContent(value)}
                        placeholder="Edit your comment..."
                        rows={3}
                        className="text-sm"
                        preventFocusLoss={true}
                        debugMode={process.env.NODE_ENV === 'development'}
                      />
                      <div className="flex items-center space-x-2">
                        <Button
                          size="sm"
                          onClick={() => handleEditComment(comment.id)}
                          loading={submitting}
                          disabled={!editingContent.trim()}
                        >
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={cancelEditing}
                          disabled={submitting}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-sm text-gray-700 whitespace-pre-wrap">
                      {renderCommentContent(comment.content)}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Comment */}
      <div className="border-t border-gray-200 pt-4">
        <div className="space-y-3">
          <FormTextarea
            value={newComment}
            onChange={(value) => setNewComment(value)}
            placeholder="Add a comment... Use @username to mention someone"
            rows={3}
            disabled={loading}
            preventFocusLoss={true}
            debugMode={process.env.NODE_ENV === 'development'}
          />
          <div className="flex items-center justify-between">
            <div className="text-xs text-gray-500">
              Tip: Use @username to mention team members
            </div>
            <Button
              onClick={handleAddComment}
              loading={submitting}
              disabled={!newComment.trim() || loading}
              size="sm"
            >
              <Send size={14} className="mr-2" />
              Comment
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};