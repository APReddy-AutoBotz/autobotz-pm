import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useApi } from '../hooks/useApi';
import { DataTable, DataTableColumn, Modal, Form, FormField, FormLabel, FormInput, FormSelect, FormCheckbox } from '@autobotz-pm/ui';
import { DashboardPage } from './_templates/DashboardPage';
import { Card, CardHeader, CardContent, Tabs, TabsList, TabsTrigger, TabsContent, Input, Select, Checkbox, ConfirmDialog, Button } from '../components/ui';
import { Users, Key, Settings, Plus, Trash2, Shield } from 'lucide-react';

interface Member {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'MEMBER' | 'VIEWER';
  createdAt: string;
  lastActive?: string;
}

interface ApiToken {
  id: string;
  name: string;
  permissions: string[];
  createdAt: string;
  lastUsed?: string;
  expiresAt?: string;
}

interface OrganizationSettings {
  name: string;
  allowMemberInvites: boolean;
  defaultRole: 'MEMBER' | 'VIEWER';
  maxMembers?: number;
}

interface InviteMemberForm {
  email: string;
  name: string;
  role: 'ADMIN' | 'MEMBER' | 'VIEWER';
}

interface CreateTokenForm {
  name: string;
  permissions: string[];
  expiresAt?: string;
}

const AVAILABLE_PERMISSIONS = [
  { value: 'read:tasks', label: 'Read Tasks', description: 'View tasks and their details' },
  { value: 'write:tasks', label: 'Write Tasks', description: 'Create, update, and delete tasks' },
  { value: 'read:projects', label: 'Read Projects', description: 'View projects and boards' },
  { value: 'write:projects', label: 'Write Projects', description: 'Create, update, and delete projects' },
  { value: 'read:organizations', label: 'Read Organization', description: 'View organization information' },
  { value: 'write:organizations', label: 'Write Organization', description: 'Update organization settings' },
  { value: 'read:comments', label: 'Read Comments', description: 'View task comments' },
  { value: 'write:comments', label: 'Write Comments', description: 'Create and manage comments' },
  { value: 'read:files', label: 'Read Files', description: 'Download file attachments' },
  { value: 'write:files', label: 'Write Files', description: 'Upload and manage files' },
  { value: 'read:reports', label: 'Read Reports', description: 'Access reporting data' },
];

export const AdminPage: React.FC = () => {
  const { user } = useAuth();
  const { apiCall } = useApi();
  
  const [activeTab, setActiveTab] = useState<'members' | 'tokens' | 'settings'>('members');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Members state
  const [members, setMembers] = useState<Member[]>([]);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState<InviteMemberForm>({
    email: '',
    name: '',
    role: 'MEMBER'
  });
  
  // API Tokens state
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [showTokenModal, setShowTokenModal] = useState(false);
  const [tokenForm, setTokenForm] = useState<CreateTokenForm>({
    name: '',
    permissions: [],
    expiresAt: ''
  });
  const [newTokenValue, setNewTokenValue] = useState<string | null>(null);
  
  // Organization settings state
  const [orgSettings, setOrgSettings] = useState<OrganizationSettings>({
    name: '',
    allowMemberInvites: false,
    defaultRole: 'MEMBER'
  });

  // Confirmation dialog state
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    variant?: 'danger' | 'warning' | 'default';
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  // Load data on component mount
  useEffect(() => {
    if (activeTab === 'members') {
      loadMembers();
    } else if (activeTab === 'tokens') {
      loadTokens();
    } else if (activeTab === 'settings') {
      loadOrgSettings();
    }
  }, [activeTab]);

  const loadMembers = async () => {
    try {
      setLoading(true);
      const response = await apiCall(`/organizations/${user?.orgId}/members`);
      setMembers(response.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load members');
    } finally {
      setLoading(false);
    }
  };

  const loadTokens = async () => {
    try {
      setLoading(true);
      const response = await apiCall('/admin/tokens');
      setTokens(response.data?.tokens || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load API tokens');
    } finally {
      setLoading(false);
    }
  };

  const loadOrgSettings = async () => {
    try {
      setLoading(true);
      const response = await apiCall(`/organizations/${user?.orgId}`);
      setOrgSettings({
        name: response.name || '',
        allowMemberInvites: response.settings?.allowMemberInvites || false,
        defaultRole: response.settings?.defaultRole || 'MEMBER',
        maxMembers: response.settings?.maxMembers
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load organization settings');
    } finally {
      setLoading(false);
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      await apiCall(`/organizations/${user?.orgId}/members`, {
        method: 'POST',
        body: inviteForm
      });
      setShowInviteModal(false);
      setInviteForm({ email: '', name: '', role: 'MEMBER' });
      loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to invite member');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateMemberRole = async (memberId: string, newRole: string) => {
    try {
      setLoading(true);
      await apiCall(`/organizations/${user?.orgId}/members/${memberId}`, {
        method: 'PUT',
        body: { role: newRole }
      });
      loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update member role');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveMember = (memberId: string) => {
    const member = members.find(m => m.id === memberId);
    setConfirmDialog({
      isOpen: true,
      title: 'Remove Member',
      message: `Are you sure you want to remove ${member?.name || 'this member'} from the organization? This action cannot be undone.`,
      variant: 'danger',
      onConfirm: async () => {
        try {
          setLoading(true);
          await apiCall(`/organizations/${user?.orgId}/members/${memberId}`, {
            method: 'DELETE'
          });
          loadMembers();
          setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to remove member');
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const handleCreateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      const response = await apiCall('/admin/tokens', {
        method: 'POST',
        body: {
          ...tokenForm,
          expiresAt: tokenForm.expiresAt ? new Date(tokenForm.expiresAt).toISOString() : undefined
        }
      });
      setNewTokenValue(response.data.token);
      setTokenForm({ name: '', permissions: [], expiresAt: '' });
      loadTokens();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create API token');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteToken = (tokenId: string) => {
    const token = tokens.find(t => t.id === tokenId);
    setConfirmDialog({
      isOpen: true,
      title: 'Delete API Token',
      message: `Are you sure you want to delete the "${token?.name || 'API token'}"? This action cannot be undone and will immediately revoke access for any applications using this token.`,
      variant: 'danger',
      onConfirm: async () => {
        try {
          setLoading(true);
          await apiCall(`/admin/tokens/${tokenId}`, {
            method: 'DELETE'
          });
          loadTokens();
          setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to delete API token');
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const handleUpdateOrgSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      await apiCall(`/organizations/${user?.orgId}/settings`, {
        method: 'PUT',
        body: {
          allowMemberInvites: orgSettings.allowMemberInvites,
          defaultRole: orgSettings.defaultRole,
          maxMembers: orgSettings.maxMembers
        }
      });
      // Also update organization name if changed
      await apiCall(`/organizations/${user?.orgId}`, {
        method: 'PUT',
        body: { name: orgSettings.name }
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update organization settings');
    } finally {
      setLoading(false);
    }
  };

  const memberColumns: DataTableColumn<Member>[] = [
    {
      key: 'name',
      title: 'Name',
      sortable: true,
      filterable: true,
    },
    {
      key: 'email',
      title: 'Email',
      sortable: true,
      filterable: true,
    },
    {
      key: 'role',
      title: 'Role',
      sortable: true,
      render: (role: string, member: Member) => (
        <Select
          value={role}
          onChange={(e) => handleUpdateMemberRole(member.id, e.currentTarget.value)}
          disabled={member.id === user?.id}
          className="text-sm"
        >
          <option value="ADMIN">Admin</option>
          <option value="MEMBER">Member</option>
          <option value="VIEWER">Viewer</option>
        </Select>
      ),
    },
    {
      key: 'createdAt',
      title: 'Joined',
      sortable: true,
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (_, member: Member) => (
        <div className="flex space-x-2">
          {member.id !== user?.id && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleRemoveMember(member.id)}
              className="text-red-600 hover:text-red-800"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const tokenColumns: DataTableColumn<ApiToken>[] = [
    {
      key: 'name',
      title: 'Name',
      sortable: true,
      filterable: true,
    },
    {
      key: 'permissions',
      title: 'Permissions',
      render: (permissions: string[]) => (
        <div className="text-sm">
          {permissions.length} permission{permissions.length !== 1 ? 's' : ''}
        </div>
      ),
    },
    {
      key: 'createdAt',
      title: 'Created',
      sortable: true,
      render: (date: string) => new Date(date).toLocaleDateString(),
    },
    {
      key: 'lastUsed',
      title: 'Last Used',
      render: (date?: string) => date ? new Date(date).toLocaleDateString() : 'Never',
    },
    {
      key: 'expiresAt',
      title: 'Expires',
      render: (date?: string) => date ? new Date(date).toLocaleDateString() : 'Never',
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (_, token: ApiToken) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => handleDeleteToken(token.id)}
          className="text-red-600 hover:text-red-800"
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      ),
    },
  ];

  if (user?.role !== 'ADMIN') {
    return (
      <DashboardPage
        title="Administration"
        subtitle="Access denied"
        breadcrumbs={[{ label: 'Administration' }]}
        fullWidth={
          <Card variant="elevated">
            <CardContent className="p-12 text-center">
              <Shield className="mx-auto h-12 w-12 text-brand-gray/60 mb-4" />
              <h3 className="text-lg font-semibold text-brand-primary mb-2">Access Denied</h3>
              <p className="text-brand-gray">
                You need administrator privileges to access this page.
              </p>
            </CardContent>
          </Card>
        }
      />
    );
  }

  // Prepare breadcrumbs
  const breadcrumbs = [
    { label: 'Administration', href: '/app/admin' }
  ];

  // Prepare actions
  const actions = (
    <div className="flex items-center gap-2">
      {activeTab === 'members' && (
        <Button onClick={() => setShowInviteModal(true)} leftIcon={Plus}>
          Invite Member
        </Button>
      )}
      {activeTab === 'tokens' && (
        <Button onClick={() => setShowTokenModal(true)} leftIcon={Plus}>
          Create Token
        </Button>
      )}
    </div>
  );

  // Prepare full width content
  const fullWidth = (
    <>
      {/* Error Display */}
      {error && (
        <Card variant="elevated" className="border-state-danger/20 bg-state-danger/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="text-sm text-state-danger">{error}</div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setError(null)}
                className="text-state-danger hover:text-state-danger"
              >
                Dismiss
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Admin Tabs */}
      <Card variant="elevated">
        <CardContent className="p-0">
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)}>
            <TabsList className="w-full">
              <TabsTrigger value="members" className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                Members
              </TabsTrigger>
              <TabsTrigger value="tokens" className="flex items-center gap-2">
                <Key className="w-4 h-4" />
                API Tokens
              </TabsTrigger>
              <TabsTrigger value="settings" className="flex items-center gap-2">
                <Settings className="w-4 h-4" />
                Settings
              </TabsTrigger>
            </TabsList>

            <div className="p-6">
              <TabsContent value="members">
                <Card variant="elevated">
                  <CardHeader>
                    <h3 className="text-lg font-semibold text-brand-primary">Organization Members</h3>
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      data={members}
                      columns={memberColumns}
                      loading={loading}
                      emptyMessage="No members found"
                    />
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="tokens">
                <Card variant="elevated">
                  <CardHeader>
                    <h3 className="text-lg font-semibold text-brand-primary">API Tokens</h3>
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      data={tokens}
                      columns={tokenColumns}
                      loading={loading}
                      emptyMessage="No API tokens found"
                    />
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="settings">
                <Card variant="elevated">
                  <CardHeader>
                    <h3 className="text-lg font-semibold text-brand-primary">Organization Settings</h3>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleUpdateOrgSettings} className="space-y-6">
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-brand-gray mb-2">
                            Organization Name *
                          </label>
                          <Input
                            value={orgSettings.name ?? ''}
                            onChange={(e) => setOrgSettings(prev => ({ ...prev, name: e.currentTarget.value }))}
                            required
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-brand-gray mb-2">
                            Default Role for New Members
                          </label>
                          <Select
                            value={orgSettings.defaultRole ?? ''}
                            onChange={(e) => setOrgSettings(prev => ({ ...prev, defaultRole: e.currentTarget.value as 'MEMBER' | 'VIEWER' }))}
                          >
                            <option value="MEMBER">Member</option>
                            <option value="VIEWER">Viewer</option>
                          </Select>
                        </div>

                        <div className="flex items-center space-x-3">
                          <Checkbox
                            checked={orgSettings.allowMemberInvites}
                            onChange={(e) => setOrgSettings(prev => ({ ...prev, allowMemberInvites: e.target.checked }))}
                          />
                          <label className="text-sm font-medium text-brand-gray">
                            Allow members to invite other members
                          </label>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-brand-gray mb-2">
                            Maximum Members (optional)
                          </label>
                          <Input
                            type="number"
                            value={orgSettings.maxMembers || ''}
                            onChange={(e) => setOrgSettings(prev => ({ ...prev, maxMembers: e.currentTarget.value ? parseInt(e.currentTarget.value) : undefined }))}
                            min="1"
                          />
                        </div>
                      </div>

                      {/* Sticky Save Bar */}
                      <div className="sticky bottom-0 bg-white border-t border-brand-gray/20 p-4 -mx-6 -mb-6">
                        <div className="flex justify-end">
                          <Button type="submit" disabled={loading}>
                            {loading ? 'Saving...' : 'Save Settings'}
                          </Button>
                        </div>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              </TabsContent>
            </div>
          </Tabs>
        </CardContent>
      </Card>
    </>
  );

  return (
    <DashboardPage
      title="Administration"
      subtitle="Manage your organization's members, API tokens, and settings"
      breadcrumbs={breadcrumbs}
      actions={actions}
      fullWidth={fullWidth}
      loading={loading}
    >
      {/* Modals */}

      {/* Invite Member Modal */}
      <Modal
        isOpen={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        title="Invite New Member"
      >
        <Form onSubmit={handleInviteMember}>
          <FormField>
            <FormLabel required>Email</FormLabel>
            <FormInput
              type="email"
              value={inviteForm.email ?? ''}
              onChange={(e) => setInviteForm(prev => ({ ...prev, email: e.currentTarget.value }))}
              required
            />
          </FormField>

          <FormField>
            <FormLabel required>Name</FormLabel>
            <FormInput
              value={inviteForm.name ?? ''}
              onChange={(e) => setInviteForm(prev => ({ ...prev, name: e.currentTarget.value }))}
              required
            />
          </FormField>

          <FormField>
            <FormLabel>Role</FormLabel>
            <FormSelect
              value={inviteForm.role ?? ''}
              onChange={(e) => setInviteForm(prev => ({ ...prev, role: e.currentTarget.value as 'ADMIN' | 'MEMBER' | 'VIEWER' }))}
            >
              <option value="VIEWER">Viewer</option>
              <option value="MEMBER">Member</option>
              <option value="ADMIN">Admin</option>
            </FormSelect>
          </FormField>

          <div className="flex justify-end space-x-3 mt-6">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowInviteModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Inviting...' : 'Send Invitation'}
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Create API Token Modal */}
      <Modal
        isOpen={showTokenModal}
        onClose={() => {
          setShowTokenModal(false);
          setNewTokenValue(null);
        }}
        title="Create API Token"
        size="lg"
      >
        {newTokenValue ? (
          <div>
            <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-md">
              <h3 className="text-sm font-medium text-green-800 mb-2">Token Created Successfully</h3>
              <p className="text-sm text-green-700 mb-3">
                Please copy this token now. You won't be able to see it again.
              </p>
              <div className="bg-white p-3 border rounded font-mono text-sm break-all">
                {newTokenValue}
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={() => {
                setShowTokenModal(false);
                setNewTokenValue(null);
              }}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <Form onSubmit={handleCreateToken}>
            <FormField>
              <FormLabel required>Token Name</FormLabel>
              <FormInput
                value={tokenForm.name ?? ''}
                onChange={(e) => setTokenForm(prev => ({ ...prev, name: e.currentTarget.value }))}
                placeholder="e.g., Mobile App, Integration Service"
                required
              />
            </FormField>

            <FormField>
              <FormLabel>Expiration Date (optional)</FormLabel>
              <FormInput
                type="datetime-local"
                value={tokenForm.expiresAt ?? ''}
                onChange={(e) => setTokenForm(prev => ({ ...prev, expiresAt: e.currentTarget.value }))}
              />
            </FormField>

            <FormField>
              <FormLabel required>Permissions</FormLabel>
              <div className="space-y-2 max-h-64 overflow-y-auto border border-gray-200 rounded p-3">
                {AVAILABLE_PERMISSIONS.map(permission => (
                  <div key={`permission-${permission.value}`} className="flex items-start space-x-3">
                    <FormCheckbox
                      label=""
                      checked={tokenForm.permissions.includes(permission.value)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setTokenForm(prev => ({
                            ...prev,
                            permissions: [...prev.permissions, permission.value]
                          }));
                        } else {
                          setTokenForm(prev => ({
                            ...prev,
                            permissions: prev.permissions.filter(p => p !== permission.value)
                          }));
                        }
                      }}
                    />
                    <div className="flex-1">
                      <div className="text-sm font-medium text-gray-900">{permission.label}</div>
                      <div className="text-xs text-gray-500">{permission.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            </FormField>

            <div className="flex justify-end space-x-3 mt-6">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowTokenModal(false)}
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={loading || tokenForm.permissions.length === 0}
              >
                {loading ? 'Creating...' : 'Create Token'}
              </Button>
            </div>
          </Form>
        )}
      </Modal>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        onClose={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmDialog.onConfirm}
        title={confirmDialog.title}
        message={confirmDialog.message}
        variant={confirmDialog.variant}
        loading={loading}
      />
    </DashboardPage>
  );
};