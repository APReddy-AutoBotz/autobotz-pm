/**
 * AIInsightPanel Component
 * Smart suggestions and predictive analytics
 */

import { useState, useEffect, useCallback } from 'react';
import { useTheme, useThemeStyles } from '../theme/theme-provider';

export interface AIInsight {
  id: string;
  type: 'suggestion' | 'prediction' | 'warning' | 'optimization' | 'trend';
  title: string;
  description: string;
  confidence: number; // 0-100
  impact: 'low' | 'medium' | 'high' | 'critical';
  category: 'productivity' | 'quality' | 'timeline' | 'resources' | 'risk';
  data?: {
    currentValue?: number;
    predictedValue?: number;
    trend?: 'up' | 'down' | 'stable';
    timeframe?: string;
    affectedItems?: string[];
  };
  actions?: {
    id: string;
    label: string;
    type: 'primary' | 'secondary' | 'danger';
    action: string;
  }[];
  createdAt: Date;
  isRead: boolean;
  isDismissed: boolean;
}

export interface PredictiveMetrics {
  projectCompletion: {
    estimatedDate: Date;
    confidence: number;
    factors: string[];
    milestones?: Array<{
      name: string;
      date: Date;
      confidence: number;
      status: 'on-track' | 'at-risk' | 'delayed';
    }>;
  };
  resourceUtilization: {
    current: number;
    predicted: number;
    bottlenecks: string[];
    recommendations: Array<{
      type: 'rebalance' | 'hire' | 'training' | 'process-improvement';
      description: string;
      impact: 'low' | 'medium' | 'high';
      effort: 'low' | 'medium' | 'high';
    }>;
    allocation: Array<{
      resource: string;
      currentLoad: number;
      optimalLoad: number;
      skills: string[];
      availability: number;
    }>;
  };
  qualityScore: {
    current: number;
    trend: 'improving' | 'declining' | 'stable';
    riskFactors: string[];
    predictions: Array<{
      timeframe: string;
      predictedScore: number;
      confidence: number;
    }>;
  };
  teamVelocity: {
    current: number;
    predicted: number;
    trend: number; // percentage change
    historicalData: Array<{
      period: string;
      velocity: number;
      predictedVelocity?: number;
    }>;
  };
  riskAssessment: {
    overallRisk: 'low' | 'medium' | 'high' | 'critical';
    risks: Array<{
      id: string;
      category: 'schedule' | 'resource' | 'quality' | 'scope' | 'technical';
      description: string;
      probability: number; // 0-1
      impact: 'low' | 'medium' | 'high' | 'critical';
      mitigation: string[];
      status: 'identified' | 'monitoring' | 'mitigating' | 'resolved';
    }>;
    trends: Array<{
      period: string;
      riskScore: number;
    }>;
  };
}

export interface AIInsightPanelProps {
  insights: AIInsight[];
  metrics?: PredictiveMetrics;
  isLoading?: boolean;
  showPredictions?: boolean;
  showSuggestions?: boolean;
  showTrends?: boolean;
  onInsightAction?: (insightId: string, actionId: string) => void;
  onInsightDismiss?: (insightId: string) => void;
  onInsightRead?: (insightId: string) => void;
  onRefreshInsights?: () => void;
  className?: string;
}

const insightIcons = {
  suggestion: '💡',
  prediction: '🔮',
  warning: '⚠️',
  optimization: '⚡',
  trend: '📈',
};

const impactColors = {
  low: 'bg-blue-50 border-blue-200 text-blue-800',
  medium: 'bg-yellow-50 border-yellow-200 text-yellow-800',
  high: 'bg-orange-50 border-orange-200 text-orange-800',
  critical: 'bg-red-50 border-red-200 text-red-800',
};

const categoryColors = {
  productivity: '#10B981',
  quality: '#3B82F6',
  timeline: '#F59E0B',
  resources: '#8B5CF6',
  risk: '#EF4444',
};

export function AIInsightPanel({
  insights,
  metrics,
  isLoading = false,
  showPredictions = true,
  showSuggestions = true,
  showTrends = true,
  onInsightAction,
  onInsightDismiss,
  onInsightRead,
  onRefreshInsights,
  className = '',
}: AIInsightPanelProps) {
  const { } = useTheme();
  const { } = useThemeStyles();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date' | 'impact' | 'confidence'>('date');
  const [expandedInsight, setExpandedInsight] = useState<string | null>(null);

  // Filter insights based on selected category and visibility settings
  const filteredInsights = insights.filter(insight => {
    if (insight.isDismissed) return false;
    
    if (!showSuggestions && insight.type === 'suggestion') return false;
    if (!showPredictions && insight.type === 'prediction') return false;
    if (!showTrends && insight.type === 'trend') return false;
    
    if (selectedCategory !== 'all' && insight.category !== selectedCategory) return false;
    
    return true;
  });

  // Sort insights
  const sortedInsights = [...filteredInsights].sort((a, b) => {
    switch (sortBy) {
      case 'impact':
        const impactOrder = { critical: 4, high: 3, medium: 2, low: 1 };
        return impactOrder[b.impact] - impactOrder[a.impact];
      case 'confidence':
        return b.confidence - a.confidence;
      case 'date':
      default:
        return b.createdAt.getTime() - a.createdAt.getTime();
    }
  });

  // Mark insight as read when expanded
  useEffect(() => {
    if (expandedInsight && onInsightRead) {
      const insight = insights.find(i => i.id === expandedInsight);
      if (insight && !insight.isRead) {
        onInsightRead(expandedInsight);
      }
    }
  }, [expandedInsight, insights, onInsightRead]);

  const handleInsightAction = useCallback((insightId: string, actionId: string) => {
    onInsightAction?.(insightId, actionId);
  }, [onInsightAction]);

  const handleInsightDismiss = useCallback((insightId: string) => {
    onInsightDismiss?.(insightId);
  }, [onInsightDismiss]);

  const renderPredictiveMetrics = () => {
    if (!metrics || !showPredictions) return null;

    return (
      <div className="space-y-6 mb-6">
        {/* Main Predictive Analytics Panel */}
        <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-lg p-4 border border-blue-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900 flex items-center">
              <span className="mr-2">🔮</span>
              Predictive Analytics
            </h3>
            <div className="text-sm text-gray-500">
              AI-powered insights
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Project Completion */}
            <div className="bg-white rounded-lg p-3 border border-gray-200">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-medium text-gray-900">Project Completion</h4>
                <div className="text-xs text-gray-500">
                  {Math.round(metrics.projectCompletion.confidence * 100)}% confidence
                </div>
              </div>
              <div className="text-2xl font-bold text-blue-600 mb-1">
                {metrics.projectCompletion.estimatedDate.toLocaleDateString()}
              </div>
              <div className="text-sm text-gray-600 mb-2">
                Based on {metrics.projectCompletion.factors.length} factors
              </div>
              
              {/* Milestones Preview */}
              {metrics.projectCompletion.milestones && metrics.projectCompletion.milestones.length > 0 && (
                <div className="mt-2">
                  <div className="text-xs text-gray-500 mb-1">Next milestone:</div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-gray-700">
                      {metrics.projectCompletion.milestones[0]?.name}
                    </span>
                    <span className={`text-xs px-1 py-0.5 rounded ${
                      metrics.projectCompletion.milestones[0]?.status === 'on-track' ? 'bg-green-100 text-green-700' :
                      metrics.projectCompletion.milestones[0]?.status === 'at-risk' ? 'bg-yellow-100 text-yellow-700' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {metrics.projectCompletion.milestones[0]?.status}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Resource Utilization */}
            <div className="bg-white rounded-lg p-3 border border-gray-200">
              <h4 className="font-medium text-gray-900 mb-2">Resource Utilization</h4>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">Current</span>
                <span className="font-semibold">{metrics.resourceUtilization.current}%</span>
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">Predicted</span>
                <span className={`font-semibold ${
                  metrics.resourceUtilization.predicted > metrics.resourceUtilization.current
                    ? 'text-red-600' : 'text-green-600'
                }`}>
                  {metrics.resourceUtilization.predicted}%
                </span>
              </div>
              {metrics.resourceUtilization.bottlenecks.length > 0 && (
                <div className="text-xs text-orange-600 mb-1">
                  {metrics.resourceUtilization.bottlenecks.length} bottleneck(s) detected
                </div>
              )}
              
              {/* Resource Recommendations Preview */}
              {metrics.resourceUtilization.recommendations && metrics.resourceUtilization.recommendations.length > 0 && (
                <div className="mt-2">
                  <div className="text-xs text-gray-500 mb-1">Top recommendation:</div>
                  <div className="text-xs text-blue-600 font-medium">
                    {metrics.resourceUtilization.recommendations[0]?.description}
                  </div>
                </div>
              )}
            </div>

            {/* Quality Score */}
            <div className="bg-white rounded-lg p-3 border border-gray-200">
              <h4 className="font-medium text-gray-900 mb-2">Quality Score</h4>
              <div className="flex items-center justify-between mb-2">
                <div className="text-2xl font-bold text-green-600">
                  {metrics.qualityScore.current.toFixed(1)}
                </div>
                <div className={`text-sm flex items-center ${
                  metrics.qualityScore.trend === 'improving' ? 'text-green-600' :
                  metrics.qualityScore.trend === 'declining' ? 'text-red-600' :
                  'text-gray-600'
                }`}>
                  {metrics.qualityScore.trend === 'improving' ? '↗️' :
                   metrics.qualityScore.trend === 'declining' ? '↘️' : '➡️'}
                  {metrics.qualityScore.trend}
                </div>
              </div>
              
              {/* Quality Predictions */}
              {metrics.qualityScore.predictions && metrics.qualityScore.predictions.length > 0 && (
                <div className="mt-2">
                  <div className="text-xs text-gray-500 mb-1">Next month prediction:</div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-blue-600">
                      {metrics.qualityScore.predictions[0]?.predictedScore.toFixed(1)}
                    </span>
                    <span className="text-xs text-gray-500">
                      {Math.round((metrics.qualityScore.predictions[0]?.confidence || 0) * 100)}% confidence
                    </span>
                  </div>
                </div>
              )}
              
              {metrics.qualityScore.riskFactors.length > 0 && (
                <div className="text-xs text-red-600 mt-1">
                  {metrics.qualityScore.riskFactors.length} risk factor(s)
                </div>
              )}
            </div>

            {/* Team Velocity */}
            <div className="bg-white rounded-lg p-3 border border-gray-200">
              <h4 className="font-medium text-gray-900 mb-2">Team Velocity</h4>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">Current</span>
                <span className="font-semibold">{metrics.teamVelocity.current} pts/sprint</span>
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-600">Predicted</span>
                <span className={`font-semibold ${
                  metrics.teamVelocity.trend > 0 ? 'text-green-600' : 
                  metrics.teamVelocity.trend < 0 ? 'text-red-600' : 'text-gray-600'
                }`}>
                  {metrics.teamVelocity.predicted} pts/sprint
                </span>
              </div>
              <div className={`text-xs ${
                metrics.teamVelocity.trend > 0 ? 'text-green-600' : 
                metrics.teamVelocity.trend < 0 ? 'text-red-600' : 'text-gray-600'
              }`}>
                {metrics.teamVelocity.trend > 0 ? '+' : ''}{metrics.teamVelocity.trend.toFixed(1)}% trend
              </div>
            </div>
          </div>
        </div>

        {/* Risk Assessment Dashboard */}
        {metrics.riskAssessment && (
          <div className="bg-white rounded-lg p-4 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center">
                <span className="mr-2">⚠️</span>
                Risk Assessment
              </h3>
              <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                metrics.riskAssessment.overallRisk === 'critical' ? 'bg-red-100 text-red-800' :
                metrics.riskAssessment.overallRisk === 'high' ? 'bg-orange-100 text-orange-800' :
                metrics.riskAssessment.overallRisk === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                'bg-green-100 text-green-800'
              }`}>
                {metrics.riskAssessment.overallRisk.toUpperCase()} RISK
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {metrics.riskAssessment.risks.slice(0, 6).map((risk) => (
                <div
                  key={risk.id}
                  className={`p-3 rounded-lg border ${
                    risk.impact === 'critical' ? 'bg-red-50 border-red-200' :
                    risk.impact === 'high' ? 'bg-orange-50 border-orange-200' :
                    risk.impact === 'medium' ? 'bg-yellow-50 border-yellow-200' :
                    'bg-blue-50 border-blue-200'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className={`px-2 py-1 rounded text-xs font-medium ${
                      risk.category === 'schedule' ? 'bg-purple-100 text-purple-800' :
                      risk.category === 'resource' ? 'bg-blue-100 text-blue-800' :
                      risk.category === 'quality' ? 'bg-green-100 text-green-800' :
                      risk.category === 'scope' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {risk.category}
                    </div>
                    <div className={`text-xs font-medium ${
                      risk.status === 'resolved' ? 'text-green-600' :
                      risk.status === 'mitigating' ? 'text-blue-600' :
                      risk.status === 'monitoring' ? 'text-yellow-600' :
                      'text-red-600'
                    }`}>
                      {risk.status}
                    </div>
                  </div>
                  <p className="text-sm font-medium text-gray-900 mb-1">
                    {risk.description}
                  </p>
                  <div className="flex items-center justify-between text-xs text-gray-600">
                    <span>{Math.round(risk.probability * 100)}% probability</span>
                    <span className={`font-medium ${
                      risk.impact === 'critical' ? 'text-red-600' :
                      risk.impact === 'high' ? 'text-orange-600' :
                      risk.impact === 'medium' ? 'text-yellow-600' :
                      'text-blue-600'
                    }`}>
                      {risk.impact} impact
                    </span>
                  </div>
                  {risk.mitigation.length > 0 && (
                    <div className="mt-2">
                      <div className="text-xs text-gray-500 mb-1">Mitigation:</div>
                      <div className="text-xs text-gray-700">
                        {risk.mitigation[0]}
                        {risk.mitigation.length > 1 && ` (+${risk.mitigation.length - 1} more)`}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {metrics.riskAssessment.risks.length > 6 && (
              <div className="mt-3 text-center">
                <button className="text-sm text-blue-600 hover:text-blue-800 font-medium">
                  View all {metrics.riskAssessment.risks.length} risks
                </button>
              </div>
            )}
          </div>
        )}

        {/* Resource Allocation Recommendations */}
        {metrics.resourceUtilization.allocation && metrics.resourceUtilization.allocation.length > 0 && (
          <div className="bg-white rounded-lg p-4 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center">
                <span className="mr-2">👥</span>
                Intelligent Resource Allocation
              </h3>
              <div className="text-sm text-gray-500">
                AI-optimized recommendations
              </div>
            </div>

            <div className="space-y-3">
              {metrics.resourceUtilization.allocation.map((resource, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-medium text-gray-900">{resource.resource}</h4>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-600">
                          {Math.round(resource.availability * 100)}% available
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-4 mb-2">
                      <div className="flex-1">
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-gray-600">Current Load</span>
                          <span className={`font-medium ${
                            resource.currentLoad > 90 ? 'text-red-600' :
                            resource.currentLoad > 75 ? 'text-orange-600' :
                            'text-green-600'
                          }`}>
                            {resource.currentLoad}%
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${
                              resource.currentLoad > 90 ? 'bg-red-500' :
                              resource.currentLoad > 75 ? 'bg-orange-500' :
                              'bg-green-500'
                            }`}
                            style={{ width: `${Math.min(resource.currentLoad, 100)}%` }}
                          />
                        </div>
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center justify-between text-sm mb-1">
                          <span className="text-gray-600">Optimal Load</span>
                          <span className="font-medium text-blue-600">
                            {resource.optimalLoad}%
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-blue-500 h-2 rounded-full"
                            style={{ width: `${Math.min(resource.optimalLoad, 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex flex-wrap gap-1">
                        {resource.skills.slice(0, 3).map((skill, skillIndex) => (
                          <span
                            key={skillIndex}
                            className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded"
                          >
                            {skill}
                          </span>
                        ))}
                        {resource.skills.length > 3 && (
                          <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded">
                            +{resource.skills.length - 3}
                          </span>
                        )}
                      </div>
                      
                      {Math.abs(resource.currentLoad - resource.optimalLoad) > 10 && (
                        <div className="text-xs">
                          {resource.currentLoad > resource.optimalLoad ? (
                            <span className="text-red-600 font-medium">
                              -{(resource.currentLoad - resource.optimalLoad).toFixed(0)}% overloaded
                            </span>
                          ) : (
                            <span className="text-green-600 font-medium">
                              +{(resource.optimalLoad - resource.currentLoad).toFixed(0)}% capacity
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Resource Recommendations */}
            {metrics.resourceUtilization.recommendations && metrics.resourceUtilization.recommendations.length > 0 && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <h4 className="font-medium text-gray-900 mb-3">Optimization Recommendations</h4>
                <div className="space-y-2">
                  {metrics.resourceUtilization.recommendations.map((rec, index) => (
                    <div
                      key={index}
                      className={`p-3 rounded-lg border ${
                        rec.impact === 'high' ? 'bg-green-50 border-green-200' :
                        rec.impact === 'medium' ? 'bg-blue-50 border-blue-200' :
                        'bg-gray-50 border-gray-200'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-1">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              rec.type === 'rebalance' ? 'bg-blue-100 text-blue-800' :
                              rec.type === 'hire' ? 'bg-green-100 text-green-800' :
                              rec.type === 'training' ? 'bg-purple-100 text-purple-800' :
                              'bg-orange-100 text-orange-800'
                            }`}>
                              {rec.type.replace('-', ' ')}
                            </span>
                            <span className={`text-xs font-medium ${
                              rec.impact === 'high' ? 'text-green-600' :
                              rec.impact === 'medium' ? 'text-blue-600' :
                              'text-gray-600'
                            }`}>
                              {rec.impact} impact
                            </span>
                          </div>
                          <p className="text-sm text-gray-700">{rec.description}</p>
                        </div>
                        <div className={`text-xs font-medium ${
                          rec.effort === 'low' ? 'text-green-600' :
                          rec.effort === 'medium' ? 'text-yellow-600' :
                          'text-red-600'
                        }`}>
                          {rec.effort} effort
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderInsight = (insight: AIInsight) => {
    const isExpanded = expandedInsight === insight.id;
    const isUnread = !insight.isRead;

    return (
      <div
        key={insight.id}
        className={`
          bg-white rounded-lg border-2 p-4 mb-3 transition-all duration-200 cursor-pointer
          ${isUnread ? 'border-blue-300 bg-blue-50' : 'border-gray-200'}
          ${isExpanded ? 'ring-2 ring-blue-500 ring-opacity-50' : ''}
          hover:border-gray-300 hover:shadow-sm
        `}
        onClick={() => setExpandedInsight(isExpanded ? null : insight.id)}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-start space-x-3 flex-1">
            {/* Insight Icon */}
            <div className="text-2xl">
              {insightIcons[insight.type]}
            </div>

            <div className="flex-1">
              {/* Header */}
              <div className="flex items-center space-x-2 mb-1">
                <h4 className="font-semibold text-gray-900">{insight.title}</h4>
                {isUnread && (
                  <div className="w-2 h-2 bg-blue-500 rounded-full" />
                )}
              </div>

              {/* Metadata */}
              <div className="flex items-center space-x-4 mb-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: categoryColors[insight.category] }}
                />
                <span className="text-xs text-gray-500 capitalize">
                  {insight.category}
                </span>
                <div className={`px-2 py-1 rounded-full text-xs border ${impactColors[insight.impact]}`}>
                  {insight.impact} impact
                </div>
                <div className="text-xs text-gray-500">
                  {insight.confidence}% confidence
                </div>
                <div className="text-xs text-gray-500">
                  {insight.createdAt.toLocaleDateString()}
                </div>
              </div>

              {/* Description */}
              <p className="text-gray-700 text-sm mb-2">
                {insight.description}
              </p>

              {/* Data Visualization */}
              {insight.data && (
                <div className="bg-gray-50 rounded p-3 mb-3">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    {insight.data.currentValue !== undefined && (
                      <div>
                        <span className="text-gray-600">Current:</span>
                        <div className="font-semibold">{insight.data.currentValue}</div>
                      </div>
                    )}
                    {insight.data.predictedValue !== undefined && (
                      <div>
                        <span className="text-gray-600">Predicted:</span>
                        <div className={`font-semibold ${
                          insight.data.predictedValue > (insight.data.currentValue || 0)
                            ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {insight.data.predictedValue}
                        </div>
                      </div>
                    )}
                    {insight.data.trend && (
                      <div>
                        <span className="text-gray-600">Trend:</span>
                        <div className={`font-semibold flex items-center ${
                          insight.data.trend === 'up' ? 'text-green-600' :
                          insight.data.trend === 'down' ? 'text-red-600' :
                          'text-gray-600'
                        }`}>
                          {insight.data.trend === 'up' ? '↗️' :
                           insight.data.trend === 'down' ? '↘️' : '➡️'}
                          {insight.data.trend}
                        </div>
                      </div>
                    )}
                    {insight.data.timeframe && (
                      <div>
                        <span className="text-gray-600">Timeframe:</span>
                        <div className="font-semibold">{insight.data.timeframe}</div>
                      </div>
                    )}
                  </div>

                  {insight.data.affectedItems && insight.data.affectedItems.length > 0 && (
                    <div className="mt-3">
                      <span className="text-gray-600 text-sm">Affected items:</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {insight.data.affectedItems.slice(0, 3).map((item, index) => (
                          <span
                            key={index}
                            className="px-2 py-1 bg-white rounded text-xs border border-gray-200"
                          >
                            {item}
                          </span>
                        ))}
                        {insight.data.affectedItems.length > 3 && (
                          <span className="px-2 py-1 bg-white rounded text-xs border border-gray-200">
                            +{insight.data.affectedItems.length - 3} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              {isExpanded && insight.actions && insight.actions.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {insight.actions.map(action => (
                    <button
                      key={action.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleInsightAction(insight.id, action.id);
                      }}
                      className={`
                        px-3 py-1 rounded text-sm font-medium transition-colors
                        ${action.type === 'primary' ? 'bg-blue-600 text-white hover:bg-blue-700' :
                          action.type === 'danger' ? 'bg-red-600 text-white hover:bg-red-700' :
                          'bg-gray-200 text-gray-700 hover:bg-gray-300'}
                      `}
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center space-x-2 ml-4">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setExpandedInsight(isExpanded ? null : insight.id);
              }}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg
                className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd"/>
              </svg>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleInsightDismiss(insight.id);
              }}
              className="text-gray-400 hover:text-red-600"
              title="Dismiss"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const unreadCount = insights.filter(i => !i.isRead && !i.isDismissed).length;

  return (
    <div className={`h-full flex flex-col bg-gray-50 ${className}`}>
      {/* Header */}
      <div className="p-6 bg-white border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="ai-element w-8 h-8 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold">AI</span>
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">AI Insights</h2>
              <p className="text-sm text-gray-600">
                Smart suggestions and predictive analytics
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {unreadCount > 0 && (
              <div className="px-2 py-1 bg-blue-500 text-white rounded-full text-xs font-medium">
                {unreadCount} new
              </div>
            )}
            <button
              onClick={onRefreshInsights}
              disabled={isLoading}
              className="btn-secondary text-sm"
            >
              {isLoading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-600">Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="text-sm border border-gray-300 rounded px-2 py-1"
            >
              <option value="all">All</option>
              <option value="productivity">Productivity</option>
              <option value="quality">Quality</option>
              <option value="timeline">Timeline</option>
              <option value="resources">Resources</option>
              <option value="risk">Risk</option>
            </select>
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-600">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'date' | 'impact' | 'confidence')}
              className="text-sm border border-gray-300 rounded px-2 py-1"
            >
              <option value="date">Date</option>
              <option value="impact">Impact</option>
              <option value="confidence">Confidence</option>
            </select>
          </div>

          <div className="flex items-center space-x-4">
            <label className="flex items-center space-x-1">
              <input
                type="checkbox"
                checked={showSuggestions}
                onChange={() => {/* Handle toggle */}}
                className="rounded"
              />
              <span className="text-sm text-gray-600">Suggestions</span>
            </label>
            <label className="flex items-center space-x-1">
              <input
                type="checkbox"
                checked={showPredictions}
                onChange={() => {/* Handle toggle */}}
                className="rounded"
              />
              <span className="text-sm text-gray-600">Predictions</span>
            </label>
            <label className="flex items-center space-x-1">
              <input
                type="checkbox"
                checked={showTrends}
                onChange={() => {/* Handle toggle */}}
                className="rounded"
              />
              <span className="text-sm text-gray-600">Trends</span>
            </label>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {renderPredictiveMetrics()}

        {/* Insights List */}
        <div>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
              <span className="ml-3 text-gray-600">Loading insights...</span>
            </div>
          ) : sortedInsights.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <div className="text-4xl mb-4">🤖</div>
              <p className="text-lg font-medium mb-2">No insights available</p>
              <p className="text-sm">
                {filteredInsights.length === 0 
                  ? "AI is analyzing your project data. Check back soon for personalized insights."
                  : "Try adjusting your filters to see more insights."
                }
              </p>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  Insights ({sortedInsights.length})
                </h3>
                <div className="text-sm text-gray-500">
                  {sortedInsights.filter(i => !i.isRead).length} unread
                </div>
              </div>
              
              {sortedInsights.map(renderInsight)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AIInsightPanel;