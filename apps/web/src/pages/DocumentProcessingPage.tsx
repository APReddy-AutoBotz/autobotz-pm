// Document Processing Page
// Page that displays the processing status dashboard for document generation

import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ProcessingStatusDashboard } from '../components/ProcessingStatusDashboard';

export const DocumentProcessingPage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!jobId) {
      setError('No job ID provided');
      setTimeout(() => navigate('/documents/upload'), 2000);
    }
  }, [jobId, navigate]);

  const handleComplete = (result: any) => {
    console.log('Document processing completed:', result);
    
    // Show success notification
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg z-50';
    notification.textContent = 'Document generated successfully!';
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);

    // Navigate to document editor after a short delay
    setTimeout(() => {
      if (result.documentId) {
        navigate(`/documents/${result.documentId}/edit`);
      } else {
        navigate('/documents');
      }
    }, 2000);
  };

  const handleError = (errorMessage: string) => {
    console.error('Document processing failed:', errorMessage);
    setError(errorMessage);
    
    // Show error notification
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-red-500 text-white px-6 py-3 rounded-lg shadow-lg z-50';
    notification.textContent = 'Processing failed. Please try again.';
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 5000);
  };

  const handleCancel = () => {
    console.log('Document processing cancelled');
    
    // Show cancellation notification
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-yellow-500 text-white px-6 py-3 rounded-lg shadow-lg z-50';
    notification.textContent = 'Processing cancelled';
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 3000);

    // Navigate back to upload page
    setTimeout(() => {
      navigate('/documents/upload');
    }, 1000);
  };

  if (error && !jobId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-red-600 text-xl font-semibold mb-4">
            {error}
          </div>
          <p className="text-gray-600">Redirecting to upload page...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <ProcessingStatusDashboard
          jobId={jobId!}
          onComplete={handleComplete}
          onError={handleError}
          onCancel={handleCancel}
        />
      </div>
    </div>
  );
};

export default DocumentProcessingPage;
