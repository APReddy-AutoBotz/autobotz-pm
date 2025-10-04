// AI insights and recommendations service
import type { 
  AIProvider,
  ProjectAnalysisData,
  ProcessAnalysisData,
  TimelinePrediction,
  BottleneckAnalysis,
  RiskAssessment,
  TaskPrioritization,
  PrioritizationContext
} from './types';
import { AIProviderFactory } from './factory';
import type { Task, Project, Board, AuditLog } from '@autobotz-pm/db/src/generated/index.js';
import { PrismaClient } from '@prisma/client';

/**
 * AI Insights and Recommendations Service
 * Provides advanced analytics and predictive insights for project management
 */
export class AIInsightsService {
  private provider: AIProvider;
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
    const config = AIProviderFactory.createConfigFromEnv();
    this.provider = AIProviderFactory.createProvider(config);
  }

  /**
   * Check if AI insights are enabled
   */
  isEnabled(): boolean {
    return AIProviderFactory.isAIEnabled();
  }

  /**
   * Generate comprehensive project insights dashboard
   * @param projectId - Project ID to analyze
   * @param orgId - Organization ID for data scoping
   * @returns Complete project insights with predictions and recommendations
   */
  async generateProjectInsights(projectId: string, orgId: string): Promise<ProjectInsights> {
    if (!this.isEnabled()) {
      throw new Error('AI insights are not enabled');
    }

    // Fetch project data
    const projectData = await this.fetchProjectAnalysisData(projectId, orgId);
    
    // Generate all insights in parallel
    const [
      timelinePrediction,
      riskAssessment,
      taskPrioritization,
      performanceMetrics,
      recommendations
    ] = await Promise.all([
      this.provider.predictProjectTimeline(projectData),
      this.provider.assessProjectRisks(projectData),
      this.generateTaskPrioritization(projectData),
      this.calculatePerformanceMetrics(projectData),
      this.generateActionableRecommendations(projectData)
    ]);

    return {
      projectId,
      orgId,
      generatedAt: new Date(),
      timeline: timelinePrediction,
      risks: riskAssessment,
      taskPrioritization,
      performance: performanceMetrics,
      recommendations,
      confidence: this.calculateOverallConfidence([
        timelinePrediction.confidence,
        0.75, // Risk assessment confidence
        0.8,  // Task prioritization confidence
        0.9,  // Performance metrics confidence
        0.85  // Recommendations confidence
      ])
    };
  }

  /**
   * Generate process optimization insights for boards
   * @param boardId - Board ID to analyze
   * @param orgId - Organization ID for data scoping
   * @returns Process optimization insights and recommendations
   */
  async generateProcessInsights(boardId: string, orgId: string): Promise<ProcessInsights> {
    if (!this.isEnabled()) {
      throw new Error('AI insights are not enabled');
    }

    // Fetch process data
    const processData = await this.fetchProcessAnalysisData(boardId, orgId);
    
    // Generate process insights
    const [
      bottleneckAnalysis,
      flowMetrics,
      teamEfficiency,
      optimizationSuggestions
    ] = await Promise.all([
      this.provider.analyzeProcessBottlenecks(processData),
      this.calculateFlowMetrics(processData),
      this.analyzeTeamEfficiency(processData),
      this.generateProcessOptimizations(processData)
    ]);

    return {
      boardId,
      orgId,
      generatedAt: new Date(),
      bottlenecks: bottleneckAnalysis,
      flowMetrics,
      teamEfficiency,
      optimizations: optimizationSuggestions,
      confidence: this.calculateOverallConfidence([
        bottleneckAnalysis.processEfficiency,
        0.85, // Flow metrics confidence
        0.8,  // Team efficiency confidence
        0.9   // Optimization suggestions confidence
      ])
    };
  }

  /**
   * Generate predictive delivery timeline analysis
   * @param projectData - Project data for analysis
   * @returns Detailed timeline prediction with milestones and risks
   */
  private async generateTaskPrioritization(projectData: ProjectAnalysisData): Promise<TaskPrioritization> {
    const context: PrioritizationContext = {
      projectGoals: this.extractProjectGoals(projectData),
      deadlines: this.extractDeadlines(projectData),
      resourceConstraints: this.analyzeResourceConstraints(projectData),
      stakeholderPriorities: this.identifyStakeholderPriorities(projectData),
      businessValue: this.calculateBusinessValue(projectData)
    };

    return await this.provider.prioritizeTasks(projectData.tasks, context);
  }

  /**
   * Calculate performance metrics for project
   * @private
   */
  private async calculatePerformanceMetrics(projectData: ProjectAnalysisData): Promise<PerformanceMetrics> {
    const tasks = projectData.tasks;
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'DONE').length;
    const inProgressTasks = tasks.filter(t => t.status === 'IN_PROGRESS').length;
    const blockedTasks = tasks.filter(t => t.status === 'BLOCKED').length;
    const overdueTasks = tasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date()).length;

    // Calculate velocity (tasks completed per week)
    const velocity = projectData.historicalData?.velocityTrend?.slice(-4).reduce((a, b) => a + b, 0) / 4 || 0;
    
    // Calculate cycle time (average time from start to completion)
    const cycleTime = projectData.historicalData?.averageCycleTime || 0;
    
    // Calculate throughput (tasks completed per time period)
    const throughput = completedTasks / Math.max(1, this.getProjectDurationInWeeks(projectData));

    return {
      completionRate: totalTasks > 0 ? completedTasks / totalTasks : 0,
      velocity,
      cycleTime,
      throughput,
      blockedTasksRatio: totalTasks > 0 ? blockedTasks / totalTasks : 0,
      overdueTasksRatio: totalTasks > 0 ? overdueTasks / totalTasks : 0,
      workInProgressRatio: totalTasks > 0 ? inProgressTasks / totalTasks : 0,
      qualityScore: projectData.historicalData?.qualityMetrics?.customerSatisfaction || 0,
      teamUtilization: this.calculateTeamUtilization(projectData),
      trendAnalysis: {
        velocityTrend: projectData.historicalData?.velocityTrend || [],
        qualityTrend: this.extractQualityTrend(projectData),
        satisfactionTrend: this.extractSatisfactionTrend(projectData)
      }
    };
  }

  /**
   * Generate actionable recommendations based on project analysis
   * @private
   */
  private async generateActionableRecommendations(projectData: ProjectAnalysisData): Promise<ActionableRecommendation[]> {
    const recommendations: ActionableRecommendation[] = [];
    const tasks = projectData.tasks;
    
    // Analyze task distribution and suggest improvements
    const blockedTasks = tasks.filter(t => t.status === 'BLOCKED');
    if (blockedTasks.length > 0) {
      recommendations.push({
        id: 'resolve-blockers',
        title: 'Resolve Blocked Tasks',
        description: `${blockedTasks.length} tasks are currently blocked. Focus on removing blockers to improve flow.`,
        priority: 'HIGH',
        category: 'process-improvement',
        impact: 'Reduce cycle time by 20-30%',
        effort: 'MEDIUM',
        actions: [
          'Identify root causes of blocked tasks',
          'Assign dedicated resources to resolve blockers',
          'Implement daily blocker review process',
          'Create escalation procedures for persistent blockers'
        ],
        timeline: '1-2 weeks',
        successMetrics: ['Blocked tasks reduced by 50%', 'Average blocker resolution time < 2 days']
      });
    }

    // Analyze overdue tasks
    const overdueTasks = tasks.filter(t => t.dueDate && new Date(t.dueDate) < new Date());
    if (overdueTasks.length > 0) {
      recommendations.push({
        id: 'address-overdue',
        title: 'Address Overdue Tasks',
        description: `${overdueTasks.length} tasks are overdue. Prioritize completion or reschedule with stakeholder approval.`,
        priority: 'URGENT',
        category: 'schedule-management',
        impact: 'Improve project timeline adherence',
        effort: 'HIGH',
        actions: [
          'Review overdue tasks with stakeholders',
          'Reprioritize based on business impact',
          'Allocate additional resources if needed',
          'Update project timeline and communicate changes'
        ],
        timeline: 'Immediate',
        successMetrics: ['All overdue tasks addressed', 'Updated timeline approved by stakeholders']
      });
    }

    // Analyze team capacity
    const teamUtilization = this.calculateTeamUtilization(projectData);
    if (teamUtilization > 0.9) {
      recommendations.push({
        id: 'optimize-capacity',
        title: 'Optimize Team Capacity',
        description: 'Team utilization is very high. Consider load balancing or additional resources.',
        priority: 'MEDIUM',
        category: 'resource-management',
        impact: 'Prevent team burnout and maintain quality',
        effort: 'MEDIUM',
        actions: [
          'Review individual workloads',
          'Redistribute tasks based on skills and availability',
          'Consider hiring additional team members',
          'Implement work-life balance measures'
        ],
        timeline: '2-4 weeks',
        successMetrics: ['Team utilization < 85%', 'Improved team satisfaction scores']
      });
    }

    // Analyze high-priority tasks
    const highPriorityTasks = tasks.filter(t => t.priority === 'HIGH' || t.priority === 'URGENT');
    const highPriorityRatio = tasks.length > 0 ? highPriorityTasks.length / tasks.length : 0;
    if (highPriorityRatio > 0.4) {
      recommendations.push({
        id: 'review-priorities',
        title: 'Review Task Priorities',
        description: 'High percentage of tasks marked as high/urgent priority. Consider priority refinement.',
        priority: 'MEDIUM',
        category: 'priority-management',
        impact: 'Improve focus and resource allocation',
        effort: 'LOW',
        actions: [
          'Conduct priority review session with stakeholders',
          'Apply MoSCoW or similar prioritization framework',
          'Limit high-priority tasks to top 20%',
          'Regular priority review meetings'
        ],
        timeline: '1 week',
        successMetrics: ['High-priority tasks < 30% of total', 'Clear priority criteria established']
      });
    }

    // Quality-based recommendations
    const qualityScore = projectData.historicalData?.qualityMetrics?.customerSatisfaction || 0;
    if (qualityScore < 4.0) {
      recommendations.push({
        id: 'improve-quality',
        title: 'Improve Quality Processes',
        description: 'Customer satisfaction scores indicate quality improvement opportunities.',
        priority: 'HIGH',
        category: 'quality-improvement',
        impact: 'Increase customer satisfaction and reduce rework',
        effort: 'HIGH',
        actions: [
          'Implement code review processes',
          'Increase testing coverage',
          'Gather more frequent customer feedback',
          'Establish quality gates and criteria'
        ],
        timeline: '4-6 weeks',
        successMetrics: ['Customer satisfaction > 4.0', 'Defect rate reduced by 50%']
      });
    }

    return recommendations;
  }

  /**
   * Calculate flow metrics for process analysis
   * @private
   */
  private async calculateFlowMetrics(processData: ProcessAnalysisData): Promise<FlowMetrics> {
    const tasks = processData.tasks;
    
    return {
      cycleTime: this.calculateAverageCycleTime(tasks),
      leadTime: this.calculateAverageLeadTime(tasks),
      throughput: this.calculateThroughput(tasks),
      workInProgress: tasks.filter(t => t.status === 'IN_PROGRESS').length,
      blockedTime: this.calculateAverageBlockedTime(tasks),
      flowEfficiency: this.calculateFlowEfficiency(tasks)
    };
  }

  /**
   * Analyze team efficiency
   * @private
   */
  private async analyzeTeamEfficiency(processData: ProcessAnalysisData): Promise<TeamEfficiency> {
    return {
      utilizationRate: 0.8, // Mock calculation
      skillBalance: this.analyzeSkillBalance(processData),
      collaborationScore: this.calculateCollaborationScore(processData),
      knowledgeSharing: this.assessKnowledgeSharing(processData),
      improvementAreas: this.identifyImprovementAreas(processData)
    };
  }

  /**
   * Generate process optimization suggestions
   * @private
   */
  private async generateProcessOptimizations(processData: ProcessAnalysisData): Promise<ProcessOptimization[]> {
    const optimizations: ProcessOptimization[] = [];
    
    // WIP limit optimization
    const wipTasks = processData.tasks.filter(t => t.status === 'IN_PROGRESS');
    if (wipTasks.length > 5) {
      optimizations.push({
        id: 'implement-wip-limits',
        title: 'Implement WIP Limits',
        description: 'Too many tasks in progress. Implement work-in-progress limits to improve flow.',
        expectedImpact: 'Reduce cycle time by 25%',
        effort: 'LOW',
        priority: 1,
        implementation: [
          'Set WIP limit of 3-4 tasks per team member',
          'Visualize WIP limits on Kanban board',
          'Train team on pull-based workflow',
          'Monitor and adjust limits based on performance'
        ],
        successMetrics: ['Cycle time reduction', 'Improved task completion rate']
      });
    }

    // Bottleneck optimization
    const blockedTasks = processData.tasks.filter(t => t.status === 'BLOCKED');
    if (blockedTasks.length > 0) {
      optimizations.push({
        id: 'eliminate-bottlenecks',
        title: 'Eliminate Process Bottlenecks',
        description: 'Identify and remove bottlenecks causing task delays.',
        expectedImpact: 'Improve throughput by 30%',
        effort: 'MEDIUM',
        priority: 2,
        implementation: [
          'Map current process flow',
          'Identify bottleneck locations',
          'Allocate additional resources to bottlenecks',
          'Implement parallel processing where possible'
        ],
        successMetrics: ['Reduced blocked tasks', 'Improved flow efficiency']
      });
    }

    return optimizations;
  }

  /**
   * Fetch comprehensive project analysis data
   * @private
   */
  private async fetchProjectAnalysisData(projectId: string, orgId: string): Promise<ProjectAnalysisData> {
    const [project, tasks, boards] = await Promise.all([
      this.prisma.project.findUnique({
        where: { id: projectId, orgId }
      }),
      this.prisma.task.findMany({
        where: {
          list: {
            board: {
              projectId,
              project: { orgId }
            }
          }
        },
        include: {
          assignee: true,
          list: {
            include: {
              board: true
            }
          }
        }
      }),
      this.prisma.board.findMany({
        where: { projectId, project: { orgId } }
      })
    ]);

    if (!project) {
      throw new Error('Project not found');
    }

    // Mock team members and historical data for now
    const teamMembers = await this.fetchTeamMembers(orgId);
    const historicalData = await this.fetchHistoricalData(projectId, orgId);
    const dependencies = await this.analyzeDependencies(tasks);

    return {
      project,
      tasks,
      boards,
      teamMembers,
      historicalData,
      dependencies
    };
  }

  /**
   * Fetch process analysis data for board
   * @private
   */
  private async fetchProcessAnalysisData(boardId: string, orgId: string): Promise<ProcessAnalysisData> {
    const tasks = await this.prisma.task.findMany({
      where: {
        list: {
          boardId,
          board: {
            project: { orgId }
          }
        }
      },
      include: {
        assignee: true,
        list: true
      }
    });

    return {
      boardId,
      tasks,
      flowMetrics: await this.calculateHistoricalFlowMetrics(boardId),
      teamCapacity: await this.calculateTeamCapacity(orgId),
      historicalTrends: await this.fetchHistoricalTrends(boardId)
    };
  }

  // Helper methods for calculations and analysis
  private calculateOverallConfidence(confidenceScores: number[]): number {
    return confidenceScores.reduce((sum, score) => sum + score, 0) / confidenceScores.length;
  }

  private extractProjectGoals(projectData: ProjectAnalysisData): string[] {
    return ['Deliver on time', 'Maintain quality', 'Stay within budget'];
  }

  private extractDeadlines(projectData: ProjectAnalysisData): Record<string, Date> {
    const deadlines: Record<string, Date> = {};
    projectData.tasks.forEach(task => {
      if (task.dueDate) {
        deadlines[task.id] = new Date(task.dueDate);
      }
    });
    return deadlines;
  }

  private analyzeResourceConstraints(projectData: ProjectAnalysisData): any[] {
    return projectData.teamMembers.map(member => ({
      resource: member.name,
      availability: member.capacity / 40, // Assuming 40 hours per week
      skills: member.skills,
      timeframe: 'ongoing'
    }));
  }

  private identifyStakeholderPriorities(projectData: ProjectAnalysisData): any[] {
    return [
      { stakeholder: 'Product Manager', priorities: ['Features', 'Timeline'], weight: 0.8 },
      { stakeholder: 'Engineering Manager', priorities: ['Quality', 'Technical Debt'], weight: 0.7 }
    ];
  }

  private calculateBusinessValue(projectData: ProjectAnalysisData): Record<string, number> {
    const businessValue: Record<string, number> = {};
    projectData.tasks.forEach(task => {
      // Simple business value calculation based on priority
      const priorityValues = { 'URGENT': 10, 'HIGH': 8, 'MEDIUM': 5, 'LOW': 2 };
      businessValue[task.id] = priorityValues[task.priority as keyof typeof priorityValues] || 5;
    });
    return businessValue;
  }

  private getProjectDurationInWeeks(projectData: ProjectAnalysisData): number {
    // Mock calculation - in real implementation, calculate from project start date
    return 12; // 12 weeks
  }

  private calculateTeamUtilization(projectData: ProjectAnalysisData): number {
    if (projectData.teamMembers.length === 0) return 0;
    
    const totalCapacity = projectData.teamMembers.reduce((sum, member) => sum + member.capacity, 0);
    const totalWorkload = projectData.teamMembers.reduce((sum, member) => sum + member.currentWorkload, 0);
    
    return totalCapacity > 0 ? totalWorkload / totalCapacity : 0;
  }

  private extractQualityTrend(projectData: ProjectAnalysisData): number[] {
    return projectData.historicalData?.qualityMetrics ? [4.0, 4.1, 4.2, 4.0, 4.1] : [];
  }

  private extractSatisfactionTrend(projectData: ProjectAnalysisData): number[] {
    return [4.0, 4.2, 4.1, 4.3, 4.2];
  }

  // Mock implementations for helper methods
  private async fetchTeamMembers(orgId: string): Promise<any[]> {
    return [
      { id: 'member-1', name: 'Alice Developer', role: 'Developer', capacity: 40, skills: ['React', 'Node.js'], currentWorkload: 35 },
      { id: 'member-2', name: 'Bob Designer', role: 'Designer', capacity: 40, skills: ['UI/UX', 'Figma'], currentWorkload: 30 }
    ];
  }

  private async fetchHistoricalData(projectId: string, orgId: string): Promise<any> {
    return {
      averageCycleTime: 5,
      averageLeadTime: 8,
      completionRate: 0.85,
      velocityTrend: [8, 10, 12, 9, 11],
      qualityMetrics: { defectRate: 0.05, reworkRate: 0.1, customerSatisfaction: 4.2 }
    };
  }

  private async analyzeDependencies(tasks: any[]): Promise<any[]> {
    return tasks.map(task => ({
      taskId: task.id,
      dependsOn: [],
      blockedBy: [],
      criticalPath: task.priority === 'HIGH' || task.priority === 'URGENT'
    }));
  }

  private calculateAverageCycleTime(tasks: any[]): number {
    return 5; // Mock value
  }

  private calculateAverageLeadTime(tasks: any[]): number {
    return 8; // Mock value
  }

  private calculateThroughput(tasks: any[]): number {
    const completedTasks = tasks.filter(t => t.status === 'DONE').length;
    return completedTasks / 4; // Tasks per week
  }

  private calculateAverageBlockedTime(tasks: any[]): number {
    return 1; // Mock value
  }

  private calculateFlowEfficiency(tasks: any[]): number {
    return 0.7; // Mock value
  }

  private analyzeSkillBalance(processData: ProcessAnalysisData): any {
    return { balanced: true, gaps: [], overlaps: [] };
  }

  private calculateCollaborationScore(processData: ProcessAnalysisData): number {
    return 0.8; // Mock value
  }

  private assessKnowledgeSharing(processData: ProcessAnalysisData): any {
    return { score: 0.7, areas: ['Documentation', 'Code Reviews'] };
  }

  private identifyImprovementAreas(processData: ProcessAnalysisData): string[] {
    return ['Communication', 'Process Documentation', 'Tool Usage'];
  }

  private async calculateHistoricalFlowMetrics(boardId: string): Promise<any> {
    return {
      cycleTime: [3, 5, 7, 4, 6],
      leadTime: [5, 8, 10, 6, 9],
      throughput: [2, 3, 2, 4, 3],
      workInProgress: [3, 4, 5, 3, 4],
      blockedTime: [0, 1, 0, 2, 1]
    };
  }

  private async calculateTeamCapacity(orgId: string): Promise<any> {
    return {
      totalCapacity: 80,
      utilization: 0.8,
      skillDistribution: { 'React': 1, 'Node.js': 2, 'Database': 1 },
      availabilityTrend: [0.9, 0.8, 0.85, 0.9, 0.8]
    };
  }

  private async fetchHistoricalTrends(boardId: string): Promise<any> {
    return {
      performanceTrend: [0.8, 0.85, 0.9, 0.85, 0.88],
      qualityTrend: [0.9, 0.92, 0.88, 0.91, 0.9],
      velocityTrend: [8, 10, 12, 9, 11],
      satisfactionTrend: [4.0, 4.1, 4.3, 4.2, 4.2]
    };
  }
}

// Type definitions for insights service
export interface ProjectInsights {
  projectId: string;
  orgId: string;
  generatedAt: Date;
  timeline: TimelinePrediction;
  risks: RiskAssessment;
  taskPrioritization: TaskPrioritization;
  performance: PerformanceMetrics;
  recommendations: ActionableRecommendation[];
  confidence: number;
}

export interface ProcessInsights {
  boardId: string;
  orgId: string;
  generatedAt: Date;
  bottlenecks: BottleneckAnalysis;
  flowMetrics: FlowMetrics;
  teamEfficiency: TeamEfficiency;
  optimizations: ProcessOptimization[];
  confidence: number;
}

export interface PerformanceMetrics {
  completionRate: number;
  velocity: number;
  cycleTime: number;
  throughput: number;
  blockedTasksRatio: number;
  overdueTasksRatio: number;
  workInProgressRatio: number;
  qualityScore: number;
  teamUtilization: number;
  trendAnalysis: {
    velocityTrend: number[];
    qualityTrend: number[];
    satisfactionTrend: number[];
  };
}

export interface ActionableRecommendation {
  id: string;
  title: string;
  description: string;
  priority: 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW';
  category: 'process-improvement' | 'schedule-management' | 'resource-management' | 'priority-management' | 'quality-improvement';
  impact: string;
  effort: 'HIGH' | 'MEDIUM' | 'LOW';
  actions: string[];
  timeline: string;
  successMetrics: string[];
}

export interface FlowMetrics {
  cycleTime: number;
  leadTime: number;
  throughput: number;
  workInProgress: number;
  blockedTime: number;
  flowEfficiency: number;
}

export interface TeamEfficiency {
  utilizationRate: number;
  skillBalance: any;
  collaborationScore: number;
  knowledgeSharing: any;
  improvementAreas: string[];
}

export interface ProcessOptimization {
  id: string;
  title: string;
  description: string;
  expectedImpact: string;
  effort: 'HIGH' | 'MEDIUM' | 'LOW';
  priority: number;
  implementation: string[];
  successMetrics: string[];
}
