import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Settings, Trash2, Users, Calendar, FolderOpen, MoreHorizontal } from 'lucide-react';
import { CrudListPage, type ColumnDef } from './_templates';
import { Button, Modal, Input, Badge, EmptyState } from '../components/ui';
import { StableInput } from '../components/ui/StableInput';
import AppShell from '../components/layout/AppShell';
import { useApi } from '../hooks/useApi';
import { useMountGuard } from '../lib/dev/mountGuard';
import type { Project, Board } from '@autobotz-pm/types';

interface ProjectWithBoards extends Project {
  boards: Board[];
}

export const ProjectsPage: React.FC = () => {
  useMountGuard('ProjectsPage');
  const { apiCall } = useApi();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<ProjectWithBoards[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ProjectWithBoards | null>(null);
  const [deleteConfirmProject, setDeleteConfirmProject] = useState<ProjectWithBoards | null>(null);

  // Form states
  const [createForm, setCreateForm] = useState({
    name: '',
    description: ''
  });
  const [editForm, setEditForm] = useState({
    name: '',
    description: ''
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  // Load projects
  const loadProjects = async () => {
    try {
      setLoading(true);
      const response = await apiCall('/projects');
      setProjects(response.data || []);
    } catch (error) {
      console.error('Failed to load projects:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  // Filter projects based on search term
  const safeTerm = (typeof searchTerm === 'string' ? searchTerm : String(searchTerm ?? '')).toLowerCase();
  
  const filteredProjects = (Array.isArray(projects) ? projects : []).filter(p => {
    const name = (p?.name ?? '').toLowerCase();
    const desc = (p?.description ?? '').toLowerCase();
    return name.includes(safeTerm) || desc.includes(safeTerm);
  });

  // Define table columns
  const columns: ColumnDef[] = [
    {
      key: 'name',
      label: 'Project Name',
      sortable: true,
      render: (value, project) => (
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-brand-accent/10 rounded-lg flex items-center justify-center flex-shrink-0">
            <FolderOpen className="h-5 w-5 text-brand-accent" />
          </div>
          <div>
            <div className="font-medium text-brand-primary">{value}</div>
            {project.description && (
              <div className="text-sm text-brand-gray truncate max-w-xs">
                {project.description}
              </div>
            )}
          </div>
        </div>
      )
    },
    {
      key: 'boards',
      label: 'Boards',
      render: (value, project) => (
        <Badge variant="default">
          {project.boards?.length || 0} boards
        </Badge>
      )
    },
    {
      key: 'createdAt',
      label: 'Created',
      sortable: true,
      render: (value) => (
        <div className="flex items-center text-brand-gray">
          <Calendar className="h-4 w-4 mr-2" />
          {new Date(value).toLocaleDateString()}
        </div>
      )
    },
    {
      key: 'actions',
      label: '',
      render: (_, project) => (
        <div className="flex items-center space-x-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              openSettingsModal(project);
            }}
          >
            <Settings className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setDeleteConfirmProject(project);
            }}
          >
            <Trash2 className="h-4 w-4 text-state-danger" />
          </Button>
        </div>
      ),
      className: 'w-24'
    }
  ];

  // Create project
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});
    
    if (!createForm.name.trim()) {
      setFormErrors({ name: 'Project name is required' });
      return;
    }

    try {
      setSubmitting(true);
      const response = await apiCall('/projects', {
        method: 'POST',
        body: {
          name: createForm.name.trim(),
          description: createForm.description.trim() || undefined
        }
      });

      setProjects(prev => [...prev, { ...response, boards: [] }]);
      setCreateForm({ name: '', description: '' });
      setIsCreateModalOpen(false);
    } catch (error) {
      setFormErrors({ submit: error instanceof Error ? error.message : 'Failed to create project' });
    } finally {
      setSubmitting(false);
    }
  };

  // Update project
  const handleUpdateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    
    setFormErrors({});
    
    if (!editForm.name.trim()) {
      setFormErrors({ name: 'Project name is required' });
      return;
    }

    try {
      setSubmitting(true);
      const response = await apiCall(`/projects/${selectedProject.id}`, {
        method: 'PUT',
        body: {
          name: editForm.name.trim(),
          description: editForm.description.trim() || undefined
        }
      });

      setProjects(prev => prev.map(p => 
        p.id === selectedProject.id 
          ? { ...response, boards: p.boards }
          : p
      ));
      setIsSettingsModalOpen(false);
      setSelectedProject(null);
    } catch (error) {
      setFormErrors({ submit: error instanceof Error ? error.message : 'Failed to update project' });
    } finally {
      setSubmitting(false);
    }
  };

  // Delete project
  const handleDeleteProject = async () => {
    if (!deleteConfirmProject) return;

    try {
      setSubmitting(true);
      await apiCall(`/projects/${deleteConfirmProject.id}`, {
        method: 'DELETE'
      });

      setProjects(prev => prev.filter(p => p.id !== deleteConfirmProject.id));
      setDeleteConfirmProject(null);
    } catch (error) {
      console.error('Failed to delete project:', error);
      // You might want to show a toast notification here
    } finally {
      setSubmitting(false);
    }
  };

  // Open settings modal
  const openSettingsModal = (project: ProjectWithBoards) => {
    setSelectedProject(project);
    setEditForm({
      name: project.name,
      description: project.description || ''
    });
    setFormErrors({});
    setIsSettingsModalOpen(true);
  };

  // Navigate to project detail page
  const navigateToProject = (projectId: string) => {
    if (!projectId) return;
    navigate(`/projects/${projectId}`);
  };

  return (
    <AppShell>
      <CrudListPage
        title="Projects"
        subtitle="Manage your projects and track progress across teams"
        actions={
          <Button onClick={() => setIsCreateModalOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Project
          </Button>
        }
        filters={
          <div className="flex items-center space-x-4">
            <StableInput
              initial=""
              onValue={setSearchTerm}
              placeholder="Search projects... (⌘K)"
              className="w-80 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        }
        data={filteredProjects}
        columns={columns}
        loading={loading}
        onRowClick={(project) => navigate(`/projects/${project.id}`)}
        emptyState={{
          icon: FolderOpen,
          title: searchTerm ? 'No projects found' : 'No projects yet',
          description: searchTerm 
            ? 'Try adjusting your search terms or create a new project'
            : 'Create your first project to get started with AutoBotZ PM',
          action: (
            <Button onClick={() => setIsCreateModalOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Project
            </Button>
          )
        }}
      />

      {/* Create Project Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setCreateForm({ name: '', description: '' });
          setFormErrors({});
        }}
        title="Create New Project"
      >
        <form onSubmit={handleCreateProject} className="space-y-6">
          <Input
            label="Project Name"
            value={createForm.name}
            onChange={(value) => setCreateForm(prev => ({ ...prev, name: value }))}
            placeholder="Enter project name"
            error={formErrors.name}
            required
          />

          <Input
            label="Description"
            value={createForm.description}
            onChange={(value) => setCreateForm(prev => ({ ...prev, description: value }))}
            placeholder="Enter project description (optional)"
            error={formErrors.description}
          />

          {formErrors.submit && (
            <div className="p-4 bg-state-danger/10 border border-state-danger/20 rounded-lg">
              <p className="text-sm text-state-danger">{formErrors.submit}</p>
            </div>
          )}

          <div className="flex justify-end space-x-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsCreateModalOpen(false);
                setCreateForm({ name: '', description: '' });
                setFormErrors({});
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Project
            </Button>
          </div>
        </form>
      </Modal>

      {/* Project Settings Modal */}
      <Modal
        isOpen={isSettingsModalOpen}
        onClose={() => {
          setIsSettingsModalOpen(false);
          setSelectedProject(null);
          setFormErrors({});
        }}
        title="Project Settings"
      >
        <form onSubmit={handleUpdateProject} className="space-y-6">
          <Input
            label="Project Name"
            value={editForm.name}
            onChange={(value) => setEditForm(prev => ({ ...prev, name: value }))}
            placeholder="Enter project name"
            error={formErrors.name}
            required
          />

          <Input
            label="Description"
            value={editForm.description}
            onChange={(value) => setEditForm(prev => ({ ...prev, description: value }))}
            placeholder="Enter project description (optional)"
            error={formErrors.description}
          />

          {formErrors.submit && (
            <div className="p-4 bg-state-danger/10 border border-state-danger/20 rounded-lg">
              <p className="text-sm text-state-danger">{formErrors.submit}</p>
            </div>
          )}

          <div className="flex justify-end space-x-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setIsSettingsModalOpen(false);
                setSelectedProject(null);
                setFormErrors({});
              }}
            >
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteConfirmProject}
        onClose={() => setDeleteConfirmProject(null)}
        title="Delete Project"
      >
        <div className="text-center space-y-6">
          <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-state-danger/10">
            <Trash2 className="h-8 w-8 text-state-danger" />
          </div>
          
          <div>
            <h3 className="text-lg font-semibold text-brand-primary mb-2">
              Delete "{deleteConfirmProject?.name}"?
            </h3>
            <p className="text-brand-gray">
              This action cannot be undone. All boards and tasks in this project will be permanently deleted.
            </p>
          </div>
          
          <div className="flex justify-center space-x-3">
            <Button
              variant="secondary"
              onClick={() => setDeleteConfirmProject(null)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeleteProject}
              loading={submitting}
              className="bg-state-danger hover:bg-state-danger/90 text-white"
            >
              Delete Project
            </Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
};