import React from 'react';
import {
  Activity,
  Archive,
  Building2,
  CalendarDays,
  ClipboardList,
  Cpu,
  Database,
  FileSliders,
  GitBranch,
  GitMerge,
  Globe,
  Hash,
  Key,
  KeyRound,
  LayoutDashboard,
  ListPlus,
  Lock,
  Mail,
  MailPlus,
  MapPin,
  Network,
  Plug,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Terminal,
  UserCheck,
  Users,
  UsersRound,
  Webhook,
} from 'lucide-react';
import { ConsoleNavGroup, ConsoleShell } from '../../components/layout/ConsoleShell';

export const ADMIN_CONSOLE_GROUPS: ConsoleNavGroup[] = [
  {
    id: 'dashboard',
    title: 'Admin Dashboard',
    icon: LayoutDashboard,
    items: [
      { label: 'Overview', to: '/admin/dashboard', icon: LayoutDashboard },
    ],
  },
  {
    id: 'organization',
    title: 'Organization Settings',
    icon: Building2,
    items: [
      { label: 'Company Profile', to: '/admin/org/profile', icon: Building2 },
      { label: 'Branches & Locations', to: '/admin/org/branches', icon: MapPin },
      { label: 'Organization Chart', to: '/admin/org/chart', icon: GitBranch },
      { label: 'Departments', to: '/departments', icon: Building2 },
      { label: 'Designations', to: '/designations', icon: ShieldCheck },
      { label: 'Teams', to: '/teams', icon: UsersRound },
    ],
  },
  {
    id: 'users-access',
    title: 'User & Access',
    icon: Users,
    items: [
      { label: 'User Accounts', to: '/users', icon: Users },
      { label: 'Invite Users', to: '/admin/access/invites', icon: MailPlus },
      { label: 'User Groups', to: '/admin/access/groups', icon: UsersRound },
      { label: 'Roles & Permissions', to: '/admin/access/roles', icon: KeyRound },
      { label: 'Login Sessions', to: '/admin/access/sessions', icon: Activity },
      { label: 'Account Lockouts', to: '/admin/access/lockouts', icon: Lock },
    ],
  },
  {
    id: 'config',
    title: 'Configuration',
    icon: Sliders,
    items: [
      { label: 'Regional & General', to: '/admin/config/general', icon: Globe },
      { label: 'Working Days & Holidays', to: '/admin/config/working-days', icon: CalendarDays },
      { label: 'Email & Notifications', to: '/admin/config/notifications', icon: Mail },
      { label: 'Numbering Sequences', to: '/admin/config/sequences', icon: Hash },
      { label: 'Custom Fields', to: '/admin/config/custom-fields', icon: ListPlus },
    ],
  },
  {
    id: 'security',
    title: 'Security Management',
    icon: ShieldCheck,
    items: [
      { label: 'Password, MFA & Sessions', to: '/admin/security/policies', icon: FileSliders },
      { label: 'IP Restrictions', to: '/admin/security/ip-rules', icon: Network },
      { label: 'Security Events', to: '/admin/security/events', icon: ShieldAlert },
    ],
  },
  {
    id: 'workflows',
    title: 'Workflow & Approvals',
    icon: GitMerge,
    items: [
      { label: 'Approval Workflows', to: '/admin/workflows', icon: GitMerge },
      { label: 'Approval Delegation', to: '/admin/workflows/delegation', icon: UserCheck },
    ],
  },
  {
    id: 'integrations',
    title: 'Integrations',
    icon: Plug,
    items: [
      { label: 'API Credentials', to: '/admin/integrations/api-keys', icon: Key },
      { label: 'Webhooks & Logs', to: '/admin/integrations/webhooks', icon: Webhook },
    ],
  },
  {
    id: 'monitoring',
    title: 'System Monitoring',
    icon: Terminal,
    items: [
      { label: 'App & Error Logs', to: '/admin/monitoring/logs', icon: Terminal },
      { label: 'Background Jobs', to: '/admin/monitoring/jobs', icon: Cpu },
    ],
  },
  {
    id: 'data',
    title: 'Data Management',
    icon: Database,
    items: [
      { label: 'Data Import & Export', to: '/admin/data/import-export', icon: Database },
      { label: 'Retention & Backups', to: '/admin/data/retention', icon: Archive },
    ],
  },
  {
    id: 'audit',
    title: 'Audit & Compliance',
    icon: Shield,
    items: [
      { label: 'Audit Logs', to: '/admin/audit', icon: ClipboardList },
    ],
  },
];

export const AdminConsoleLayout: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  return (
    <ConsoleShell
      title="Admin Console"
      subtitle="Company Administration"
      accentColor="indigo"
      groups={ADMIN_CONSOLE_GROUPS}
    >
      {children}
    </ConsoleShell>
  );
};
