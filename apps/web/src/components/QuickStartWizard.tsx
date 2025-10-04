/**
 * Quick Start Wizard Component
 * Guides new users through the document generation process with sample data
 */

import React, { useState } from 'react';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface QuickStartStep {
  id: string;
  title: string;
  description: string;
  action: string;
  estimatedTime: string;
}

interface QuickStartWizardProps {
  onComplete?: () => void;
  onSkip?: () => void;
}

export const QuickStartWizard: React.FC<QuickStartWizardProps> = ({
  onComplete,
  onSkip,
}) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);

  const steps: QuickStartStep[] = [
    {
      id: 'welcome',
      title: 'Welcome to AutoBotZ PM',
      description: 'Transform meeting recordings into professional requirements documents in minutes with AI-powered analysis',
      action: 'Get Started',
      estimatedTime: '10-15 minutes total',
    },
    {
      id: 'upload',
      title: 'Upload Meeting Recording or Transcript',
      description: 'Try it with our sample e-commerce requirements meeting transcript',
      action: 'Use Sample Transcript',
      estimatedTime: '30 seconds',
    },
    {
      id: 'template',
      title: 'Choose Document Template',
      description: 'Select Business Requirements Document (BRD) to see how we extract and organize requirements',
      action: 'Select BRD Template',
      estimatedTime: '10 seconds',
    },
    {
      id: 'generate',
      title: 'AI Processing',
      description: 'Watch as our AI extracts requirements, identifies stakeholders, and generates citations from the transcript',
      action: 'Generate Document',
      estimatedTime: '2-3 minutes',
    },
    {
      id: 'review',
      title: 'Review Generated Document',
      description: 'Explore the split-view editor with AI-generated content and inline citations',
      action: 'Open Editor',
      estimatedTime: '5 minutes',
    },
    {
      id: 'export',
      title: 'Export and Share',
      description: 'See how easy it is to export to PDF/DOCX or integrate with Confluence and Jira',
      action: 'View Export Options',
      estimatedTime: '30 seconds',
    },
  ];

  const handleNext = async () => {
    if (currentStep === steps.length - 1) {
      onComplete?.();
      return;
    }

    // Simulate processing for generate step
    if (steps[currentStep].id === 'generate') {
      setIsProcessing(true);
      await new Promise(resolve => setTimeout(resolve, 3000));
      setIsProcessing(false);
    }

    setCurrentStep(prev => Math.min(prev + 1, steps.length - 1));
  };

  const handleBack = () => {
    setCurrentStep(prev => Math.max(prev - 1, 0));
  };

  const handleSkip = () => {
    onSkip?.();
  };

  const currentStepData = steps[currentStep];
  const progress = ((currentStep + 1) / steps.length) * 100;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <Card className="max-w-2xl w-full bg-white rounded-lg shadow-xl">
        {/* Progress Bar */}
        <div className="h-2 bg-gray-200 rounded-t-lg overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Content */}
        <div className="p-8">
          {/* Step Indicator */}
          <div className="flex items-center justify-between mb-6">
            <div className="text-sm text-gray-500">
              Step {currentStep + 1} of {steps.length}
            </div>
            <div className="text-sm text-gray-500">
              {currentStepData.estimatedTime}
            </div>
          </div>

          {/* Step Content */}
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              {currentStepData.title}
            </h2>
            <p className="text-lg text-gray-600 leading-relaxed">
              {currentStepData.description}
            </p>
          </div>

          {/* Processing Indicator */}
          {isProcessing && (
            <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="flex items-center space-x-3">
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600" />
                <span className="text-blue-700 font-medium">
                  Processing your document...
                </span>
              </div>
              <div className="mt-2 text-sm text-blue-600">
                Extracting requirements, identifying stakeholders, and generating citations
              </div>
            </div>
          )}

          {/* Feature Highlights for Welcome Step */}
          {currentStep === 0 && (
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="text-2xl mb-2">🤖</div>
                <div className="font-semibold text-gray-900 mb-1">
                  AI-Powered Extraction
                </div>
                <div className="text-sm text-gray-600">
                  Automatically extract requirements from meetings
                </div>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="text-2xl mb-2">📝</div>
                <div className="font-semibold text-gray-900 mb-1">
                  Professional Templates
                </div>
                <div className="text-sm text-gray-600">
                  BRD, PRD, PDD, SDD, and ADLC templates
                </div>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="text-2xl mb-2">🔗</div>
                <div className="font-semibold text-gray-900 mb-1">
                  Source Citations
                </div>
                <div className="text-sm text-gray-600">
                  Every requirement linked to source material
                </div>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="text-2xl mb-2">🚀</div>
                <div className="font-semibold text-gray-900 mb-1">
                  Fast Processing
                </div>
                <div className="text-sm text-gray-600">
                  Generate documents in under 3 minutes
                </div>
              </div>
            </div>
          )}

          {/* Sample Data Preview */}
          {currentStep === 1 && (
            <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
              <div className="flex items-start space-x-3">
                <div className="text-2xl">📄</div>
                <div className="flex-1">
                  <div className="font-semibold text-gray-900 mb-1">
                    Sample Transcript: E-Commerce Requirements Meeting
                  </div>
                  <div className="text-sm text-gray-600 mb-2">
                    45-minute meeting with 4 participants discussing requirements for a new e-commerce platform
                  </div>
                  <div className="flex items-center space-x-4 text-xs text-gray-500">
                    <span>Duration: 45 min</span>
                    <span>•</span>
                    <span>Speakers: 4</span>
                    <span>•</span>
                    <span>Topics: Checkout, Search, Inventory, Security</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Template Selection */}
          {currentStep === 2 && (
            <div className="grid grid-cols-1 gap-3 mb-6">
              {['BRD', 'PRD', 'PDD', 'SDD', 'ADLC'].map(template => (
                <div
                  key={template}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    template === 'BRD'
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="font-semibold text-gray-900">
                    {template} - {getTemplateFullName(template)}
                  </div>
                  <div className="text-sm text-gray-600 mt-1">
                    {getTemplateDescription(template)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-6 border-t border-gray-200">
            <div className="flex items-center space-x-3">
              {currentStep > 0 && (
                <Button
                  variant="outline"
                  onClick={handleBack}
                  disabled={isProcessing}
                >
                  Back
                </Button>
              )}
              <Button
                variant="ghost"
                onClick={handleSkip}
                disabled={isProcessing}
              >
                Skip Tutorial
              </Button>
            </div>
            <Button
              onClick={handleNext}
              disabled={isProcessing}
              className="min-w-[120px]"
            >
              {isProcessing ? (
                <span className="flex items-center space-x-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                  <span>Processing...</span>
                </span>
              ) : currentStep === steps.length - 1 ? (
                'Finish'
              ) : (
                currentStepData.action
              )}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};

function getTemplateFullName(template: string): string {
  const names: Record<string, string> = {
    BRD: 'Business Requirements Document',
    PRD: 'Product Requirements Document',
    PDD: 'Process Design Document',
    SDD: 'Solution Design Document',
    ADLC: 'Automation Design Lifecycle',
  };
  return names[template] || template;
}

function getTemplateDescription(template: string): string {
  const descriptions: Record<string, string> = {
    BRD: 'Business objectives, stakeholders, and high-level requirements',
    PRD: 'Product features, user stories, and acceptance criteria',
    PDD: 'Process flows, business rules, and exception handling',
    SDD: 'Technical architecture, system design, and integration points',
    ADLC: 'Automation design, exception matrix, and queue/asset definitions',
  };
  return descriptions[template] || '';
}
