/**
 * AIInsightPanel Component Tests
 */

import { render, screen } from '@testing-library/react';
import { vi, describe, it, expect } from 'vitest';
import { AIInsightPanel } from '../AIInsightPanel';

// Mock theme provider
vi.mock('../theme/theme-provider', () => ({
  useTheme: () => ({
    config: {
      colors: {
        primary: '#4A90E2',
        secondary: '#FF8C42',
      },
    },
  }),
  useThemeStyles: () => ({}),
}));

describe('AIInsightPanel', () => {
  const mockInsights = [
    {
      id: 'insight-1',
      type: 'suggestion' as const,
      title: 'Optimize team capacity',
      description: 'Team utilization is very high. Consider load balancing.',
      confidence: 85,
      impact: 'high' as const,
      category: 'resources' as const,
      data: {
        currentValue: 95,
        predictedValue: 85,
        trend: 'down' as const,
        timeframe: '2 weeks',
        affectedItems: ['Team A', 'Team B'],
      },
      actions: [
        {
          id: 'action-1',
          label: 'Redistribute tasks',
          type: 'primary' as const,
          action: 'redistribute-tasks',
        },
      ],
      createdAt: new Date('2024-01-01'),
      isRead: false,
      isDismissed: false,
    },
  ];

  const mockPredictiveMetrics = {
    projectCompletion: {
      estimatedDate: new Date('2024-06-01'),
      confidence: 0.85,
      factors: ['Team velocity', 'Scope changes', 'Resource availability'],
    },
    resourceUtilization: {
      current: 85,
      predicted: 75,
      bottlenecks: ['Code Review', 'Testing'],
      recommendations: [],
      allocation: [],
    },
    qualityScore: {
      current: 4.2,
      trend: 'improving' as const,
      riskFactors: ['Technical debt', 'Test coverage'],
    },
    teamVelocity: {
      current: 12,
      predicted: 14,
      trend: 15.5,
      historicalData: [],
    },
  };

  it('renders AI insights panel with header', () => {
    render(
      <AIInsightPanel
        insights={mockInsights}
        metrics={mockPredictiveMetrics}
        isLoading={false}
        showPredictions={true}
        showSuggestions={true}
        showTrends={true}
      />
    );

    expect(screen.getByText('AI Insights')).toBeInTheDocument();
    expect(screen.getByText('Smart suggestions and predictive analytics')).toBeInTheDocument();
  });


});