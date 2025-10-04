import { PrismaClient } from '@prisma/client';
import { DocumentService } from '../documents/service';

const prisma = new PrismaClient();

export interface ArchitectureMetric {
  id: string;
  name: string;
  value: number | string;
  change: number;
  trend: 'up' | 'down' | 'stable';
  status: 'healthy' | 'warning' | 'critical';
}

export interface SystemHealth {
  id: string;
  system: string;
  status: 'healthy' | 'degraded' | 'down';
  uptime: number;
  responseTime: number;
  errorRate: number;
  lastCheck: string;
  dependencies: string[];
}

export interface TechnicalDebt {
  id: string;
  component: string;
  type: 'code-quality' | 'security' | 'performance' | 'maintainability';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  estimatedEffort: number;
  impact: string;
  recommendations: string[];
  createdBy: string;
  createdAt: string;
}

export interface TechnicalRisk {
  id: string;
  risk: string;
  category: 'security' | 'performance' | 'scalability' | 'reliability';
  probability: 'low' | 'medium' | 'high';
  impact: 'low' | 'medium' | 'high';
  mitigation: string[];
  owner: string;
  dueDate: string;
  createdBy: string;
  createdAt: string;
}

export interface SystemIntegration {
  id: string;
  fromSystem: string;
  toSystem: string;
  type: 'api' | 'database' | 'message-queue' | 'file-transfer';
  status: 'active' | 'deprecated' | 'planned';
  dataFlow: 'bidirectional' | 'unidirectional';
  dependencies: string[];
  description?: string;
}

export class SolutionArchitectService {
  private documentService = new DocumentService();

  async getArchitectureMetrics(orgId: string): Promise<ArchitectureMetric[]> {
    const [
      totalSystems,
      healthySystems,
      avgResponseTime,
      totalTechnicalDebt,
      criticalRisks,
      systemUptime
    ] = await Promise.all([
      // Using projects as systems
      prisma.project.count({
        where: { orgId }
      }),
      prisma.project.count({
        where: { 
          orgId,
          // Assume projects with recent activity are healthy
          updatedAt: {
            gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Last 7 days
          }
        }
      }),
      this.calculateAverageResponseTime(orgId),
      this.getTechnicalDebtCount(orgId),
      this.getCriticalRisksCount(orgId),
      this.calculateSystemUptime(orgId)
    ]);

    const systemHealthPercentage = totalSystems > 0 ? 
      Math.round((healthySystems / totalSystems) * 100) : 100;

    return [
      {
        id: 'system-health',
        name: 'System Health',
        value: `${systemHealthPercentage}%`,
        change: 0, // Would need historical data
        trend: systemHealthPercentage >= 95 ? 'stable' : 
               systemHealthPercentage >= 80 ? 'down' : 'down',
        status: systemHealthPercentage >= 95 ? 'healthy' :
                systemHealthPercentage >= 80 ? 'warning' : 'critical'
      },
      {
        id: 'avg-response-time',
        name: 'Avg Response Time',
        value: `${Math.round(avgResponseTime)}ms`,
        change: 0, // Would need historical data
        trend: avgResponseTime <= 200 ? 'stable' : 'down',
        status: avgResponseTime <= 200 ? 'healthy' :
                avgResponseTime <= 500 ? 'warning' : 'critical'
      },
      {
        id: 'technical-debt',
        name: 'Technical Debt Items',
        value: totalTechnicalDebt,
        change: 0, // Would need historical data
        trend: 'stable',
        status: totalTechnicalDebt <= 5 ? 'healthy' :
                totalTechnicalDebt <= 15 ? 'warning' : 'critical'
      },
      {
        id: 'critical-risks',
        name: 'Critical Risks',
        value: criticalRisks,
        change: 0, // Would need historical data
        trend: criticalRisks === 0 ? 'stable' : 'down',
        status: criticalRisks === 0 ? 'healthy' :
                criticalRisks <= 2 ? 'warning' : 'critical'
      }
    ];
  }

  private async calculateAverageResponseTime(orgId: string): Promise<number> {
    // Mock calculation - in real implementation, this would come from monitoring data
    const projects = await prisma.project.count({ where: { orgId } });
    // Simulate response times based on project complexity
    return Math.random() * 300 + 100; // 100-400ms range
  }

  private async getTechnicalDebtCount(orgId: string): Promise<number> {
    // Mock count - in real implementation, this would come from a technical debt tracking system
    return Math.floor(Math.random() * 20) + 5; // 5-25 items
  }

  private async getCriticalRisksCount(orgId: string): Promise<number> {
    // Mock count - in real implementation, this would come from risk management system
    return Math.floor(Math.random() * 5); // 0-5 critical risks
  }

  private async calculateSystemUptime(orgId: string): Promise<number> {
    // Mock calculation - in real implementation, this would come from monitoring
    return 99.5 + Math.random() * 0.5; // 99.5-100% uptime
  }

  async getSystemHealth(orgId: string): Promise<SystemHealth[]> {
    const projects = await prisma.project.findMany({
      where: { orgId },
      include: {
        boards: {
          include: {
            lists: {
              include: {
                tasks: {
                  where: {
                    status: { in: ['BLOCKED', 'TODO'] }
                  }
                }
              }
            }
          }
        }
      }
    });

    return projects.map(project => {
      const blockedTasks = project.boards.flatMap(board =>
        board.lists.flatMap(list =>
          list.tasks.filter(task => task.status === 'BLOCKED')
        )
      );
      
      const totalTasks = project.boards.flatMap(board =>
        board.lists.flatMap(list => list.tasks)
      );

      // Calculate health metrics based on project activity
      const errorRate = totalTasks.length > 0 ? 
        Math.round((blockedTasks.length / totalTasks.length) * 100) : 0;
      
      const uptime = Math.max(95, 100 - errorRate);
      const responseTime = Math.random() * 400 + 100; // 100-500ms
      
      let status: 'healthy' | 'degraded' | 'down' = 'healthy';
      if (errorRate > 10 || uptime < 98) status = 'down';
      else if (errorRate > 5 || uptime < 99.5) status = 'degraded';

      return {
        id: project.id,
        system: project.name,
        status,
        uptime: Math.round(uptime * 100) / 100,
        responseTime: Math.round(responseTime),
        errorRate,
        lastCheck: new Date().toISOString(),
        dependencies: project.boards.map(board => board.name)
      };
    });
  }

  async getTechnicalDebt(orgId: string): Promise<TechnicalDebt[]> {
    // Mock technical debt data - in real implementation, this would come from code analysis tools
    return [
      {
        id: 'debt1',
        component: 'Authentication Service',
        type: 'security',
        severity: 'high',
        description: 'Legacy authentication method without MFA support',
        estimatedEffort: 40,
        impact: 'Security vulnerability and compliance risk',
        recommendations: [
          'Implement OAuth 2.0 with PKCE',
          'Add multi-factor authentication',
          'Update session management'
        ],
        createdBy: 'Security Team',
        createdAt: new Date().toISOString()
      },
      {
        id: 'debt2',
        component: 'Database Layer',
        type: 'performance',
        severity: 'medium',
        description: 'N+1 query problems in user data fetching',
        estimatedEffort: 16,
        impact: 'Slow response times and increased database load',
        recommendations: [
          'Implement query optimization',
          'Add database indexing',
          'Use eager loading for related data'
        ],
        createdBy: 'Backend Team',
        createdAt: new Date().toISOString()
      },
      {
        id: 'debt3',
        component: 'Frontend Bundle',
        type: 'performance',
        severity: 'medium',
        description: 'Large JavaScript bundle size affecting load times',
        estimatedEffort: 24,
        impact: 'Poor user experience on slower connections',
        recommendations: [
          'Implement code splitting',
          'Remove unused dependencies',
          'Optimize asset loading'
        ],
        createdBy: 'Frontend Team',
        createdAt: new Date().toISOString()
      },
      {
        id: 'debt4',
        component: 'API Documentation',
        type: 'maintainability',
        severity: 'low',
        description: 'Outdated API documentation and missing examples',
        estimatedEffort: 8,
        impact: 'Developer productivity and integration difficulties',
        recommendations: [
          'Update OpenAPI specifications',
          'Add interactive examples',
          'Implement automated doc generation'
        ],
        createdBy: 'DevOps Team',
        createdAt: new Date().toISOString()
      },
      {
        id: 'debt5',
        component: 'Error Handling',
        type: 'code-quality',
        severity: 'critical',
        description: 'Inconsistent error handling across microservices',
        estimatedEffort: 32,
        impact: 'Difficult debugging and poor user experience',
        recommendations: [
          'Standardize error response format',
          'Implement centralized error logging',
          'Add proper error boundaries'
        ],
        createdBy: 'Architecture Team',
        createdAt: new Date().toISOString()
      }
    ];
  }

  async addressTechnicalDebt(orgId: string, debtId: string, userId: string): Promise<{ success: boolean }> {
    // Log the technical debt addressing action
    await prisma.auditLog.create({
      data: {
        action: 'TECHNICAL_DEBT_ADDRESSED',
        entityType: 'TechnicalDebt',
        entityId: debtId,
        userId,
        orgId,
        changes: {
          status: 'addressed',
          addressedBy: userId,
          timestamp: new Date().toISOString()
        }
      }
    });

    return { success: true };
  }

  async getTechnicalRisks(orgId: string): Promise<TechnicalRisk[]> {
    // Mock technical risk data - in real implementation, this would come from risk management system
    return [
      {
        id: 'risk1',
        risk: 'Single Point of Failure in Database',
        category: 'reliability',
        probability: 'medium',
        impact: 'high',
        mitigation: [
          'Implement database clustering',
          'Set up automated backups',
          'Create disaster recovery plan'
        ],
        owner: 'DevOps Team',
        dueDate: '2024-03-15',
        createdBy: 'Architecture Team',
        createdAt: new Date().toISOString()
      },
      {
        id: 'risk2',
        risk: 'Outdated Dependencies with Security Vulnerabilities',
        category: 'security',
        probability: 'high',
        impact: 'high',
        mitigation: [
          'Update all dependencies to latest versions',
          'Implement automated vulnerability scanning',
          'Create dependency update schedule'
        ],
        owner: 'Security Team',
        dueDate: '2024-02-28',
        createdBy: 'Security Team',
        createdAt: new Date().toISOString()
      },
      {
        id: 'risk3',
        risk: 'Insufficient Load Testing Coverage',
        category: 'performance',
        probability: 'medium',
        impact: 'medium',
        mitigation: [
          'Implement comprehensive load testing',
          'Set up performance monitoring',
          'Create capacity planning process'
        ],
        owner: 'QA Team',
        dueDate: '2024-04-01',
        createdBy: 'QA Team',
        createdAt: new Date().toISOString()
      },
      {
        id: 'risk4',
        risk: 'Lack of API Rate Limiting',
        category: 'scalability',
        probability: 'low',
        impact: 'medium',
        mitigation: [
          'Implement API rate limiting',
          'Add request throttling',
          'Monitor API usage patterns'
        ],
        owner: 'Backend Team',
        dueDate: '2024-05-15',
        createdBy: 'Backend Team',
        createdAt: new Date().toISOString()
      }
    ];
  }

  async mitigateTechnicalRisk(orgId: string, riskId: string, userId: string): Promise<{ success: boolean }> {
    // Log the risk mitigation action
    await prisma.auditLog.create({
      data: {
        action: 'TECHNICAL_RISK_MITIGATED',
        entityType: 'TechnicalRisk',
        entityId: riskId,
        userId,
        orgId,
        changes: {
          status: 'mitigated',
          mitigatedBy: userId,
          timestamp: new Date().toISOString()
        }
      }
    });

    return { success: true };
  }

  async getSystemIntegrations(orgId: string): Promise<SystemIntegration[]> {
    // Mock system integration data - in real implementation, this would come from architecture documentation
    return [
      {
        id: 'int1',
        fromSystem: 'Web Application',
        toSystem: 'Authentication Service',
        type: 'api',
        status: 'active',
        dataFlow: 'bidirectional',
        dependencies: ['User Database', 'Session Store'],
        description: 'User authentication and session management'
      },
      {
        id: 'int2',
        fromSystem: 'API Gateway',
        toSystem: 'Microservices',
        type: 'api',
        status: 'active',
        dataFlow: 'bidirectional',
        dependencies: ['Load Balancer', 'Service Discovery'],
        description: 'API routing and load balancing'
      },
      {
        id: 'int3',
        fromSystem: 'Application',
        toSystem: 'Database',
        type: 'database',
        status: 'active',
        dataFlow: 'bidirectional',
        dependencies: ['Connection Pool', 'ORM'],
        description: 'Primary data persistence layer'
      },
      {
        id: 'int4',
        fromSystem: 'Event Publisher',
        toSystem: 'Message Queue',
        type: 'message-queue',
        status: 'active',
        dataFlow: 'unidirectional',
        dependencies: ['Event Bus', 'Message Broker'],
        description: 'Asynchronous event processing'
      },
      {
        id: 'int5',
        fromSystem: 'Legacy System',
        toSystem: 'File Transfer Service',
        type: 'file-transfer',
        status: 'deprecated',
        dataFlow: 'unidirectional',
        dependencies: ['FTP Server', 'File Processor'],
        description: 'Legacy data migration (to be replaced)'
      },
      {
        id: 'int6',
        fromSystem: 'Analytics Service',
        toSystem: 'Data Warehouse',
        type: 'database',
        status: 'planned',
        dataFlow: 'unidirectional',
        dependencies: ['ETL Pipeline', 'Data Lake'],
        description: 'Business intelligence and reporting'
      }
    ];
  }

  async createSystemIntegration(orgId: string, userId: string, data: {
    fromSystem: string;
    toSystem: string;
    type: 'api' | 'database' | 'message-queue' | 'file-transfer';
    dataFlow: 'bidirectional' | 'unidirectional';
    dependencies?: string[];
    description?: string;
  }): Promise<SystemIntegration> {
    // Log the system integration creation
    await prisma.auditLog.create({
      data: {
        action: 'SYSTEM_INTEGRATION_CREATED',
        entityType: 'SystemIntegration',
        entityId: `int_${Date.now()}`,
        userId,
        orgId,
        changes: data
      }
    });

    return {
      id: `int_${Date.now()}`,
      ...data,
      status: 'planned',
      dependencies: data.dependencies || []
    };
  }

  async generateTechSpecFromSystem(orgId: string, userId: string, data: {
    systemId: string;
    templateId?: string;
    includeHealthMetrics: boolean;
    includeTechnicalDebt: boolean;
    includeRiskAssessment: boolean;
    includeIntegrationMap: boolean;
  }) {
    // Get system data (using project as system)
    const system = await prisma.project.findFirst({
      where: {
        id: data.systemId,
        orgId
      },
      include: {
        boards: {
          include: {
            lists: {
              include: {
                tasks: true
              }
            }
          }
        }
      }
    });

    if (!system) {
      throw new Error('System not found');
    }

    // Generate technical specification content
    const techSpecContent = {
      title: `Technical Specification: ${system.name}`,
      sections: [
        {
          title: 'System Overview',
          content: `Technical specification for ${system.name} system.\n\n${system.description || 'System description to be defined.'}`
        },
        {
          title: 'Architecture Components',
          content: system.boards.map(board => 
            `**${board.name}**\n${board.lists.map(list => `- ${list.name}: ${list.tasks.length} components`).join('\n')}`
          ).join('\n\n')
        },
        {
          title: 'Technical Requirements',
          content: 'Technical requirements and specifications to be defined based on system analysis.'
        }
      ]
    };

    if (data.includeHealthMetrics) {
      const healthMetrics = await this.getSystemHealth(orgId);
      const systemHealth = healthMetrics.find(h => h.id === data.systemId);
      
      if (systemHealth) {
        techSpecContent.sections.push({
          title: 'System Health Metrics',
          content: `**Status**: ${systemHealth.status}\n` +
                  `**Uptime**: ${systemHealth.uptime}%\n` +
                  `**Response Time**: ${systemHealth.responseTime}ms\n` +
                  `**Error Rate**: ${systemHealth.errorRate}%\n` +
                  `**Dependencies**: ${systemHealth.dependencies.join(', ')}`
        });
      }
    }

    if (data.includeTechnicalDebt) {
      const technicalDebt = await this.getTechnicalDebt(orgId);
      const systemDebt = technicalDebt.filter(debt => 
        debt.component.toLowerCase().includes(system.name.toLowerCase())
      );
      
      if (systemDebt.length > 0) {
        techSpecContent.sections.push({
          title: 'Technical Debt Assessment',
          content: systemDebt.map(debt => 
            `**${debt.component}** (${debt.severity}): ${debt.description}\n` +
            `Estimated Effort: ${debt.estimatedEffort}h\n` +
            `Recommendations: ${debt.recommendations.join(', ')}`
          ).join('\n\n')
        });
      }
    }

    if (data.includeRiskAssessment) {
      const technicalRisks = await this.getTechnicalRisks(orgId);
      techSpecContent.sections.push({
        title: 'Risk Assessment',
        content: technicalRisks.map(risk => 
          `**${risk.risk}** (${risk.category})\n` +
          `Probability: ${risk.probability}, Impact: ${risk.impact}\n` +
          `Mitigation: ${risk.mitigation.join(', ')}\n` +
          `Owner: ${risk.owner}, Due: ${risk.dueDate}`
        ).join('\n\n')
      });
    }

    if (data.includeIntegrationMap) {
      const integrations = await this.getSystemIntegrations(orgId);
      const systemIntegrations = integrations.filter(int => 
        int.fromSystem.toLowerCase().includes(system.name.toLowerCase()) ||
        int.toSystem.toLowerCase().includes(system.name.toLowerCase())
      );
      
      if (systemIntegrations.length > 0) {
        techSpecContent.sections.push({
          title: 'System Integration Map',
          content: systemIntegrations.map(int => 
            `**${int.fromSystem} → ${int.toSystem}**\n` +
            `Type: ${int.type}, Status: ${int.status}\n` +
            `Data Flow: ${int.dataFlow}\n` +
            `Dependencies: ${int.dependencies.join(', ')}`
          ).join('\n\n')
        });
      }
    }

    // Create the document
    const document = await this.documentService.createDocument(orgId, userId, {
      title: techSpecContent.title,
      type: 'TRD',
      content: techSpecContent,
      projectId: system.id,
      templateId: data.templateId
    });

    return document;
  }

  async getArchitectureAnalytics(orgId: string) {
    const [
      systemHealthTrend,
      technicalDebtTrend,
      riskAssessment
    ] = await Promise.all([
      this.getSystemHealthTrend(orgId),
      this.getTechnicalDebtTrend(orgId),
      this.getRiskAssessment(orgId)
    ]);

    return {
      systemHealthTrend,
      technicalDebtTrend,
      riskAssessment
    };
  }

  private async getSystemHealthTrend(orgId: string) {
    const periods = [];
    const now = new Date();
    
    for (let i = 0; i < 6; i++) {
      const periodStart = new Date(now.getTime() - (i + 1) * 7 * 24 * 60 * 60 * 1000); // 1 week
      const periodEnd = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      
      // Mock health data - in real implementation, this would come from monitoring
      const healthScore = Math.random() * 20 + 80; // 80-100% health
      const incidents = Math.floor(Math.random() * 5); // 0-5 incidents
      
      periods.unshift({
        period: `Week ${6 - i}`,
        healthScore: Math.round(healthScore),
        incidents,
        uptime: Math.round((healthScore + Math.random() * 5) * 100) / 100,
        date: periodEnd.toISOString().split('T')[0]
      });
    }

    return periods;
  }

  private async getTechnicalDebtTrend(orgId: string) {
    const technicalDebt = await this.getTechnicalDebt(orgId);
    
    const debtByType = technicalDebt.reduce((acc, debt) => {
      acc[debt.type] = (acc[debt.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const debtBySeverity = technicalDebt.reduce((acc, debt) => {
      acc[debt.severity] = (acc[debt.severity] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const totalEffort = technicalDebt.reduce((sum, debt) => sum + debt.estimatedEffort, 0);

    return {
      total: technicalDebt.length,
      byType: debtByType,
      bySeverity: debtBySeverity,
      totalEffort,
      avgEffortPerItem: Math.round(totalEffort / technicalDebt.length)
    };
  }

  private async getRiskAssessment(orgId: string) {
    const risks = await this.getTechnicalRisks(orgId);
    
    const riskByCategory = risks.reduce((acc, risk) => {
      acc[risk.category] = (acc[risk.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const riskScores = risks.map(risk => {
      const probScore = { low: 1, medium: 2, high: 3 }[risk.probability] || 1;
      const impactScore = { low: 1, medium: 2, high: 3 }[risk.impact] || 1;
      return probScore * impactScore;
    });

    const avgRiskScore = riskScores.reduce((sum, score) => sum + score, 0) / riskScores.length;
    const highRiskCount = riskScores.filter(score => score >= 6).length;

    return {
      total: risks.length,
      byCategory: riskByCategory,
      avgRiskScore: Math.round(avgRiskScore * 100) / 100,
      highRiskCount,
      overdueMitigations: risks.filter(risk => new Date(risk.dueDate) < new Date()).length
    };
  }

  async assessSystemDependencies(orgId: string) {
    const integrations = await this.getSystemIntegrations(orgId);
    
    // Build dependency graph
    const systems = new Set<string>();
    const dependencies = new Map<string, string[]>();
    
    integrations.forEach(integration => {
      systems.add(integration.fromSystem);
      systems.add(integration.toSystem);
      
      if (!dependencies.has(integration.fromSystem)) {
        dependencies.set(integration.fromSystem, []);
      }
      dependencies.get(integration.fromSystem)!.push(integration.toSystem);
    });

    // Identify critical systems (most dependencies)
    const systemDependencyCounts = Array.from(systems).map(system => ({
      system,
      dependsOn: dependencies.get(system)?.length || 0,
      dependedBy: Array.from(dependencies.values()).filter(deps => deps.includes(system)).length
    }));

    const criticalSystems = systemDependencyCounts
      .filter(sys => sys.dependsOn + sys.dependedBy > 2)
      .sort((a, b) => (b.dependsOn + b.dependedBy) - (a.dependsOn + a.dependedBy));

    // Identify potential single points of failure
    const singlePointsOfFailure = systemDependencyCounts
      .filter(sys => sys.dependedBy > 3 && sys.dependsOn === 0);

    return {
      totalSystems: systems.size,
      totalIntegrations: integrations.length,
      criticalSystems: criticalSystems.slice(0, 5),
      singlePointsOfFailure,
      avgDependenciesPerSystem: Math.round(
        systemDependencyCounts.reduce((sum, sys) => sum + sys.dependsOn, 0) / systems.size
      )
    };
  }

  async createTechnicalRisk(orgId: string, userId: string, data: {
    risk: string;
    category: 'security' | 'performance' | 'scalability' | 'reliability';
    probability: 'low' | 'medium' | 'high';
    impact: 'low' | 'medium' | 'high';
    mitigation: string[];
    owner: string;
    dueDate: string;
  }): Promise<TechnicalRisk> {
    // Log the risk creation
    await prisma.auditLog.create({
      data: {
        action: 'TECHNICAL_RISK_CREATED',
        entityType: 'TechnicalRisk',
        entityId: `risk_${Date.now()}`,
        userId,
        orgId,
        changes: data
      }
    });

    return {
      id: `risk_${Date.now()}`,
      ...data,
      createdBy: userId,
      createdAt: new Date().toISOString()
    };
  }

  async createTechnicalDebt(orgId: string, userId: string, data: {
    component: string;
    type: 'code-quality' | 'security' | 'performance' | 'maintainability';
    severity: 'low' | 'medium' | 'high' | 'critical';
    description: string;
    estimatedEffort: number;
    impact: string;
    recommendations: string[];
  }): Promise<TechnicalDebt> {
    // Log the technical debt creation
    await prisma.auditLog.create({
      data: {
        action: 'TECHNICAL_DEBT_CREATED',
        entityType: 'TechnicalDebt',
        entityId: `debt_${Date.now()}`,
        userId,
        orgId,
        changes: data
      }
    });

    return {
      id: `debt_${Date.now()}`,
      ...data,
      createdBy: userId,
      createdAt: new Date().toISOString()
    };
  }
}
