import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Zap, Clock, Webhook, AlertTriangle } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';

interface RuleBuilderProps {
  rule?: any;
  availableEvents: any[];
  availableActions: any[];
  onSave: (rule: any) => void;
  onCancel: () => void;
}

interface Condition {
  field: string;
  operator: string;
  value: any;
  logicalOperator?: 'AND' | 'OR';
}

interface Action {
  id: string;
  type: string;
  config: Record<string, any>;
}

const OPERATORS = [
  { value: 'equals', label: 'equals' },
  { value: 'not_equals', label: 'does not equal' },
  { value: 'contains', label: 'contains' },
  { value: 'not_contains', label: 'does not contain' },
  { value: 'greater_than', label: 'is greater than' },
  { value: 'less_than', label: 'is less than' },
  { value: 'in', label: 'is in' },
  { value: 'not_in', label: 'is not in' },
  { value: 'exists', label: 'exists' },
  { value: 'not_exists', label: 'does not exist' }
];

export const RuleBuilder: React.FC<RuleBuilderProps> = ({
  rule,
  availableEvents,
  availableActions,
  onSave,
  onCancel
}) => {
  const [name, setName] = useState(rule?.name || '');
  const [description, setDescription] = useState(rule?.description || '');
  const [enabled, setEnabled] = useState(rule?.enabled ?? true);
  const [triggerType, setTriggerType] = useState(rule?.trigger?.type || 'event');
  const [selectedEvent, setSelectedEvent] = useState(rule?.trigger?.event || '');
  const [cronExpression, setCronExpression] = useState(rule?.trigger?.schedule || '');
  const [conditions, setConditions] = useState<Condition[]>(rule?.trigger?.conditions || []);
  const [actions, setActions] = useState<Action[]>(rule?.actions || []);

  const handleAddCondition = () => {
    setConditions([
      ...conditions,
      {
        field: '',
        operator: 'equals',
        value: '',
        logicalOperator: conditions.length > 0 ? 'AND' : undefined
      }
    ]);
  };

  const handleUpdateCondition = (index: number, updates: Partial<Condition>) => {
    const newConditions = [...conditions];
    newConditions[index] = { ...newConditions[index], ...updates };
    setConditions(newConditions);
  };

  const handleRemoveCondition = (index: number) => {
    setConditions(conditions.filter((_, i) => i !== index));
  };

  const handleAddAction = () => {
    const actionId = `action_${Date.now()}`;
    setActions([
      ...actions,
      {
        id: actionId,
        type: 'notify',
        config: {}
      }
    ]);
  };

  const handleUpdateAction = (index: number, updates: Partial<Action>) => {
    const newActions = [...actions];
    newActions[index] = { ...newActions[index], ...updates };
    setActions(newActions);
  };

  const handleRemoveAction = (index: number) => {
    setActions(actions.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    const ruleData = {
      name,
      description,
      enabled,
      trigger: {
        type: triggerType,
        ...(triggerType === 'event' && { event: selectedEvent }),
        ...(triggerType === 'schedule' && { schedule: cronExpression }),
        conditions
      },
      actions
    };

    onSave(ruleData);
  };

  const isValid = () => {
    if (!name.trim()) return false;
    if (triggerType === 'event' && !selectedEvent) return false;
    if (triggerType === 'schedule' && !cronExpression) return false;
    if (actions.length === 0) return false;
    return true;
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
        return <Zap className="h-4 w-4" />;
    }
  };

  const renderActionConfig = (action: Action, index: number) => {
    const actionType = availableActions.find(a => a.type === action.type);
    if (!actionType) return null;

    const { configSchema } = actionType;

    return (
      <div className="space-y-3">
        {Object.entries(configSchema).map(([key, schema]: [string, any]) => (
          <div key={key}>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {key.charAt(0).toUpperCase() + key.slice(1)}
              {schema.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            
            {schema.enum ? (
              <Select
                value={action.config[key] || ''}
                onChange={(value) => handleUpdateAction(index, {
                  config: { ...action.config, [key]: value }
                })}
                options={schema.enum.map((option: string) => ({
                  value: option,
                  label: option
                }))}
              />
            ) : schema.type === 'array' ? (
              <Input
                type="text"
                value={Array.isArray(action.config[key]) ? action.config[key].join(', ') : ''}
                onChange={(e) => handleUpdateAction(index, {
                  config: { 
                    ...action.config, 
                    [key]: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                  }
                })}
                placeholder="Enter comma-separated values"
              />
            ) : (
              <Input
                type={schema.type === 'number' ? 'number' : 'text'}
                value={action.config[key] || ''}
                onChange={(e) => handleUpdateAction(index, {
                  config: { ...action.config, [key]: e.target.value }
                })}
                placeholder={`Enter ${key}`}
              />
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Basic Information */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Rule Name <span className="text-red-500">*</span>
          </label>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter rule name"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Description
          </label>
          <Input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enter rule description (optional)"
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="enabled"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="rounded border-gray-300"
          />
          <label htmlFor="enabled" className="text-sm font-medium text-gray-700">
            Enable this rule
          </label>
        </div>
      </div>

      {/* Trigger Configuration */}
      <Card className="p-4">
        <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
          {getTriggerIcon(triggerType)}
          When (Trigger)
        </h3>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Trigger Type
            </label>
            <Select
              value={triggerType}
              onChange={setTriggerType}
              options={[
                { value: 'event', label: 'Event' },
                { value: 'schedule', label: 'Schedule' },
                { value: 'webhook', label: 'Webhook' },
                { value: 'sla_breach', label: 'SLA Breach' }
              ]}
            />
          </div>

          {triggerType === 'event' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Event <span className="text-red-500">*</span>
              </label>
              <Select
                value={selectedEvent}
                onChange={setSelectedEvent}
                options={availableEvents.map(event => ({
                  value: event.event,
                  label: event.description
                }))}
                placeholder="Select an event"
              />
            </div>
          )}

          {triggerType === 'schedule' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Cron Expression <span className="text-red-500">*</span>
              </label>
              <Input
                type="text"
                value={cronExpression}
                onChange={(e) => setCronExpression(e.target.value)}
                placeholder="0 9 * * 1-5 (Every weekday at 9 AM)"
              />
              <p className="text-xs text-gray-500 mt-1">
                Use cron format: minute hour day month weekday
              </p>
            </div>
          )}

          {/* Conditions */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700">
                Conditions (optional)
              </label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleAddCondition}
              >
                <Plus className="h-4 w-4 mr-1" />
                Add Condition
              </Button>
            </div>

            {conditions.map((condition, index) => (
              <div key={index} className="flex items-center gap-2 mb-2">
                {index > 0 && (
                  <Select
                    value={condition.logicalOperator || 'AND'}
                    onChange={(value) => handleUpdateCondition(index, { logicalOperator: value as 'AND' | 'OR' })}
                    options={[
                      { value: 'AND', label: 'AND' },
                      { value: 'OR', label: 'OR' }
                    ]}
                    className="w-20"
                  />
                )}
                
                <Input
                  type="text"
                  value={condition.field}
                  onChange={(e) => handleUpdateCondition(index, { field: e.target.value })}
                  placeholder="Field name"
                  className="flex-1"
                />
                
                <Select
                  value={condition.operator}
                  onChange={(value) => handleUpdateCondition(index, { operator: value })}
                  options={OPERATORS}
                  className="w-40"
                />
                
                <Input
                  type="text"
                  value={condition.value}
                  onChange={(e) => handleUpdateCondition(index, { value: e.target.value })}
                  placeholder="Value"
                  className="flex-1"
                />
                
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemoveCondition(index)}
                  className="text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Actions Configuration */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900">
            Then (Actions)
          </h3>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleAddAction}
          >
            <Plus className="h-4 w-4 mr-1" />
            Add Action
          </Button>
        </div>

        {actions.length === 0 ? (
          <p className="text-gray-500 text-center py-4">
            No actions configured. Add at least one action.
          </p>
        ) : (
          <div className="space-y-4">
            {actions.map((action, index) => (
              <Card key={action.id} className="p-4 border-l-4 border-blue-500">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">Action {index + 1}</Badge>
                    <Select
                      value={action.type}
                      onChange={(value) => handleUpdateAction(index, { type: value, config: {} })}
                      options={availableActions.map(actionType => ({
                        value: actionType.type,
                        label: actionType.description
                      }))}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveAction(index)}
                    className="text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                
                {renderActionConfig(action, index)}
              </Card>
            ))}
          </div>
        )}
      </Card>

      {/* Footer */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={!isValid()}>
          {rule ? 'Update Rule' : 'Create Rule'}
        </Button>
      </div>
    </div>
  );
};