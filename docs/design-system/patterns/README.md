# Design Patterns & Composition

This guide covers common design patterns and component composition strategies for building consistent, scalable user interfaces with the AutoBotZ PM Design System.

## Table of Contents

- [Overview](#overview)
- [Layout Patterns](#layout-patterns)
- [Form Patterns](#form-patterns)
- [Navigation Patterns](#navigation-patterns)
- [Data Display Patterns](#data-display-patterns)
- [Feedback Patterns](#feedback-patterns)
- [Interactive Patterns](#interactive-patterns)
- [Responsive Patterns](#responsive-patterns)

## Overview

Design patterns are reusable solutions to common design problems. They help maintain consistency, improve user experience, and accelerate development by providing proven approaches to interface challenges.

### Pattern Categories

1. **Layout Patterns** - Page structure and content organization
2. **Form Patterns** - Data input and validation
3. **Navigation Patterns** - User movement and wayfinding
4. **Data Display** - Information presentation
5. **Feedback Patterns** - System communication
6. **Interactive Patterns** - User engagement
7. **Responsive Patterns** - Multi-device experiences

## Layout Patterns

### Dashboard Layout

A comprehensive dashboard pattern with header, sidebar, and main content areas.

```tsx
import { Card, Button, Badge, Avatar } from '@autobotz/ui';
import { Plus, TrendingUp, Users, Calendar } from 'lucide-react';

function DashboardLayout() {
  return (
    <div className="min-h-screen bg-brand-paper">
      {/* Header */}
      <header className="bg-white border-b border-brand-gray/20 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-brand-primary">Dashboard</h1>
            <p className="text-brand-gray">Welcome back, John!</p>
          </div>
          <Button leftIcon={Plus}>New Project</Button>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-brand-gray/20 min-h-screen">
          <nav className="p-4 space-y-2">
            <a href="#" className="flex items-center gap-3 px-3 py-2 rounded-lg bg-brand-accent/10 text-brand-accent">
              <TrendingUp className="w-5 h-5" />
              Dashboard
            </a>
            <a href="#" className="flex items-center gap-3 px-3 py-2 rounded-lg text-brand-gray hover:bg-brand-gray/10">
              <Users className="w-5 h-5" />
              Projects
            </a>
            <a href="#" className="flex items-center gap-3 px-3 py-2 rounded-lg text-brand-gray hover:bg-brand-gray/10">
              <Calendar className="w-5 h-5" />
              Calendar
            </a>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6">
          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <Card>
              <Card.Content className="flex items-center gap-4 p-6">
                <div className="p-3 bg-brand-accent/10 rounded-lg">
                  <TrendingUp className="w-6 h-6 text-brand-accent" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-brand-primary">24</p>
                  <p className="text-sm text-brand-gray">Active Projects</p>
                </div>
              </Card.Content>
            </Card>
            {/* More stat cards... */}
          </div>

          {/* Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <Card.Header>
                <Card.Title>Recent Activity</Card.Title>
              </Card.Header>
              <Card.Content>
                {/* Activity content */}
              </Card.Content>
            </Card>
            
            <Card>
              <Card.Header>
                <Card.Title>Team Performance</Card.Title>
              </Card.Header>
              <Card.Content>
                {/* Performance content */}
              </Card.Content>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}
```

### Master-Detail Layout

A pattern for displaying a list of items with detailed view.

```tsx
import { Card, Input, Button, Badge } from '@autobotz/ui';
import { Search, Filter } from 'lucide-react';

function MasterDetailLayout() {
  const [selectedItem, setSelectedItem] = useState(null);

  return (
    <div className="flex h-screen bg-brand-paper">
      {/* Master List */}
      <div className="w-1/3 bg-white border-r border-brand-gray/20 flex flex-col">
        {/* Search Header */}
        <div className="p-4 border-b border-brand-gray/20">
          <Input
            leftIcon={Search}
            placeholder="Search projects..."
            className="mb-3"
          />
          <Button variant="ghost" leftIcon={Filter} size="sm">
            Filters
          </Button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {projects.map(project => (
            <div
              key={project.id}
              className={cn(
                "p-4 border-b border-brand-gray/10 cursor-pointer hover:bg-brand-gray/5",
                selectedItem?.id === project.id && "bg-brand-accent/10 border-r-2 border-r-brand-accent"
              )}
              onClick={() => setSelectedItem(project)}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-medium text-brand-primary">{project.name}</h3>
                  <p className="text-sm text-brand-gray mt-1">{project.description}</p>
                </div>
                <Badge variant={project.status === 'active' ? 'success' : 'secondary'}>
                  {project.status}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detail View */}
      <div className="flex-1 flex flex-col">
        {selectedItem ? (
          <>
            <header className="p-6 border-b border-brand-gray/20 bg-white">
              <h1 className="text-2xl font-bold text-brand-primary">{selectedItem.name}</h1>
              <p className="text-brand-gray mt-1">{selectedItem.description}</p>
            </header>
            <main className="flex-1 p-6 overflow-y-auto">
              {/* Detail content */}
            </main>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <p className="text-brand-gray">Select an item to view details</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
```

## Form Patterns

### Multi-Step Form

A pattern for breaking complex forms into manageable steps.

```tsx
import { useState } from 'react';
import { Card, Button, Input, Select, Checkbox } from '@autobotz/ui';

function MultiStepForm() {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    // Step 1: Basic Info
    projectName: '',
    description: '',
    
    // Step 2: Settings
    priority: 'medium',
    isPublic: false,
    
    // Step 3: Team
    teamMembers: []
  });

  const steps = [
    { id: 1, title: 'Basic Information', description: 'Project details' },
    { id: 2, title: 'Settings', description: 'Configuration options' },
    { id: 3, title: 'Team', description: 'Add team members' }
  ];

  const nextStep = () => setCurrentStep(prev => Math.min(prev + 1, steps.length));
  const prevStep = () => setCurrentStep(prev => Math.max(prev - 1, 1));

  return (
    <div className="max-w-2xl mx-auto p-6">
      {/* Progress Indicator */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {steps.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium",
                currentStep >= step.id 
                  ? "bg-brand-accent text-brand-primary" 
                  : "bg-brand-gray/20 text-brand-gray"
              )}>
                {step.id}
              </div>
              <div className="ml-3">
                <p className={cn(
                  "text-sm font-medium",
                  currentStep >= step.id ? "text-brand-primary" : "text-brand-gray"
                )}>
                  {step.title}
                </p>
                <p className="text-xs text-brand-gray">{step.description}</p>
              </div>
              {index < steps.length - 1 && (
                <div className={cn(
                  "w-16 h-0.5 mx-4",
                  currentStep > step.id ? "bg-brand-accent" : "bg-brand-gray/20"
                )} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Form Content */}
      <Card>
        <Card.Header>
          <Card.Title>{steps[currentStep - 1].title}</Card.Title>
          <Card.Description>{steps[currentStep - 1].description}</Card.Description>
        </Card.Header>

        <Card.Content className="space-y-4">
          {currentStep === 1 && (
            <>
              <Input
                label="Project Name"
                value={formData.projectName}
                onChange={(e) => setFormData(prev => ({
                  ...prev,
                  projectName: e.target.value
                }))}
                required
              />
              <div>
                <label className="block text-sm font-medium text-brand-primary mb-2">
                  Description
                </label>
                <textarea
                  className="w-full px-4 py-3 text-sm border border-brand-gray/30 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-brand-accent"
                  rows={4}
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({
                    ...prev,
                    description: e.target.value
                  }))}
                />
              </div>
            </>
          )}

          {currentStep === 2 && (
            <>
              <Select
                label="Priority"
                value={formData.priority}
                onChange={(value) => setFormData(prev => ({
                  ...prev,
                  priority: value
                }))}
              >
                <Select.Option value="low">Low Priority</Select.Option>
                <Select.Option value="medium">Medium Priority</Select.Option>
                <Select.Option value="high">High Priority</Select.Option>
              </Select>
              
              <Checkbox
                label="Make this project public"
                checked={formData.isPublic}
                onChange={(checked) => setFormData(prev => ({
                  ...prev,
                  isPublic: checked
                }))}
              />
            </>
          )}

          {currentStep === 3 && (
            <div>
              <p className="text-sm text-brand-gray mb-4">
                Add team members to collaborate on this project.
              </p>
              {/* Team member selection UI */}
            </div>
          )}
        </Card.Content>

        <Card.Footer>
          <div className="flex justify-between">
            <Button
              variant="secondary"
              onClick={prevStep}
              disabled={currentStep === 1}
            >
              Previous
            </Button>
            
            {currentStep === steps.length ? (
              <Button onClick={() => console.log('Submit', formData)}>
                Create Project
              </Button>
            ) : (
              <Button onClick={nextStep}>
                Next
              </Button>
            )}
          </div>
        </Card.Footer>
      </Card>
    </div>
  );
}
```

### Inline Editing

A pattern for editing content in place without navigation.

```tsx
import { useState } from 'react';
import { Input, Button } from '@autobotz/ui';
import { Edit2, Check, X } from 'lucide-react';

function InlineEditableField({ value, onSave, label }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);

  const handleSave = () => {
    onSave(editValue);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditValue(value);
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-2">
        <Input
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          className="flex-1"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSave();
            if (e.key === 'Escape') handleCancel();
          }}
        />
        <Button size="sm" onClick={handleSave} aria-label="Save">
          <Check className="w-4 h-4" />
        </Button>
        <Button size="sm" variant="ghost" onClick={handleCancel} aria-label="Cancel">
          <X className="w-4 h-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 group">
      <div className="flex-1">
        <span className="text-sm text-brand-gray">{label}</span>
        <p className="text-brand-primary">{value}</p>
      </div>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setIsEditing(true)}
        className="opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label={`Edit ${label}`}
      >
        <Edit2 className="w-4 h-4" />
      </Button>
    </div>
  );
}
```

## Navigation Patterns

### Breadcrumb Navigation

A pattern for showing hierarchical navigation paths.

```tsx
import { ChevronRight, Home } from 'lucide-react';

function Breadcrumbs({ items }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center space-x-2 text-sm">
      <a
        href="/"
        className="flex items-center text-brand-gray hover:text-brand-primary transition-colors"
      >
        <Home className="w-4 h-4" />
        <span className="sr-only">Home</span>
      </a>
      
      {items.map((item, index) => (
        <div key={index} className="flex items-center space-x-2">
          <ChevronRight className="w-4 h-4 text-brand-gray" />
          {item.href ? (
            <a
              href={item.href}
              className="text-brand-gray hover:text-brand-primary transition-colors"
            >
              {item.label}
            </a>
          ) : (
            <span className="text-brand-primary font-medium">
              {item.label}
            </span>
          )}
        </div>
      ))}
    </nav>
  );
}

// Usage
function ProjectPage() {
  const breadcrumbItems = [
    { label: 'Projects', href: '/projects' },
    { label: 'Web Redesign', href: '/projects/web-redesign' },
    { label: 'Tasks' }
  ];

  return (
    <div className="p-6">
      <Breadcrumbs items={breadcrumbItems} />
      <h1 className="text-2xl font-bold text-brand-primary mt-4">Project Tasks</h1>
      {/* Page content */}
    </div>
  );
}
```

### Tab Navigation

A pattern for organizing related content into tabs.

```tsx
import { useState } from 'react';
import { Tabs } from '@autobotz/ui';

function ProjectTabs() {
  const [activeTab, setActiveTab] = useState('overview');

  const tabs = [
    { id: 'overview', label: 'Overview', count: null },
    { id: 'tasks', label: 'Tasks', count: 12 },
    { id: 'files', label: 'Files', count: 8 },
    { id: 'team', label: 'Team', count: 5 }
  ];

  return (
    <div>
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <Tabs.List>
          {tabs.map(tab => (
            <Tabs.Trigger key={tab.id} value={tab.id}>
              {tab.label}
              {tab.count && (
                <span className="ml-2 px-2 py-0.5 text-xs bg-brand-gray/20 rounded-full">
                  {tab.count}
                </span>
              )}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <Tabs.Content value="overview">
          <div className="mt-6">
            <h2 className="text-lg font-semibold text-brand-primary mb-4">Project Overview</h2>
            {/* Overview content */}
          </div>
        </Tabs.Content>

        <Tabs.Content value="tasks">
          <div className="mt-6">
            <h2 className="text-lg font-semibold text-brand-primary mb-4">Tasks</h2>
            {/* Tasks content */}
          </div>
        </Tabs.Content>

        {/* More tab content... */}
      </Tabs>
    </div>
  );
}
```

## Data Display Patterns

### Data Table with Actions

A pattern for displaying tabular data with row actions.

```tsx
import { Table, Button, Badge, Avatar } from '@autobotz/ui';
import { MoreHorizontal, Edit, Trash2 } from 'lucide-react';

function TasksTable({ tasks, onEdit, onDelete }) {
  return (
    <Table>
      <Table.Header>
        <Table.Row>
          <Table.Head>Task</Table.Head>
          <Table.Head>Assignee</Table.Head>
          <Table.Head>Status</Table.Head>
          <Table.Head>Due Date</Table.Head>
          <Table.Head className="w-12">
            <span className="sr-only">Actions</span>
          </Table.Head>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {tasks.map(task => (
          <Table.Row key={task.id}>
            <Table.Cell>
              <div>
                <p className="font-medium text-brand-primary">{task.title}</p>
                <p className="text-sm text-brand-gray">{task.description}</p>
              </div>
            </Table.Cell>
            <Table.Cell>
              <div className="flex items-center gap-2">
                <Avatar size="sm" src={task.assignee.avatar} />
                <span className="text-sm">{task.assignee.name}</span>
              </div>
            </Table.Cell>
            <Table.Cell>
              <Badge variant={
                task.status === 'completed' ? 'success' :
                task.status === 'in-progress' ? 'warn' : 'secondary'
              }>
                {task.status}
              </Badge>
            </Table.Cell>
            <Table.Cell>
              <time className="text-sm text-brand-gray">
                {new Date(task.dueDate).toLocaleDateString()}
              </time>
            </Table.Cell>
            <Table.Cell>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onEdit(task)}
                  aria-label={`Edit ${task.title}`}
                >
                  <Edit className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onDelete(task)}
                  aria-label={`Delete ${task.title}`}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table>
  );
}
```

### Empty States

A pattern for handling empty or no-data scenarios.

```tsx
import { Button } from '@autobotz/ui';
import { Inbox, Plus } from 'lucide-react';

function EmptyState({ 
  icon: Icon = Inbox,
  title,
  description,
  action,
  actionLabel,
  onAction
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="w-16 h-16 bg-brand-gray/10 rounded-full flex items-center justify-center mb-4">
        <Icon className="w-8 h-8 text-brand-gray" />
      </div>
      
      <h3 className="text-lg font-semibold text-brand-primary mb-2">
        {title}
      </h3>
      
      <p className="text-brand-gray mb-6 max-w-sm">
        {description}
      </p>
      
      {action && (
        <Button onClick={onAction} leftIcon={Plus}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

// Usage Examples
function ProjectsEmptyState() {
  return (
    <EmptyState
      title="No projects yet"
      description="Get started by creating your first project to organize your work and collaborate with your team."
      action
      actionLabel="Create Project"
      onAction={() => console.log('Create project')}
    />
  );
}

function SearchEmptyState({ query }) {
  return (
    <EmptyState
      icon={Search}
      title="No results found"
      description={`We couldn't find any results for "${query}". Try adjusting your search terms.`}
    />
  );
}
```

## Feedback Patterns

### Loading States

Patterns for indicating loading and processing states.

```tsx
import { Skeleton, Button } from '@autobotz/ui';
import { Loader2 } from 'lucide-react';

// Skeleton Loading
function ProjectCardSkeleton() {
  return (
    <div className="p-6 border border-brand-gray/20 rounded-lg">
      <Skeleton className="h-6 w-3/4 mb-2" />
      <Skeleton className="h-4 w-full mb-4" />
      <div className="flex items-center gap-2">
        <Skeleton className="h-8 w-8 rounded-full" />
        <Skeleton className="h-4 w-24" />
      </div>
    </div>
  );
}

// Inline Loading
function InlineLoader({ text = "Loading..." }) {
  return (
    <div className="flex items-center gap-2 text-brand-gray">
      <Loader2 className="w-4 h-4 animate-spin" />
      <span className="text-sm">{text}</span>
    </div>
  );
}

// Button Loading States
function ActionButtons() {
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <div className="flex gap-2">
      <Button
        loading={saving}
        onClick={async () => {
          setSaving(true);
          await saveData();
          setSaving(false);
        }}
      >
        {saving ? 'Saving...' : 'Save'}
      </Button>
      
      <Button
        variant="danger"
        loading={deleting}
        onClick={async () => {
          setDeleting(true);
          await deleteData();
          setDeleting(false);
        }}
      >
        {deleting ? 'Deleting...' : 'Delete'}
      </Button>
    </div>
  );
}
```

### Error Handling

Patterns for displaying and handling errors gracefully.

```tsx
import { Card, Button, Toast } from '@autobotz/ui';
import { AlertTriangle, RefreshCw } from 'lucide-react';

// Error Boundary Component
function ErrorFallback({ error, resetError }) {
  return (
    <Card className="max-w-md mx-auto mt-8">
      <Card.Content className="text-center py-8">
        <div className="w-16 h-16 bg-state-danger/10 rounded-full flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-8 h-8 text-state-danger" />
        </div>
        
        <h3 className="text-lg font-semibold text-brand-primary mb-2">
          Something went wrong
        </h3>
        
        <p className="text-brand-gray mb-6">
          We encountered an unexpected error. Please try again or contact support if the problem persists.
        </p>
        
        <div className="flex gap-2 justify-center">
          <Button variant="secondary" onClick={resetError} leftIcon={RefreshCw}>
            Try Again
          </Button>
          <Button onClick={() => window.location.href = '/support'}>
            Contact Support
          </Button>
        </div>
      </Card.Content>
    </Card>
  );
}

// Form Error Handling
function FormWithErrorHandling() {
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  const handleSubmit = async (formData) => {
    try {
      setErrors({});
      setSubmitError('');
      
      await submitForm(formData);
      
      // Success handling
      toast.success('Form submitted successfully!');
    } catch (error) {
      if (error.validationErrors) {
        setErrors(error.validationErrors);
      } else {
        setSubmitError(error.message || 'An unexpected error occurred');
      }
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {submitError && (
        <div className="mb-4 p-4 bg-state-danger/10 border border-state-danger/20 rounded-lg">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-state-danger" />
            <p className="text-state-danger font-medium">Error</p>
          </div>
          <p className="text-state-danger mt-1">{submitError}</p>
        </div>
      )}
      
      {/* Form fields with error states */}
      <Input
        label="Email"
        error={errors.email}
        // ... other props
      />
      
      <Button type="submit">Submit</Button>
    </form>
  );
}
```

## Interactive Patterns

### Confirmation Dialogs

Patterns for confirming destructive or important actions.

```tsx
import { Modal, Button } from '@autobotz/ui';
import { AlertTriangle } from 'lucide-react';

function ConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger'
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <Modal.Content className="max-w-md">
        <Modal.Header>
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-10 h-10 rounded-full flex items-center justify-center",
              variant === 'danger' && "bg-state-danger/10",
              variant === 'warn' && "bg-state-warn/10"
            )}>
              <AlertTriangle className={cn(
                "w-5 h-5",
                variant === 'danger' && "text-state-danger",
                variant === 'warn' && "text-state-warn"
              )} />
            </div>
            <Modal.Title>{title}</Modal.Title>
          </div>
        </Modal.Header>
        
        <Modal.Body>
          <p className="text-brand-gray">{description}</p>
        </Modal.Body>
        
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button variant={variant} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </Modal.Footer>
      </Modal.Content>
    </Modal>
  );
}

// Usage
function DeleteProjectButton({ project }) {
  const [showConfirm, setShowConfirm] = useState(false);

  const handleDelete = async () => {
    await deleteProject(project.id);
    setShowConfirm(false);
    // Handle success (redirect, toast, etc.)
  };

  return (
    <>
      <Button variant="danger" onClick={() => setShowConfirm(true)}>
        Delete Project
      </Button>
      
      <ConfirmationDialog
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleDelete}
        title="Delete Project"
        description={`Are you sure you want to delete "${project.name}"? This action cannot be undone and will permanently remove all project data.`}
        confirmLabel="Delete Project"
        variant="danger"
      />
    </>
  );
}
```

## Responsive Patterns

### Mobile-First Navigation

A pattern for responsive navigation that works across devices.

```tsx
import { useState } from 'react';
import { Button } from '@autobotz/ui';
import { Menu, X, Home, Users, Calendar, Settings } from 'lucide-react';

function ResponsiveNavigation() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navigationItems = [
    { icon: Home, label: 'Dashboard', href: '/' },
    { icon: Users, label: 'Projects', href: '/projects' },
    { icon: Calendar, label: 'Calendar', href: '/calendar' },
    { icon: Settings, label: 'Settings', href: '/settings' }
  ];

  return (
    <>
      {/* Desktop Navigation */}
      <nav className="hidden md:flex items-center space-x-8">
        {navigationItems.map(item => (
          <a
            key={item.label}
            href={item.href}
            className="flex items-center gap-2 text-brand-gray hover:text-brand-primary transition-colors"
          >
            <item.icon className="w-5 h-5" />
            {item.label}
          </a>
        ))}
      </nav>

      {/* Mobile Menu Button */}
      <Button
        variant="ghost"
        size="sm"
        className="md:hidden"
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        aria-label="Toggle menu"
      >
        {isMobileMenuOpen ? (
          <X className="w-5 h-5" />
        ) : (
          <Menu className="w-5 h-5" />
        )}
      </Button>

      {/* Mobile Navigation Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="fixed top-0 right-0 h-full w-64 bg-white shadow-lg">
            <div className="p-4">
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-lg font-semibold text-brand-primary">Menu</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>
              
              <nav className="space-y-2">
                {navigationItems.map(item => (
                  <a
                    key={item.label}
                    href={item.href}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-brand-gray hover:bg-brand-gray/10 hover:text-brand-primary transition-colors"
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    <item.icon className="w-5 h-5" />
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
```

### Responsive Grid Layouts

Patterns for responsive content grids that adapt to screen size.

```tsx
function ResponsiveGrid({ items }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {items.map(item => (
        <Card key={item.id} className="h-full">
          <Card.Content className="p-6">
            <h3 className="font-semibold text-brand-primary mb-2">{item.title}</h3>
            <p className="text-brand-gray text-sm">{item.description}</p>
          </Card.Content>
        </Card>
      ))}
    </div>
  );
}

// Responsive Dashboard Grid
function ResponsiveDashboard() {
  return (
    <div className="space-y-6">
      {/* Stats - Responsive columns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(stat => (
          <Card key={stat.id}>
            <Card.Content className="p-6">
              {/* Stat content */}
            </Card.Content>
          </Card>
        ))}
      </div>

      {/* Main content - Responsive layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main content - spans 2 columns on large screens */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <Card.Header>
              <Card.Title>Recent Activity</Card.Title>
            </Card.Header>
            <Card.Content>
              {/* Activity content */}
            </Card.Content>
          </Card>
        </div>

        {/* Sidebar - full width on mobile, 1 column on large screens */}
        <div className="space-y-6">
          <Card>
            <Card.Header>
              <Card.Title>Quick Actions</Card.Title>
            </Card.Header>
            <Card.Content>
              {/* Quick actions */}
            </Card.Content>
          </Card>
        </div>
      </div>
    </div>
  );
}
```

---

These patterns provide a solid foundation for building consistent, user-friendly interfaces with the AutoBotZ PM Design System. Remember to always consider accessibility, performance, and user experience when implementing these patterns.