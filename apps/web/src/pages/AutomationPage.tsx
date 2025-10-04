import React, { useState, useEffect } from 'react';
import { Plus, Play, Pause, Edit, Trash2, Settings, Zap, Clock, Webhook, AlertTriangle } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { RuleBuilder } from '../components/automation/RuleBuilder';
import { useApi } from '../hooks/useApi';

interface AutomationRule {
  id: string;
  name: string;
  description?: string;
  enabled: boolean;
  trigger: {
    type: 'event' | 'schedule' | 'webhook' | 'sla_breach';
    event?: string;
    schedule?: string;
    conditions: any[];
  };
  actions: any[];
  metadata: {
    triggerCount: number;
    successCount: number;
    failureCount: number;
    lastTriggered?: string;
  };
}

export const AutomationPage: React.FC = () => {
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRuleBuilder, setShowRuleBuilder] = useState(false);
  const [editingRule, setEditingRule] = useState<AutomationRule | null>(null);
  const [availableEvents, setAvailableEvents] = useState<any[]>([]);
  const [availableActions, setAvailableActions] = useState<any[]>([]);
  
  const { get, post, put, delete: deleteRequest } = useApi();

  useEffect(() => {
    loadRules();
    loadAvailableEvents();
    loadAvailableActions();
  }, []);

  const loadRules = async () => {
    try {
      const response = await get('/api/automation/rules');
      if (response.success) {
        setRules(response.data);
      }
    } catch (error) {
      console.error('Failed to load automation rules:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableEvents = async () => {
    try {
      const response = await get('/api/automation/events');
      if (response.success) {
        setAvailableEvents(response.data);
      }
    } catch (error) {
      console.error('Failed to load available events:', error);
    }
  };

  const loadAvailableActions = async () => {
    try {
      const response = await get('/api/automation/actions');
      if (response.success) {
        setAvailableActions(response.data);
      }
    } catch (error) {
      console.error('Failed to load available actions:', error);
    }
  };

  const handleCreateRule = () => {
    setEditingRule(null);
    setShowRuleBuilder(true);
  };

  const handleEditRule = (rule: AutomationRule) => {
    setEditingRule(rule);
    setShowRuleBuilder(true);
  };

  const handleSaveRule = async (ruleData: any) => {
    try {
      if (editingRule) {
        const response = await put(`/api/automation/rules/${editingRule.id}`, ruleData);
        if (response.success) {
          await loadRules();
          setShowRuleBuilder(false);
        }
      } else {
        const response = await post('/api/automation/rules', ruleData);
        if (response.success) {
          await loadRules();
          setShowRuleBuilder(false);
        }
      }
    } catch (error) {
      console.error('Failed to save rule:', error);
    }
  };

  const handleToggleRule = async (ruleId: string, enabled: boolean) => {
    try {
      const response = await post(`/api/automation/rules/${ruleId}/toggle`, { enabled });
      if (response.success) {
        await loadRules();
      }
    } catch (error) {
      console.error('Failed to toggle rule:', error);
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    if (confirm('Are you sure you want to delete this automation rule?')) {
      try {
        const response = await deleteRequest(`/api/automation/rules/${ruleId}`);
        if (response.success) {
          await loadRules();
        }
      } catch (error) {
        console.error('Failed to delete rule:', error);
      }
    }
  };

  const getTriggerIcon = (type: string) => {
    switch (type) {
      case 'event':
        return <Zap className="h-4 w-4" />;
      case 'schedule':
        return <Clock className="h-4 w-4" />;
      case 'webhook':
        return <Webhook className="h-4 w-4" />;
      case 'sla_breach':
        return <AlertTriangle className="h-4 w-4" />;
      default:
        return <Settings className="h-4 w-4" />;
    }
  };

  const getTriggerDescription = (rule: AutomationRule) => {
    const { trigger } = rule;
    switch (trigger.type) {
      case 'event':
        return `When ${trigger.event}`;
      case 'schedule':
        return `Every ${trigger.schedule}`;
      case 'webhook':
        return 'When webhook received';
      case 'sla_breach':
        return 'When SLA is breached';
      default:
        return 'Unknown trigger';
    }
  };

  const getSuccessRate = (rule: AutomationRule) => {
    const { triggerCount, successCount } = rule.metadata;
    if (triggerCount === 0) return 0;
    return Math.round((successCount / triggerCount) * 100);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Automation Rules</h1>
          <p className="text-gray-600">Create IFTTT-style automation rules for your projects</p>
        </div>
        <Button onClick={handleCreateRule} className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Create Rule
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Rules</p>
              <p className="text-2xl font-bold">{rules.length}</p>
            </div>
            <Settings className="h-8 w-8 text-blue-600" />
          </div>
        </Card>
        
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Active Rules</p>
              <p className="text-2xl font-bold">{rules.filter(r => r.enabled).length}</p>
            </div>
            <Play className="h-8 w-8 text-green-600" />
          </div>
        </Card>
        
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total Executions</p>
              <p className="text-2xl font-bold">
                {rules.reduce((sum, rule) => sum + rule.metadata.triggerCount, 0)}
              </p>
            </div>
            <Zap className="h-8 w-8 text-yellow-600" />
          </div>
        </Card>
        
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Success Rate</p>
              <p className="text-2xl font-bold">
                {rules.length > 0 
                  ? Math.round(
                      rules.reduce((sum, rule) => sum + getSuccessRate(rule), 0) / rules.length
                    )
                  : 0}%
              </p>
            </div>
            <AlertTriangle className="h-8 w-8 text-orange-600" />
          </div>
        </Card>
      </div>

      {/* Rules List */}
      <div className="space-y-4">
        {rules.length === 0 ? (
          <Card className="p-8 text-center">
            <Settings className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No automation rules yet</h3>
            <p className="text-gray-600 mb-4">
              Create your first automation rule to streamline your project management workflow.
            </p>
            <Button onClick={handleCreateRule}>Create Your First Rule</Button>
          </Card>
        ) : (
          rules.map((rule) => (
            <Card key={rule.id} className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      {getTriggerIcon(rule.trigger.type)}
                      <h3 className="text-lg font-medium text-gray-900">{rule.name}</h3>
                    </div>
                    <Badge variant={rule.enabled ? 'success' : 'secondary'}>
                      {rule.enabled ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  
                  {rule.description && (
                    <p className="text-gray-600 mb-2">{rule.description}</p>
                  )}
                  
                  <div className="flex items-center gap-4 text-sm text-gray-500">
                    <span>{getTriggerDescription(rule)}</span>
                    <span>•</span>
                    <span>{rule.actions.length} action{rule.actions.length !== 1 ? 's' : ''}</span>
                    <span>•</span>
                    <span>Executed {rule.metadata.triggerCount} times</span>
                    {rule.metadata.triggerCount > 0 && (
                      <>
                        <span>•</span>
                        <span>{getSuccessRate(rule)}% success rate</span>
                      </>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggleRule(rule.id, !rule.enabled)}
                  >
                    {rule.enabled ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </Button>
                  
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEditRule(rule)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteRule(rule.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Rule Builder Modal */}
      {showRuleBuilder && (
        <Modal
          isOpen={showRuleBuilder}
          onClose={() => setShowRuleBuilder(false)}
          title={editingRule ? 'Edit Automation Rule' : 'Create Automation Rule'}
          size="lg"
        >
          <RuleBuilder
            rule={editingRule}
            availableEvents={availableEvents}
            availableActions={availableActions}
            onSave={handleSaveRule}
            onCancel={() => setShowRuleBuilder(false)}
          />
        </Modal>
      )}
    </div>
  );
};