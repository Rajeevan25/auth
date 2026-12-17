import React from 'react';
import { AdminConsoleLayout } from './AdminConsoleLayout';
import { TabbedPage, TabDefinition } from '../../components/common/TabbedPage';
import { AdminOrgSettingsPage } from './AdminOrgSettingsPage';
import { AdminUsersAccessPage } from './AdminUsersAccessPage';
import { AdminSecurityPage } from './AdminSecurityPage';
import { AdminConfigPage } from './AdminConfigPage';
import { AdminWorkflowsPage } from './AdminWorkflowsPage';
import { AdminIntegrationsPage } from './AdminIntegrationsPage';
import { AdminDataManagementPage } from './AdminDataManagementPage';
import { AdminMonitoringPage } from './AdminMonitoringPage';
import { useAuth } from '../../hooks/useAuth';

export type AdminTabbedGroup =
  | 'org'
  | 'access'
  | 'security'
  | 'config'
  | 'workflows'
  | 'data';

export const AdminTabbedSectionPage: React.FC<{ group: AdminTabbedGroup }> = ({
  group,
}) => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const configMap: Record<
    AdminTabbedGroup,
    { title: string; subtitle: string; defaultTab: string; tabs: TabDefinition[] }
  > = {
    org: {
      title: 'Company Setup',
      subtitle: 'Manage company legal profile, branch locations, and organization chart.',
      defaultTab: 'profile',
      tabs: [
        {
          key: 'profile',
          label: 'Company Profile',
          render: () => <AdminOrgSettingsPage section="profile" embedded />,
        },
        {
          key: 'branches',
          label: 'Branches & Locations',
          render: () => <AdminOrgSettingsPage section="branches" embedded />,
        },
        {
          key: 'chart',
          label: 'Organization Chart',
          render: () => <AdminOrgSettingsPage section="chart" embedded />,
        },
      ],
    },
    access: {
      title: 'Access & Sessions',
      subtitle: 'Invite users, manage user groups, review active login sessions, and resolve lockouts.',
      defaultTab: 'invites',
      tabs: [
        {
          key: 'invites',
          label: 'Invite Users',
          render: () => <AdminUsersAccessPage section="invites" embedded />,
        },
        {
          key: 'groups',
          label: 'User Groups',
          render: () => <AdminUsersAccessPage section="groups" embedded />,
        },
        {
          key: 'sessions',
          label: 'Login Sessions',
          render: () => <AdminUsersAccessPage section="sessions" embedded />,
        },
        {
          key: 'lockouts',
          label: 'Account Lockouts',
          render: () => <AdminUsersAccessPage section="lockouts" embedded />,
        },
        {
          key: 'roles',
          label: 'Roles & Permissions',
          render: () => <AdminUsersAccessPage section="roles" embedded />,
        },
      ],
    },
    security: {
      title: 'Security Policies',
      subtitle: 'Configure password & MFA policies, IP access rules, and review security events.',
      defaultTab: 'policies',
      tabs: [
        {
          key: 'policies',
          label: 'Password, MFA & Sessions',
          render: () => <AdminSecurityPage section="policies" embedded />,
        },
        {
          key: 'ip-rules',
          label: 'IP Restrictions',
          render: () => <AdminSecurityPage section="ip-rules" embedded />,
        },
        {
          key: 'events',
          label: 'Security Events',
          render: () => <AdminSecurityPage section="events" embedded />,
        },
      ],
    },
    config: {
      title: 'Company Configuration',
      subtitle: 'Regional settings, working days & holidays, notification templates, sequences, and custom fields.',
      defaultTab: 'general',
      tabs: [
        {
          key: 'general',
          label: 'Regional & General',
          render: () => <AdminConfigPage section="general" embedded />,
        },
        {
          key: 'working-days',
          label: 'Working Days & Holidays',
          render: () => <AdminConfigPage section="working-days" embedded />,
        },
        {
          key: 'notifications',
          label: 'Email & Notifications',
          render: () => <AdminConfigPage section="notifications" embedded />,
        },
        {
          key: 'sequences',
          label: 'Numbering Sequences',
          render: () => <AdminConfigPage section="sequences" embedded />,
        },
        {
          key: 'custom-fields',
          label: 'Custom Fields',
          render: () => <AdminConfigPage section="custom-fields" embedded />,
        },
      ],
    },
    workflows: {
      title: 'Workflows & Integrations',
      subtitle: 'Configure approval chains, delegation rules, API credentials, and outbound webhooks.',
      defaultTab: 'workflows',
      tabs: [
        {
          key: 'workflows',
          label: 'Approval Workflows',
          render: () => <AdminWorkflowsPage section="workflows" embedded />,
        },
        {
          key: 'delegation',
          label: 'Approval Delegation',
          render: () => <AdminWorkflowsPage section="delegation" embedded />,
        },
        {
          key: 'api-keys',
          label: 'API Credentials',
          render: () => <AdminIntegrationsPage section="api-keys" embedded />,
        },
        {
          key: 'webhooks',
          label: 'Webhooks & Logs',
          render: () => <AdminIntegrationsPage section="webhooks" embedded />,
        },
      ],
    },
    data: {
      title: isSuperAdmin ? 'Data Management' : 'Monitoring & Data',
      subtitle: isSuperAdmin
        ? 'Manage data import/export jobs, retention policies, and backups.'
        : 'Monitor application logs, background jobs, data import/export, and retention policies.',
      defaultTab: 'import-export',
      tabs: [
        {
          key: 'import-export',
          label: 'Import & Export',
          render: () => <AdminDataManagementPage section="import-export" embedded />,
        },
        {
          key: 'retention',
          label: 'Retention & Backups',
          render: () => <AdminDataManagementPage section="retention" embedded />,
        },
        ...(!isSuperAdmin
          ? [
              {
                key: 'logs',
                label: 'App & Error Logs',
                render: () => <AdminMonitoringPage section="logs" embedded />,
              },
              {
                key: 'jobs',
                label: 'Background Jobs',
                render: () => <AdminMonitoringPage section="jobs" embedded />,
              },
            ]
          : []),
      ],
    },
  };

  const current = configMap[group];

  return (
    <AdminConsoleLayout>
      <TabbedPage
        title={current.title}
        subtitle={current.subtitle}
        defaultTab={current.defaultTab}
        tabs={current.tabs}
      />
    </AdminConsoleLayout>
  );
};
