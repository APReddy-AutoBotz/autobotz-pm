import { PrismaClient } from '@prisma/client';
import { DocumentService } from '../documents/service';

const prisma = new PrismaClient();

export interface BAMetric {
  id: string;
  name: string;
  value: number;
  change: number;
  trend: 'up' | 'down' | 'stable';
}

export interface RequirementTraceability {
  id: string;
  requirement: string;
  source: string;
  status: 'draft' | 'approved' | 'implemented' | 'tested';
  stakeholder: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  linkedTasks: number;
}

export interface StakeholderRequirement {
  id: string;
  stakeholder: string;
  requirement: string;
  status: 'pending' | 'approved' | 'rejected' | 'clarification';
  submittedDate: string;
  priority: string;
}

export interface GapAnalysis {
  id: string;
  area: string;
  currentState: string;
  desiredState: string;
  gap: string;
  impact: 'low' | 'medium' | 'high';
  effort: 'low' | 'medium' | 'high';
  recommendations: string[];
  createdBy: string;
  createdAt: string;
}

export class BAService {
  private documentService = new DocumentService();

  async getBAMetrics(orgId: string): Promise<BAMetric[]> {
    const [
      totalRequirements,
      approvedRequirements,
      implementedRequirements,
      pendingApprovals,
      previousPeriodRequirements,
      previousApprovedRequirements
    ] = await Promise.all([
      // Using tasks as requirements for now
      prisma.task.count({
        where: {
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      }),
      prisma.task.count({
        where: {
          status: { in: ['DONE', 'IN_PROGRESS'] },
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      }),
      prisma.task.count({
        where: {
          status: 'DONE',
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      }),
      prisma.task.count({
        where: {
          status: 'TODO',
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      }),
      // Previous period for trend calculation
      prisma.task.count({
        where: {
          createdAt: {
            lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
          },
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      }),
      prisma.task.count({
        where: {
          status: { in: ['DONE', 'IN_PROGRESS'] },
          updatedAt: {
            lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
          },
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      })
    ]);

    const approvalRate = totalRequirements > 0 ? 
      (approvedRequirements / totalRequirements) * 100 : 0;
    const implementationRate = totalRequirements > 0 ? 
      (implementedRequirements / totalRequirements) * 100 : 0;
    const previousApprovalRate = previousPeriodRequirements > 0 ? 
      (previousApprovedRequirements / previousPeriodRequirements) * 100 : 0;

    return [
      {
        id: 'total-requirements',
        name: 'Total Requirements',
        value: totalRequirements,
        change: previousPeriodRequirements > 0 ? 
          ((totalRequirements - previousPeriodRequirements) / previousPeriodRequirements) * 100 : 0,
        trend: totalRequirements > previousPeriodRequirements ? 'up' : 
               totalRequirements < previousPeriodRequirements ? 'down' : 'stable'
      },
      {
        id: 'approval-rate',
        name: 'Approval Rate',
        value: Math.round(approvalRate),
        change: approvalRate - previousApprovalRate,
        trend: approvalRate > previousApprovalRate ? 'up' : 
               approvalRate < previousApprovalRate ? 'down' : 'stable'
      },
      {
        id: 'implementation-rate',
        name: 'Implementation Rate',
        value: Math.round(implementationRate),
        change: 0, // Would need historical data
        trend: 'stable'
      },
      {
        id: 'pending-approvals',
        name: 'Pending Approvals',
        value: pendingApprovals,
        change: 0, // Would need historical data
        trend: pendingApprovals > 5 ? 'down' : 'stable' // Fewer pending is better
      }
    ];
  }

  async getTraceabilityMatrix(orgId: string): Promise<RequirementTraceability[]> {
    const tasks = await prisma.task.findMany({
      where: {
        list: {
          board: {
            project: { orgId }
          }
        }
      },
      include: {
        subtasks: true,
        assignee: true,
        list: {
          include: {
            board: {
              include: {
                project: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return tasks.map(task => ({
      id: task.id,
      requirement: task.title,
      source: task.list.board.project.name,
      status: this.mapTaskStatusToRequirementStatus(task.status),
      stakeholder: task.assignee?.name || 'Unassigned',
      priority: task.priority.toLowerCase() as 'low' | 'medium' | 'high' | 'critical',
      linkedTasks: task.subtasks.length
    }));
  }

  private mapTaskStatusToRequirementStatus(status: string): 'draft' | 'approved' | 'implemented' | 'tested' {
    switch (status) {
      case 'TODO':
        return 'draft';
      case 'IN_PROGRESS':
        return 'approved';
      case 'DONE':
        return 'implemented';
      case 'BLOCKED':
        return 'draft';
      default:
        return 'draft';
    }
  }

  async getStakeholderRequirements(orgId: string): Promise<StakeholderRequirement[]> {
    // Using comments as stakeholder requirements for now
    const comments = await prisma.comment.findMany({
      where: {
        task: {
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      },
      include: {
        author: true,
        task: true
      },
      orderBy: { createdAt: 'desc' },
      take: 20
    });

    return comments.map(comment => ({
      id: comment.id,
      stakeholder: comment.author.name,
      requirement: comment.content,
      status: this.getRandomStatus(),
      submittedDate: comment.createdAt.toISOString().split('T')[0],
      priority: this.getRandomPriority()
    }));
  }

  private getRandomStatus(): 'pending' | 'approved' | 'rejected' | 'clarification' {
    const statuses = ['pending', 'approved', 'rejected', 'clarification'] as const;
    return statuses[Math.floor(Math.random() * statuses.length)];
  }

  private getRandomPriority(): string {
    const priorities = ['low', 'medium', 'high', 'critical'];
    return priorities[Math.floor(Math.random() * priorities.length)];
  }

  async approveRequirement(orgId: string, requirementId: string, userId: string): Promise<{ success: boolean }> {
    // Log the approval action
    await prisma.auditLog.create({
      data: {
        action: 'REQUIREMENT_APPROVED',
        entityType: 'Requirement',
        entityId: requirementId,
        userId,
        orgId,
        changes: {
          status: 'approved',
          approvedBy: userId,
          timestamp: new Date().toISOString()
        }
      }
    });

    return { success: true };
  }

  async requestClarification(orgId: string, requirementId: string, userId: string, message: string): Promise<{ success: boolean }> {
    // Log the clarification request
    await prisma.auditLog.create({
      data: {
        action: 'CLARIFICATION_REQUESTED',
        entityType: 'Requirement',
        entityId: requirementId,
        userId,
        orgId,
        changes: {
          status: 'clarification',
          message,
          requestedBy: userId,
          timestamp: new Date().toISOString()
        }
      }
    });

    return { success: true };
  }

  async getGapAnalysis(orgId: string): Promise<GapAnalysis[]> {
    // For now, return mock gap analysis data
    // In a real implementation, this would come from a dedicated table
    return [
      {
        id: 'gap1',
        area: 'User Authentication',
        currentState: 'Basic username/password login',
        desiredState: 'Multi-factor authentication with SSO',
        gap: 'Missing MFA and SSO integration',
        impact: 'high',
        effort: 'medium',
        recommendations: [
          'Implement TOTP-based MFA',
          'Integrate with SAML/OAuth providers',
          'Add backup authentication methods'
        ],
        createdBy: 'BA Team',
        createdAt: new Date().toISOString()
      },
      {
        id: 'gap2',
        area: 'Reporting System',
        currentState: 'Manual report generation',
        desiredState: 'Automated dashboard with real-time metrics',
        gap: 'No automated reporting or real-time data',
        impact: 'medium',
        effort: 'high',
        recommendations: [
          'Implement data pipeline',
          'Create dashboard framework',
          'Add scheduled report generation'
        ],
        createdBy: 'BA Team',
        createdAt: new Date().toISOString()
      },
      {
        id: 'gap3',
        area: 'Mobile Access',
        currentState: 'Web-only application',
        desiredState: 'Mobile-responsive with native app',
        gap: 'No mobile optimization or native app',
        impact: 'medium',
        effort: 'high',
        recommendations: [
          'Implement responsive design',
          'Develop PWA capabilities',
          'Consider native mobile app'
        ],
        createdBy: 'BA Team',
        createdAt: new Date().toISOString()
      }
    ];
  }

  async createGapAnalysis(orgId: string, userId: string, data: {
    area: string;
    currentState: string;
    desiredState: string;
    gap: string;
    impact: 'low' | 'medium' | 'high';
    effort: 'low' | 'medium' | 'high';
    recommendations?: string[];
  }): Promise<GapAnalysis> {
    // Log the gap analysis creation
    await prisma.auditLog.create({
      data: {
        action: 'GAP_ANALYSIS_CREATED',
        entityType: 'GapAnalysis',
        entityId: `gap_${Date.now()}`,
        userId,
        orgId,
        changes: data
      }
    });

    return {
      id: `gap_${Date.now()}`,
      ...data,
      recommendations: data.recommendations || [],
      createdBy: userId,
      createdAt: new Date().toISOString()
    };
  }

  async generateBRDFromRequirements(orgId: string, userId: string, data: {
    requirementIds: string[];
    templateId?: string;
    includeTraceability: boolean;
    includeGapAnalysis: boolean;
  }) {
    // Get requirements data
    const requirements = await prisma.task.findMany({
      where: {
        id: { in: data.requirementIds },
        list: {
          board: {
            project: { orgId }
          }
        }
      },
      include: {
        assignee: true,
        subtasks: true,
        list: {
          include: {
            board: {
              include: {
                project: true
              }
            }
          }
        }
      }
    });

    if (requirements.length === 0) {
      throw new Error('No requirements found');
    }

    // Generate BRD content
    const brdContent = {
      title: `BRD: ${requirements[0].list.board.project.name} Requirements`,
      sections: [
        {
          title: 'Executive Summary',
          content: 'Business requirements document generated from approved stakeholder requirements.'
        },
        {
          title: 'Business Requirements',
          content: requirements.map(req => 
            `**${req.title}**\n${req.description || 'No description provided'}\n- Assigned to: ${req.assignee?.name || 'Unassigned'}\n- Priority: ${req.priority}`
          ).join('\n\n')
        },
        {
          title: 'Functional Requirements',
          content: requirements.flatMap(req => 
            req.subtasks.map(subtask => `- ${subtask.title}`)
          ).join('\n')
        }
      ]
    };

    if (data.includeTraceability) {
      brdContent.sections.push({
        title: 'Requirements Traceability',
        content: requirements.map(req => 
          `${req.title} -> ${req.subtasks.length} implementation tasks`
        ).join('\n')
      });
    }

    if (data.includeGapAnalysis) {
      const gaps = await this.getGapAnalysis(orgId);
      brdContent.sections.push({
        title: 'Gap Analysis',
        content: gaps.map(gap => 
          `**${gap.area}**: ${gap.gap} (Impact: ${gap.impact}, Effort: ${gap.effort})`
        ).join('\n\n')
      });
    }

    // Create the document
    const document = await this.documentService.createDocument(orgId, userId, {
      title: brdContent.title,
      type: 'BRD',
      content: brdContent,
      projectId: requirements[0].list.board.project.id,
      templateId: data.templateId
    });

    return document;
  }

  async getBAAnalytics(orgId: string) {
    const [
      requirementsTrend,
      approvalMetrics,
      stakeholderEngagement
    ] = await Promise.all([
      this.getRequirementsTrend(orgId),
      this.getApprovalMetrics(orgId),
      this.getStakeholderEngagement(orgId)
    ]);

    return {
      requirementsTrend,
      approvalMetrics,
      stakeholderEngagement
    };
  }

  private async getRequirementsTrend(orgId: string) {
    const periods = [];
    const now = new Date();
    
    for (let i = 0; i < 6; i++) {
      const periodStart = new Date(now.getTime() - (i + 1) * 7 * 24 * 60 * 60 * 1000); // 1 week
      const periodEnd = new Date(now.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      
      const created = await prisma.task.count({
        where: {
          createdAt: {
            gte: periodStart,
            lt: periodEnd
          },
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      });

      const approved = await prisma.task.count({
        where: {
          status: { in: ['IN_PROGRESS', 'DONE'] },
          updatedAt: {
            gte: periodStart,
            lt: periodEnd
          },
          list: {
            board: {
              project: { orgId }
            }
          }
        }
      });

      periods.unshift({
        period: `Week ${6 - i}`,
        created,
        approved,
        date: periodEnd.toISOString().split('T')[0]
      });
    }

    return periods;
  }

  private async getApprovalMetrics(orgId: string) {
    const total = await prisma.task.count({
      where: {
        list: {
          board: {
            project: { orgId }
          }
        }
      }
    });

    const approved = await prisma.task.count({
      where: {
        status: { in: ['IN_PROGRESS', 'DONE'] },
        list: {
          board: {
            project: { orgId }
          }
        }
      }
    });

    const pending = await prisma.task.count({
      where: {
        status: 'TODO',
        list: {
          board: {
            project: { orgId }
          }
        }
      }
    });

    return {
      total,
      approved,
      pending,
      approvalRate: total > 0 ? Math.round((approved / total) * 100) : 0
    };
  }

  private async getStakeholderEngagement(orgId: string) {
    const users = await prisma.user.findMany({
      where: { orgId },
      include: {
        assignedTasks: true,
        comments: true
      }
    });

    return users.map(user => ({
      name: user.name,
      email: user.email,
      assignedRequirements: user.assignedTasks.length,
      comments: user.comments.length,
      lastActivity: user.updatedAt.toISOString()
    }));
  }

  async validateRequirements(orgId: string) {
    const requirements = await prisma.task.findMany({
      where: {
        list: {
          board: {
            project: { orgId }
          }
        }
      },
      include: {
        subtasks: true,
        assignee: true
      }
    });

    const validation = {
      total: requirements.length,
      issues: [] as Array<{
        requirementId: string;
        requirement: string;
        issue: string;
        severity: 'low' | 'medium' | 'high';
      }>
    };

    requirements.forEach(req => {
      // Check for missing assignee
      if (!req.assignee) {
        validation.issues.push({
          requirementId: req.id,
          requirement: req.title,
          issue: 'No assignee specified',
          severity: 'medium'
        });
      }

      // Check for missing description
      if (!req.description || req.description.trim().length < 10) {
        validation.issues.push({
          requirementId: req.id,
          requirement: req.title,
          issue: 'Insufficient description',
          severity: 'high'
        });
      }

      // Check for no implementation tasks
      if (req.subtasks.length === 0) {
        validation.issues.push({
          requirementId: req.id,
          requirement: req.title,
          issue: 'No implementation tasks defined',
          severity: 'high'
        });
      }
    });

    return validation;
  }
}
