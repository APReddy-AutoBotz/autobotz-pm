import { createHash } from 'crypto';
import { writeFileSync, appendFileSync } from 'fs';
import { join } from 'path';

export interface SecurityIncident {
  id: string;
  timestamp: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  category: 'data_breach' | 'unauthorized_access' | 'malware' | 'ddos' | 'insider_threat' | 'other';
  title: string;
  description: string;
  source: string;
  affectedSystems: string[];
  affectedUsers: string[];
  status: 'open' | 'investigating' | 'contained' | 'resolved' | 'closed';
  assignedTo?: string;
  containmentActions: string[];
  forensicData: ForensicData;
  timeline: IncidentTimelineEntry[];
  impact: {
    dataCompromised: boolean;
    systemsAffected: number;
    usersAffected: number;
    estimatedCost: number;
    reputationImpact: 'none' | 'low' | 'medium' | 'high';
  };
}

export interface ForensicData {
  logs: Array<{
    timestamp: string;
    source: string;
    level: string;
    message: string;
    metadata: Record<string, any>;
  }>;
  networkTraffic: Array<{
    timestamp: string;
    sourceIP: string;
    destinationIP: string;
    protocol: string;
    port: number;
    payload?: string;
  }>;
  systemSnapshots: Array<{
    timestamp: string;
    hostname: string;
    processes: string[];
    networkConnections: string[];
    fileChanges: string[];
  }>;
  evidenceChain: Array<{
    timestamp: string;
    action: string;
    actor: string;
    hash: string;
    description: string;
  }>;
}

export interface IncidentTimelineEntry {
  timestamp: string;
  action: string;
  actor: string;
  description: string;
  evidence?: string;
}

export interface IncidentResponse {
  playbooks: Map<string, IncidentPlaybook>;
  activeIncidents: Map<string, SecurityIncident>;
  forensicLogger: ForensicLogger;
}

export interface IncidentPlaybook {
  category: string;
  severity: string;
  steps: Array<{
    order: number;
    title: string;
    description: string;
    automated: boolean;
    timeLimit: number; // minutes
    assignedRole: string;
  }>;
  escalationRules: Array<{
    condition: string;
    action: string;
    notify: string[];
  }>;
}

export class IncidentResponseService {
  private incidents = new Map<string, SecurityIncident>();
  private playbooks = new Map<string, IncidentPlaybook>();
  private forensicLogger: ForensicLogger;
  private alertingService: AlertingService;

  constructor() {
    this.forensicLogger = new ForensicLogger();
    this.alertingService = new AlertingService();
    this.initializePlaybooks();
  }

  async createIncident(
    title: string,
    description: string,
    severity: SecurityIncident['severity'],
    category: SecurityIncident['category'],
    source: string,
    metadata?: Record<string, any>
  ): Promise<SecurityIncident> {
    const incident: SecurityIncident = {
      id: this.generateIncidentId(),
      timestamp: new Date().toISOString(),
      severity,
      category,
      title,
      description,
      source,
      affectedSystems: [],
      affectedUsers: [],
      status: 'open',
      containmentActions: [],
      forensicData: {
        logs: [],
        networkTraffic: [],
        systemSnapshots: [],
        evidenceChain: []
      },
      timeline: [{
        timestamp: new Date().toISOString(),
        action: 'INCIDENT_CREATED',
        actor: 'system',
        description: `Incident created: ${title}`
      }],
      impact: {
        dataCompromised: false,
        systemsAffected: 0,
        usersAffected: 0,
        estimatedCost: 0,
        reputationImpact: 'none'
      }
    };

    this.incidents.set(incident.id, incident);

    // Start forensic logging
    await this.forensicLogger.startCollection(incident.id);

    // Execute incident response playbook
    await this.executePlaybook(incident);

    // Send alerts
    await this.alertingService.sendIncidentAlert(incident);

    return incident;
  }

  async updateIncident(
    incidentId: string,
    updates: Partial<SecurityIncident>
  ): Promise<SecurityIncident | null> {
    const incident = this.incidents.get(incidentId);
    if (!incident) {
      return null;
    }

    // Add timeline entry for update
    incident.timeline.push({
      timestamp: new Date().toISOString(),
      action: 'INCIDENT_UPDATED',
      actor: updates.assignedTo || 'system',
      description: `Incident updated: ${Object.keys(updates).join(', ')}`
    });

    // Apply updates
    Object.assign(incident, updates);

    // Check for escalation conditions
    await this.checkEscalation(incident);

    return incident;
  }

  async containIncident(
    incidentId: string,
    containmentActions: string[],
    actor: string
  ): Promise<boolean> {
    const incident = this.incidents.get(incidentId);
    if (!incident) {
      return false;
    }

    incident.status = 'contained';
    incident.containmentActions.push(...containmentActions);
    incident.timeline.push({
      timestamp: new Date().toISOString(),
      action: 'INCIDENT_CONTAINED',
      actor,
      description: `Containment actions: ${containmentActions.join(', ')}`
    });

    // Execute automated containment if available
    await this.executeAutomatedContainment(incident, containmentActions);

    return true;
  }

  async collectForensicEvidence(
    incidentId: string,
    evidenceType: 'logs' | 'network' | 'system' | 'custom',
    data: any
  ): Promise<void> {
    const incident = this.incidents.get(incidentId);
    if (!incident) {
      return;
    }

    const timestamp = new Date().toISOString();
    const evidenceHash = createHash('sha256').update(JSON.stringify(data)).digest('hex');

    // Add to evidence chain
    incident.forensicData.evidenceChain.push({
      timestamp,
      action: 'EVIDENCE_COLLECTED',
      actor: 'forensic-system',
      hash: evidenceHash,
      description: `${evidenceType} evidence collected`
    });

    // Store evidence based on type
    switch (evidenceType) {
      case 'logs':
        incident.forensicData.logs.push(...(Array.isArray(data) ? data : [data]));
        break;
      case 'network':
        incident.forensicData.networkTraffic.push(...(Array.isArray(data) ? data : [data]));
        break;
      case 'system':
        incident.forensicData.systemSnapshots.push(...(Array.isArray(data) ? data : [data]));
        break;
    }

    // Save forensic data to secure storage
    await this.forensicLogger.storeEvidence(incidentId, evidenceType, data, evidenceHash);
  }

  async generateIncidentReport(incidentId: string): Promise<{
    incident: SecurityIncident;
    forensicSummary: string;
    recommendations: string[];
    lessonsLearned: string[];
  }> {
    const incident = this.incidents.get(incidentId);
    if (!incident) {
      throw new Error(`Incident ${incidentId} not found`);
    }

    const forensicSummary = this.generateForensicSummary(incident.forensicData);
    const recommendations = this.generateRecommendations(incident);
    const lessonsLearned = this.generateLessonsLearned(incident);

    const report = {
      incident,
      forensicSummary,
      recommendations,
      lessonsLearned
    };

    // Save report
    await this.saveIncidentReport(incidentId, report);

    return report;
  }

  private async executePlaybook(incident: SecurityIncident): Promise<void> {
    const playbookKey = `${incident.category}-${incident.severity}`;
    const playbook = this.playbooks.get(playbookKey) || this.playbooks.get(`${incident.category}-default`);

    if (!playbook) {
      console.warn(`No playbook found for ${playbookKey}`);
      return;
    }

    for (const step of playbook.steps) {
      if (step.automated) {
        await this.executeAutomatedStep(incident, step);
      } else {
        // Create task for manual step
        await this.createManualTask(incident, step);
      }
    }
  }

  private async executeAutomatedStep(incident: SecurityIncident, step: any): Promise<void> {
    incident.timeline.push({
      timestamp: new Date().toISOString(),
      action: 'AUTOMATED_STEP_EXECUTED',
      actor: 'system',
      description: `Executed: ${step.title}`
    });

    // Implement automated actions based on step type
    switch (step.title) {
      case 'Isolate Affected Systems':
        await this.isolateAffectedSystems(incident);
        break;
      case 'Collect System Logs':
        await this.collectSystemLogs(incident);
        break;
      case 'Block Suspicious IPs':
        await this.blockSuspiciousIPs(incident);
        break;
    }
  }

  private async createManualTask(incident: SecurityIncident, step: any): Promise<void> {
    // In a real implementation, this would create tasks in a ticketing system
    console.log(`Manual task created for incident ${incident.id}: ${step.title}`);
  }

  private async checkEscalation(incident: SecurityIncident): Promise<void> {
    const playbookKey = `${incident.category}-${incident.severity}`;
    const playbook = this.playbooks.get(playbookKey);

    if (!playbook) return;

    for (const rule of playbook.escalationRules) {
      if (this.evaluateEscalationCondition(incident, rule.condition)) {
        await this.executeEscalationAction(incident, rule);
      }
    }
  }

  private evaluateEscalationCondition(incident: SecurityIncident, condition: string): boolean {
    // Simple condition evaluation - in production, use a proper rule engine
    const age = Date.now() - new Date(incident.timestamp).getTime();
    const ageHours = age / (1000 * 60 * 60);

    switch (condition) {
      case 'age > 4 hours':
        return ageHours > 4;
      case 'severity = critical':
        return incident.severity === 'critical';
      case 'users_affected > 100':
        return incident.impact.usersAffected > 100;
      default:
        return false;
    }
  }

  private async executeEscalationAction(incident: SecurityIncident, rule: any): Promise<void> {
    incident.timeline.push({
      timestamp: new Date().toISOString(),
      action: 'ESCALATION_TRIGGERED',
      actor: 'system',
      description: `Escalation: ${rule.action}`
    });

    // Send notifications
    for (const recipient of rule.notify) {
      await this.alertingService.sendEscalationAlert(incident, recipient);
    }
  }

  private generateForensicSummary(forensicData: ForensicData): string {
    const summary = [];
    
    summary.push(`Logs collected: ${forensicData.logs.length}`);
    summary.push(`Network traffic entries: ${forensicData.networkTraffic.length}`);
    summary.push(`System snapshots: ${forensicData.systemSnapshots.length}`);
    summary.push(`Evidence chain entries: ${forensicData.evidenceChain.length}`);

    return summary.join('\n');
  }

  private generateRecommendations(incident: SecurityIncident): string[] {
    const recommendations = [];

    switch (incident.category) {
      case 'data_breach':
        recommendations.push('Implement additional data encryption');
        recommendations.push('Review access controls');
        recommendations.push('Enhance monitoring for data access');
        break;
      case 'unauthorized_access':
        recommendations.push('Strengthen authentication mechanisms');
        recommendations.push('Implement zero-trust architecture');
        recommendations.push('Regular access reviews');
        break;
      default:
        recommendations.push('Review security controls');
        recommendations.push('Update incident response procedures');
    }

    return recommendations;
  }

  private generateLessonsLearned(incident: SecurityIncident): string[] {
    return [
      'Incident response time can be improved',
      'Additional monitoring needed for early detection',
      'Staff training on incident procedures required'
    ];
  }

  private async saveIncidentReport(incidentId: string, report: any): Promise<void> {
    const filename = `incident-report-${incidentId}-${Date.now()}.json`;
    const filepath = join('./incident-reports', filename);
    
    try {
      writeFileSync(filepath, JSON.stringify(report, null, 2));
      console.log(`Incident report saved: ${filepath}`);
    } catch (error) {
      console.error('Failed to save incident report:', error);
    }
  }

  private generateIncidentId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `INC-${timestamp}-${random}`.toUpperCase();
  }

  private initializePlaybooks(): void {
    // Data breach playbook
    this.playbooks.set('data_breach-critical', {
      category: 'data_breach',
      severity: 'critical',
      steps: [
        {
          order: 1,
          title: 'Isolate Affected Systems',
          description: 'Immediately isolate systems to prevent further data loss',
          automated: true,
          timeLimit: 15,
          assignedRole: 'security-team'
        },
        {
          order: 2,
          title: 'Assess Data Impact',
          description: 'Determine what data was compromised',
          automated: false,
          timeLimit: 60,
          assignedRole: 'data-protection-officer'
        }
      ],
      escalationRules: [
        {
          condition: 'age > 4 hours',
          action: 'escalate_to_ciso',
          notify: ['ciso@company.com', 'legal@company.com']
        }
      ]
    });
  }

  // Placeholder methods for automated actions
  private async isolateAffectedSystems(incident: SecurityIncident): Promise<void> {
    console.log(`Isolating systems for incident ${incident.id}`);
  }

  private async collectSystemLogs(incident: SecurityIncident): Promise<void> {
    console.log(`Collecting logs for incident ${incident.id}`);
  }

  private async blockSuspiciousIPs(incident: SecurityIncident): Promise<void> {
    console.log(`Blocking suspicious IPs for incident ${incident.id}`);
  }

  private async executeAutomatedContainment(incident: SecurityIncident, actions: string[]): Promise<void> {
    console.log(`Executing containment actions for incident ${incident.id}:`, actions);
  }
}

class ForensicLogger {
  async startCollection(incidentId: string): Promise<void> {
    console.log(`Starting forensic collection for incident ${incidentId}`);
  }

  async storeEvidence(incidentId: string, type: string, data: any, hash: string): Promise<void> {
    const logEntry = {
      timestamp: new Date().toISOString(),
      incidentId,
      type,
      hash,
      size: JSON.stringify(data).length
    };

    // In production, store in secure, tamper-proof storage
    appendFileSync(`./forensic-logs/${incidentId}.log`, JSON.stringify(logEntry) + '\n');
  }
}

class AlertingService {
  async sendIncidentAlert(incident: SecurityIncident): Promise<void> {
    console.log(`Sending incident alert for ${incident.id}: ${incident.title}`);
    // Implement actual alerting (email, Slack, PagerDuty, etc.)
  }

  async sendEscalationAlert(incident: SecurityIncident, recipient: string): Promise<void> {
    console.log(`Sending escalation alert to ${recipient} for incident ${incident.id}`);
    // Implement escalation alerting
  }
}