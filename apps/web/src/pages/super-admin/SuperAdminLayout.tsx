import React from 'react';
import {
  ClipboardList,
  Flag,
  Gauge,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  Plug,
  Rocket,
  Server,
  Shield,
  Sliders,
  Wrench,
} from 'lucide-react';
import { ConsoleNavGroup, ConsoleShell } from '../../components/layout/ConsoleShell';

export const SUPER_ADMIN_GROUPS: ConsoleNavGroup[] = [
  {
    id: 'platform-dashboard',
    title: 'System Dashboard',
    icon: LayoutDashboard,
    items: [
      { label: 'System Overview', to: '/super-admin/dashboard', icon: Server },
    ],
  },
  {
    id: 'global-config',
    title: 'Global Configuration',
    icon: Sliders,
    items: [
      { label: 'Feature Flags', to: '/super-admin/feature-flags', icon: Flag },
    ],
  },
  {
    id: 'providers',
    title: 'System Integrations',
    icon: Plug,
    items: [
      { label: 'Email, OAuth & Storage', to: '/super-admin/providers', icon: Plug },
    ],
  },
  {
    id: 'infrastructure',
    title: 'Infrastructure',
    icon: Server,
    items: [
      { label: 'Server & DB Health', to: '/super-admin/infrastructure', icon: Server },
    ],
  },
  {
    id: 'maintenance',
    title: 'Maintenance & Ops',
    icon: Wrench,
    items: [
      { label: 'Maintenance & Banners', to: '/super-admin/maintenance', icon: Megaphone },
      { label: 'Deployment Info', to: '/super-admin/deployment', icon: Rocket },
    ],
  },
  {
    id: 'support',
    title: 'Support Management',
    icon: LifeBuoy,
    items: [
      { label: 'Support Tickets', to: '/super-admin/tickets', icon: LifeBuoy },
    ],
  },
  {
    id: 'security-audit',
    title: 'System Security & Access',
    icon: Shield,
    items: [
      { label: 'Roles & Permissions', to: '/super-admin/roles', icon: KeyRound },
      { label: 'Rate Limits', to: '/super-admin/rate-limits', icon: Gauge },
      { label: 'System Audit Logs', to: '/super-admin/audit', icon: ClipboardList },
    ],
  },
];

export const SuperAdminLayout: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  return (
    <ConsoleShell
      title="Super Admin Console"
      subtitle="System Owner & IT Ops"
      accentColor="amber"
      groups={SUPER_ADMIN_GROUPS}
    >
      {children}
    </ConsoleShell>
  );
};
