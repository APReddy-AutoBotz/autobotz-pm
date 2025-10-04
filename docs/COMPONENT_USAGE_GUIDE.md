# Component Usage Guide

> **Comprehensive guide to using AutoBotZ PM Design System components effectively**

## Overview

This guide provides detailed examples and best practices for using components from the AutoBotZ PM Design System. Each component includes usage patterns, accessibility considerations, and common implementation scenarios.

## Core Components

### Button Component

The Button component is the primary interactive element for user actions.

#### Basic Usage

```tsx
import { Button } from '@/components/ui/Button';
import { Plus, Download, Trash2 } from 'lucide-react';

// Primary action button
<Button variant="primary">
  Save Changes
</Button>

// Secondary action button
<Button variant="secondary">
  Cancel
</Button>

// Subtle action button
<Button variant="ghost">
  Learn More
</Button>

// Destructive action button
<Button variant="danger">
  Delete Project
</Button>
```

#### With Icons

```tsx
// Left icon
<Button leftIcon={Plus} variant="primary">
  Add Project
</Button>

// Right icon
<Button rightIcon={Download} variant="secondary">
  Export Data
</Button>

// Icon only (requires aria-label)
<Button aria-label="Delete item">
  <Trash2 className="w-4 h-4" />
</Button>
```

#### Loading States

```tsx
const [isLoading, setIsLoading] = useState(false);

<Button 
  loading={isLoading}
  onClick={async () => {
    setIsLoading(true);
    await saveData();
    setIsLoading(false);
  }}
>
  Save Changes
</Button>
```

#### Size Variants

```tsx
// Small button (32px height)
<Button size="sm">Small Action</Button>

// Medium button (40px height) - default
<Button size="md">Medium Action</Button>

// Large button (48px height)
<Button size="lg">Large Action</Button>
```

#### Accessibility Best Practices

```tsx
// Provide descriptive labels
<Button aria-label="Delete project: My Project Name">
  <Trash2 className="w-4 h-4" />
</Button>

// Use aria-describedby for additional context
<Button 
  aria-describedby="delete-help"
  variant="danger"
>
  Delete
</Button>
<div id="delete-help" className="sr-only">
  This action cannot be undone
</div>

// Indicate pressed state for toggle buttons
<Button 
  aria-pressed={isActive}
  onClick={() => setIsActive(!isActive)}
>
  {isActive ? 'Active' : 'Inactive'}
</Button>
```

### Input Component

Form inputs with built-in validation and accessibility features.

#### Basic Usage

```tsx
import { Input } from '@/components/ui/Input';
import { Search, Eye, EyeOff } from 'lucide-react';

// Basic text input
<Input
  label="Project Name"
  placeholder="Enter project name"
  required
/>

// Email input with validation
<Input
  label="Email Address"
  type="email"
  placeholder="user@example.com"
  helperText="We'll use this for notifications"
  required
/>

// Password input with toggle
<Input
  label="Password"
  type="password"
  placeholder="Enter your password"
  helperText="Must be at least 8 characters"
  required
/>
```

#### With Icons

```tsx
// Left icon
<Input
  label="Search Projects"
  leftIcon={Search}
  placeholder="Type to search..."
/>

// Right icon (custom implementation)
<Input
  label="Website URL"
  rightIcon={ExternalLink}
  placeholder="https://example.com"
/>
```

#### Validation States

```tsx
const [email, setEmail] = useState('');
const [error, setError] = useState('');

// Error state
<Input
  label="Email Address"
  type="email"
  value={email}
  onChange={(e) => setEmail(e.target.value)}
  error={error}
  helperText="Please enter a valid email address"
/>

// Success state (custom implementation)
<Input
  label="Username"
  value={username}
  onChange={(e) => setUsername(e.target.value)}
  className={isValid ? 'border-state-success' : ''}
  helperText={isValid ? 'Username is available' : 'Check availability'}
/>
```

#### Accessibility Features

```tsx
// Proper labeling and description
<Input
  label="Project Budget"
  type="number"
  aria-describedby="budget-help"
  required
/>
<div id="budget-help">
  Enter the total project budget in USD
</div>

// Error announcement for screen readers
<Input
  label="Email"
  type="email"
  error={error}
  aria-invalid={!!error}
  aria-describedby={error ? 'email-error' : undefined}
/>
{error && (
  <div id="email-error" role="alert" className="text-state-danger text-sm mt-1">
    {error}
  </div>
)}
```

### Card Component

Container component for grouping related content with consistent styling.

#### Basic Structure

```tsx
import { Card } from '@/components/ui/Card';

<Card>
  <Card.Header>
    <Card.Title>Project Overview</Card.Title>
    <Card.Description>
      Track progress and key metrics for your project
    </Card.Description>
  </Card.Header>
  <Card.Content>
    <div className="space-y-4">
      <div className="flex justify-between">
        <span>Progress</span>
        <span>75%</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div className="bg-brand-accent h-2 rounded-full w-3/4"></div>
      </div>
    </div>
  </Card.Content>
  <Card.Footer>
    <Button variant="secondary">View Details</Button>
    <Button>Edit Project</Button>
  </Card.Footer>
</Card>
```

#### Interactive Cards

```tsx
// Clickable card
<Card 
  className="cursor-pointer hover:shadow-elev-2 transition-shadow"
  onClick={() => navigate(`/projects/${project.id}`)}
>
  <Card.Header>
    <Card.Title>{project.name}</Card.Title>
    <Badge variant={project.status}>{project.status}</Badge>
  </Card.Header>
  <Card.Content>
    <p className="text-sm text-brand-gray">
      {project.description}
    </p>
  </Card.Content>
</Card>

// Card with actions
<Card>
  <Card.Header>
    <div className="flex items-center justify-between">
      <Card.Title>Team Members</Card.Title>
      <Button size="sm" leftIcon={Plus}>
        Add Member
      </Button>
    </div>
  </Card.Header>
  <Card.Content>
    <div className="space-y-2">
      {members.map(member => (
        <div key={member.id} className="flex items-center gap-3">
          <Avatar src={member.avatar} name={member.name} />
          <span>{member.name}</span>
          <Badge>{member.role}</Badge>
        </div>
      ))}
    </div>
  </Card.Content>
</Card>
```

### Modal Component

Overlay component for focused interactions and confirmations.

#### Basic Modal

```tsx
import { Modal } from '@/components/ui/Modal';

const [isOpen, setIsOpen] = useState(false);

<Modal open={isOpen} onOpenChange={setIsOpen}>
  <Modal.Content>
    <Modal.Header>
      <Modal.Title>Create New Project</Modal.Title>
      <Modal.Description>
        Set up a new project to start organizing your work
      </Modal.Description>
    </Modal.Header>
    <Modal.Body>
      <form className="space-y-4">
        <Input
          label="Project Name"
          placeholder="Enter project name"
          autoFocus
          required
        />
        <Input
          label="Description"
          placeholder="Brief project description"
        />
        <Select
          label="Team"
          placeholder="Select a team"
          options={teams}
        />
      </form>
    </Modal.Body>
    <Modal.Footer>
      <Button 
        variant="secondary" 
        onClick={() => setIsOpen(false)}
      >
        Cancel
      </Button>
      <Button onClick={handleCreateProject}>
        Create Project
      </Button>
    </Modal.Footer>
  </Modal.Content>
</Modal>
```

#### Confirmation Modal

```tsx
const ConfirmDeleteModal = ({ isOpen, onClose, onConfirm, projectName }) => (
  <Modal open={isOpen} onOpenChange={onClose}>
    <Modal.Content>
      <Modal.Header>
        <Modal.Title>Delete Project</Modal.Title>
        <Modal.Description>
          Are you sure you want to delete "{projectName}"? This action cannot be undone.
        </Modal.Description>
      </Modal.Header>
      <Modal.Body>
        <div className="bg-state-danger/10 border border-state-danger/20 rounded-lg p-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-state-danger" />
            <div>
              <p className="font-medium text-state-danger">
                This will permanently delete the project
              </p>
              <p className="text-sm text-brand-gray mt-1">
                All tasks, files, and project data will be lost
              </p>
            </div>
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="danger" onClick={onConfirm}>
          Delete Project
        </Button>
      </Modal.Footer>
    </Modal.Content>
  </Modal>
);
```

#### Form Modal with Validation

```tsx
const EditProjectModal = ({ project, isOpen, onClose, onSave }) => {
  const [formData, setFormData] = useState(project);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      await onSave(formData);
      onClose();
    } catch (error) {
      setErrors(error.fieldErrors);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal open={isOpen} onOpenChange={onClose}>
      <Modal.Content>
        <Modal.Header>
          <Modal.Title>Edit Project</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Project Name"
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              error={errors.name}
              required
            />
            <Input
              label="Description"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              error={errors.description}
            />
          </form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit}
            loading={isSubmitting}
          >
            Save Changes
          </Button>
        </Modal.Footer>
      </Modal.Content>
    </Modal>
  );
};
```

### Table Component

Data display component with sorting, filtering, and pagination.

#### Basic Table

```tsx
import { Table } from '@/components/ui/Table';

const columns = [
  {
    key: 'name',
    header: 'Project Name',
    render: (project) => (
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 bg-brand-accent/10 rounded-lg flex items-center justify-center">
          <Folder className="w-4 h-4 text-brand-accent" />
        </div>
        <div>
          <div className="font-medium">{project.name}</div>
          <div className="text-sm text-brand-gray">{project.description}</div>
        </div>
      </div>
    )
  },
  {
    key: 'status',
    header: 'Status',
    render: (project) => (
      <Badge variant={project.status.toLowerCase()}>
        {project.status}
      </Badge>
    )
  },
  {
    key: 'team',
    header: 'Team',
    render: (project) => (
      <div className="flex -space-x-2">
        {project.team.slice(0, 3).map(member => (
          <Avatar 
            key={member.id}
            src={member.avatar}
            name={member.name}
            size="sm"
            className="border-2 border-white"
          />
        ))}
        {project.team.length > 3 && (
          <div className="w-8 h-8 bg-brand-gray/10 rounded-full flex items-center justify-center text-xs font-medium">
            +{project.team.length - 3}
          </div>
        )}
      </div>
    )
  },
  {
    key: 'actions',
    header: 'Actions',
    render: (project) => (
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost">
          Edit
        </Button>
        <Button size="sm" variant="ghost">
          Delete
        </Button>
      </div>
    )
  }
];

<Table
  data={projects}
  columns={columns}
  keyExtractor={(project) => project.id}
/>
```

#### Table with Sorting and Filtering

```tsx
const ProjectTable = ({ projects }) => {
  const [sortConfig, setSortConfig] = useState({ key: 'name', direction: 'asc' });
  const [filterText, setFilterText] = useState('');

  const filteredProjects = projects.filter(project =>
    project.name.toLowerCase().includes(filterText.toLowerCase())
  );

  const sortedProjects = [...filteredProjects].sort((a, b) => {
    if (sortConfig.direction === 'asc') {
      return a[sortConfig.key] > b[sortConfig.key] ? 1 : -1;
    }
    return a[sortConfig.key] < b[sortConfig.key] ? 1 : -1;
  });

  const handleSort = (key) => {
    setSortConfig({
      key,
      direction: sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc'
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Input
          leftIcon={Search}
          placeholder="Search projects..."
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          className="max-w-sm"
        />
        <Button leftIcon={Plus}>
          New Project
        </Button>
      </div>
      
      <Table
        data={sortedProjects}
        columns={columns.map(col => ({
          ...col,
          sortable: ['name', 'status'].includes(col.key),
          onSort: () => handleSort(col.key),
          sortDirection: sortConfig.key === col.key ? sortConfig.direction : undefined
        }))}
        emptyState={
          <EmptyState
            icon={Folder}
            title="No projects found"
            description="Create your first project to get started"
            action={<Button>Create Project</Button>}
          />
        }
      />
    </div>
  );
};
```

### Toast Component

Feedback component for displaying temporary messages.

#### Basic Usage

```tsx
import { toast } from '@/components/ui/Toast';

// Success message
const handleSave = async () => {
  try {
    await saveProject();
    toast.success('Project saved successfully');
  } catch (error) {
    toast.error('Failed to save project');
  }
};

// Different toast types
toast.info('New feature available');
toast.warning('Your session will expire soon');
toast.error('Something went wrong');
toast.success('Changes saved');
```

#### Custom Toast Content

```tsx
// Toast with action
toast.success('Project created', {
  action: {
    label: 'View',
    onClick: () => navigate(`/projects/${project.id}`)
  }
});

// Toast with custom duration
toast.info('Processing your request...', {
  duration: 10000 // 10 seconds
});

// Persistent toast (manual dismiss)
toast.error('Critical error occurred', {
  duration: Infinity,
  action: {
    label: 'Retry',
    onClick: handleRetry
  }
});
```

## Layout Components

### PageHeader Component

Standardized page headers with consistent structure.

#### Basic Usage

```tsx
import { PageHeader } from '@/components/ui/PageHeader';

<PageHeader
  title="Project Dashboard"
  subtitle="Monitor progress and team activity"
/>
```

#### With Breadcrumbs and Actions

```tsx
<PageHeader
  title="Project Settings"
  subtitle="Configure project preferences and permissions"
  breadcrumbs={[
    { label: 'Projects', href: '/projects' },
    { label: 'My Project', href: '/projects/123' },
    { label: 'Settings' }
  ]}
  actions={
    <div className="flex items-center gap-3">
      <Button variant="secondary">
        Reset to Defaults
      </Button>
      <Button>
        Save Changes
      </Button>
    </div>
  }
/>
```

#### With Custom Content

```tsx
<PageHeader
  title="Analytics Dashboard"
  subtitle="Performance insights and metrics"
  actions={
    <div className="flex items-center gap-3">
      <Select
        placeholder="Last 30 days"
        options={dateRangeOptions}
        value={selectedRange}
        onChange={setSelectedRange}
      />
      <Button leftIcon={Download}>
        Export Report
      </Button>
    </div>
  }
>
  {/* Custom content below header */}
  <div className="flex items-center gap-4 mt-4">
    <Badge variant="success">
      All systems operational
    </Badge>
    <span className="text-sm text-brand-gray">
      Last updated: {lastUpdated}
    </span>
  </div>
</PageHeader>
```

### AppShell Component

Main application layout with navigation and content areas.

#### Basic Layout

```tsx
import { AppShell } from '@/components/layout/AppShell';

<AppShell>
  <AppShell.Navigation>
    <nav className="space-y-2">
      <NavItem href="/dashboard" icon={Home}>
        Dashboard
      </NavItem>
      <NavItem href="/projects" icon={Folder}>
        Projects
      </NavItem>
      <NavItem href="/teams" icon={Users}>
        Teams
      </NavItem>
    </nav>
  </AppShell.Navigation>
  
  <AppShell.Main>
    <PageHeader
      title="Dashboard"
      subtitle="Welcome back to your workspace"
    />
    <div className="p-6">
      {/* Page content */}
    </div>
  </AppShell.Main>
</AppShell>
```

#### With User Menu and Search

```tsx
<AppShell>
  <AppShell.Header>
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <Logo />
        <Input
          leftIcon={Search}
          placeholder="Search..."
          className="w-64"
        />
      </div>
      <UserMenu user={currentUser} />
    </div>
  </AppShell.Header>
  
  <AppShell.Navigation>
    {/* Navigation items */}
  </AppShell.Navigation>
  
  <AppShell.Main>
    {/* Page content */}
  </AppShell.Main>
</AppShell>
```

## Form Patterns

### Form Layout and Validation

```tsx
const ProjectForm = ({ project, onSubmit }) => {
  const [formData, setFormData] = useState(project || {});
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrors({});

    try {
      await onSubmit(formData);
    } catch (error) {
      setErrors(error.fieldErrors || {});
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic Information Section */}
      <Card>
        <Card.Header>
          <Card.Title>Basic Information</Card.Title>
          <Card.Description>
            Provide the essential details for your project
          </Card.Description>
        </Card.Header>
        <Card.Content className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Project Name"
              value={formData.name || ''}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              error={errors.name}
              required
            />
            <Select
              label="Project Type"
              value={formData.type || ''}
              onChange={(value) => setFormData({...formData, type: value})}
              options={projectTypes}
              error={errors.type}
              required
            />
          </div>
          
          <Textarea
            label="Description"
            value={formData.description || ''}
            onChange={(e) => setFormData({...formData, description: e.target.value})}
            error={errors.description}
            helperText="Provide a brief overview of the project goals and scope"
            rows={3}
          />
        </Card.Content>
      </Card>

      {/* Team and Permissions Section */}
      <Card>
        <Card.Header>
          <Card.Title>Team and Permissions</Card.Title>
          <Card.Description>
            Configure team access and project permissions
          </Card.Description>
        </Card.Header>
        <Card.Content className="space-y-4">
          <Select
            label="Project Owner"
            value={formData.ownerId || ''}
            onChange={(value) => setFormData({...formData, ownerId: value})}
            options={teamMembers}
            error={errors.ownerId}
            required
          />
          
          <div>
            <label className="block text-sm font-medium text-brand-primary mb-2">
              Team Members
            </label>
            <MultiSelect
              value={formData.teamIds || []}
              onChange={(value) => setFormData({...formData, teamIds: value})}
              options={teamMembers}
              placeholder="Select team members"
              error={errors.teamIds}
            />
          </div>
          
          <Checkbox
            checked={formData.isPublic || false}
            onChange={(checked) => setFormData({...formData, isPublic: checked})}
            label="Make project publicly visible"
            helperText="Public projects can be viewed by all organization members"
          />
        </Card.Content>
      </Card>

      {/* Form Actions */}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary">
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {project ? 'Update Project' : 'Create Project'}
        </Button>
      </div>
    </form>
  );
};
```

## Common Patterns

### Loading States

```tsx
// Skeleton loading
const ProjectCard = ({ project, isLoading }) => {
  if (isLoading) {
    return (
      <Card>
        <Card.Header>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-32 mt-2" />
        </Card.Header>
        <Card.Content>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4 mt-2" />
        </Card.Content>
      </Card>
    );
  }

  return (
    <Card>
      <Card.Header>
        <Card.Title>{project.name}</Card.Title>
        <Badge>{project.status}</Badge>
      </Card.Header>
      <Card.Content>
        <p>{project.description}</p>
      </Card.Content>
    </Card>
  );
};

// Loading button states
<Button loading={isSubmitting}>
  {isSubmitting ? 'Saving...' : 'Save Changes'}
</Button>
```

### Error States

```tsx
// Error boundary
const ErrorFallback = ({ error, resetError }) => (
  <Card className="max-w-md mx-auto mt-8">
    <Card.Header>
      <Card.Title className="text-state-danger">
        Something went wrong
      </Card.Title>
    </Card.Header>
    <Card.Content>
      <p className="text-brand-gray mb-4">
        {error.message || 'An unexpected error occurred'}
      </p>
      <Button onClick={resetError}>
        Try Again
      </Button>
    </Card.Content>
  </Card>
);

// Form field errors
<Input
  label="Email"
  type="email"
  value={email}
  onChange={(e) => setEmail(e.target.value)}
  error={errors.email}
  aria-invalid={!!errors.email}
/>
```

### Empty States

```tsx
// List empty state
const ProjectList = ({ projects, isLoading }) => {
  if (isLoading) {
    return <ProjectListSkeleton />;
  }

  if (projects.length === 0) {
    return (
      <EmptyState
        icon={Folder}
        title="No projects yet"
        description="Create your first project to start organizing your work"
        action={
          <Button leftIcon={Plus}>
            Create Project
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {projects.map(project => (
        <ProjectCard key={project.id} project={project} />
      ))}
    </div>
  );
};
```

---

## Best Practices Summary

### Component Composition
- Build complex interfaces by composing simple components
- Use consistent spacing and layout patterns
- Follow the established visual hierarchy

### Accessibility
- Always provide proper labels and descriptions
- Ensure keyboard navigation works correctly
- Test with screen readers
- Maintain proper color contrast

### Performance
- Use loading states for better perceived performance
- Implement proper error boundaries
- Optimize re-renders with React.memo when needed

### Consistency
- Use design tokens exclusively
- Follow established patterns and conventions
- Maintain consistent spacing and typography

---

**Version**: 2.0.0  
**Last Updated**: December 2024  
**Maintained by**: AutoBotZ Design System Team