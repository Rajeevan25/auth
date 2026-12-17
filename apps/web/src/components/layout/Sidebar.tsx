import React, { useLayoutEffect, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  User,
  Calendar,
  Clock,
  FileText,
  CheckSquare,
  Users,
  Briefcase,
  DollarSign,
  Receipt,
  TrendingUp,
  Shield,
  Settings,
  Building2,
  Award,
  FolderKanban,
  ChevronDown,
  ChevronRight,
  History,
  KeyRound,
  Server,
  Sliders,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { useWorkAccess } from '../../hooks/useWorkAccess';
import { useSystemStatus } from '../../hooks/useSystemStatus';
import { getPendingApprovalCount } from '../../lib/leave-api';
import { getApprovalInbox } from '../../lib/platform-api';

const LEAVE_MANAGE_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'HR_MANAGER',
  'HR_EXECUTIVE',
  'MANAGER',
  'TEAM_LEAD',
];

export interface SidebarItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: string[];
  excludeRoles?: string[];
  permission?: string;
  permissions?: string[];
  strictRoles?: boolean;
  children?: SidebarItem[];
}

export interface SidebarSection {
  title: string;
  roles?: string[];
  excludeRoles?: string[];
  strictRoles?: boolean;
  items: SidebarItem[];
}

export function canSeeSidebarItem(
  item: Pick<SidebarItem, 'roles' | 'excludeRoles' | 'permission' | 'permissions' | 'strictRoles'>,
  userRole: string,
  hasAnyPermission: (keys?: readonly string[]) => boolean,
): boolean {
  if (item.excludeRoles && item.excludeRoles.includes(userRole)) {
    return false;
  }
  if (item.strictRoles) {
    return !item.roles || item.roles.includes(userRole);
  }
  const requiredPerms = item.permissions ?? (item.permission ? [item.permission] : undefined);
  if (!item.roles && !requiredPerms) {
    return true;
  }
  const roleOk = Boolean(item.roles && item.roles.includes(userRole));
  const permOk = Boolean(requiredPerms && requiredPerms.length > 0 && hasAnyPermission(requiredPerms));
  return roleOk || permOk;
}

export const SIDEBAR_SECTIONS: SidebarSection[] = [
  {
    title: 'Overview',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
      { label: 'Performance Management', to: '/performance', icon: TrendingUp },
    ],
  },
  {
    title: 'Super Admin',
    roles: ['SUPER_ADMIN'],
    strictRoles: true,
    items: [
      {
        label: 'System Overview',
        to: '/super-admin/dashboard',
        icon: LayoutDashboard,
        roles: ['SUPER_ADMIN'],
        strictRoles: true,
      },
      {
        label: 'Workforce & User Pulse',
        to: '/super-admin/users-pulse',
        icon: Users,
        roles: ['SUPER_ADMIN'],
        strictRoles: true,
      },
      {
        label: 'Platform Settings',
        to: '/super-admin/settings',
        icon: Sliders,
        roles: ['SUPER_ADMIN'],
        strictRoles: true,
      },
      {
        label: 'Infrastructure & Ops',
        to: '/super-admin/ops',
        icon: Server,
        roles: ['SUPER_ADMIN'],
        strictRoles: true,
      },
      {
        label: 'Roles & Permissions',
        to: '/super-admin/roles',
        icon: KeyRound,
        roles: ['SUPER_ADMIN'],
        strictRoles: true,
      },
    ],
  },
  {
    title: 'My Space',
    excludeRoles: ['SUPER_ADMIN'],
    items: [
      { label: 'My Workspace', to: '/workspace', icon: Briefcase },
      { label: 'My Profile', to: '/profile', icon: User },
      {
        label: 'Time & Leave',
        to: '/me-group/time',
        icon: Calendar,
        children: [
          { label: 'My Leave', to: '/employee/leave', icon: Calendar },
          { label: 'Timesheet', to: '/employee/timesheet', icon: Clock },
          { label: 'Travel Requests', to: '/me/travel', icon: Briefcase },
        ],
      },
      {
        label: 'Pay & Benefits',
        to: '/me-group/pay',
        icon: DollarSign,
        children: [
          { label: 'Payslips', to: '/employee/payslip', icon: FileText },
          { label: 'My Expenses', to: '/employee/expenses', icon: Receipt },
          { label: 'My Loans', to: '/me/loans', icon: DollarSign },
          { label: 'My Benefits', to: '/me/benefits', icon: Award },
          { label: 'Total Rewards', to: '/me/total-rewards', icon: DollarSign },
        ],
      },
      {
        label: 'Growth & Culture',
        to: '/me-group/growth',
        icon: Award,
        children: [
          { label: 'My Learning (LMS)', to: '/me/learning', icon: Award },
          { label: 'Skills & Career', to: '/me/skills-career', icon: Briefcase },
          { label: 'Employee Referrals', to: '/me/referrals', icon: Award },
          { label: 'Engagement Surveys', to: '/me/engagement', icon: CheckSquare },
          { label: 'Company Intranet', to: '/intranet', icon: Award },
        ],
      },
      {
        label: 'Requests & Lifecycle',
        to: '/me-group/requests',
        icon: CheckSquare,
        children: [
          { label: 'My Approvals', to: '/me/approvals', icon: CheckSquare },
          { label: 'My Documents', to: '/me/documents', icon: FileText },
          { label: 'My Assets', to: '/me/assets', icon: Briefcase },
          { label: 'HR Helpdesk', to: '/me/helpdesk', icon: FileText },
          { label: 'Company Policies', to: '/me/policies', icon: FileText },
          { label: 'Grievance / Ethics', to: '/me/grievances', icon: FileText },
          { label: 'My Onboarding', to: '/me/onboarding', icon: CheckSquare },
          { label: 'Resignation', to: '/me/resignation', icon: FileText },
        ],
      },
    ],
  },
  {
    title: 'Organization',
    items: [
      {
        label: 'Directory',
        to: '/directory',
        icon: Users,
        excludeRoles: ['SUPER_ADMIN'],
        permissions: ['org.directory.basic.read'],
      },
      {
        label: 'Employees',
        to: '/users',
        icon: Users,
        roles: [
          'SUPER_ADMIN',
          'ADMIN',
          'HR_MANAGER',
          'HR_EXECUTIVE',
          'RECRUITER',
          'MANAGER',
          'TEAM_LEAD',
        ],
        permissions: ['users.directory.read'],
      },
      { label: 'Departments', to: '/departments', icon: Building2 },
      { label: 'Projects', to: '/projects', icon: FolderKanban },
      { label: 'Teams', to: '/teams', icon: Users },
      { label: 'Tasks', to: '/tasks', icon: CheckSquare },
      { label: 'Designations', to: '/designations', icon: Award },
      {
        label: 'Custom Roles',
        to: '/organization/custom-roles',
        icon: KeyRound,
        roles: ['ADMIN'],
        strictRoles: true,
      },
    ],
  },
  {
    title: 'Management',
    roles: LEAVE_MANAGE_ROLES,
    items: [
      { label: 'Leave Management', to: '/leave/manage', icon: CheckSquare, permissions: ['leave.approve', 'leave.manage'] },
      { label: 'Timesheet Approvals', to: '/timesheet/manage', icon: Clock, permissions: ['timesheets.approve'] },
    ],
  },
  {
    title: 'Team Lead',
    roles: ['ADMIN', 'MANAGER', 'TEAM_LEAD'],
    excludeRoles: ['SUPER_ADMIN'],
    items: [
      { label: 'Task Board', to: '/team-lead/tasks', icon: CheckSquare },
    ],
  },
  {
    title: 'Manager',
    roles: ['ADMIN', 'MANAGER'],
    excludeRoles: ['SUPER_ADMIN'],
    items: [
      { label: 'My Team', to: '/manager/team', icon: Users },
      { label: 'Payroll Verification', to: '/manager/payroll-verification', icon: CheckSquare },
    ],
  },
  {
    title: 'HR Management',
    roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'RECRUITER'],
    items: [
      {
        label: 'HR Overview',
        to: '/hr/dashboard',
        icon: LayoutDashboard,
        roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
        permissions: ['hr.overview.read'],
      },
      {
        label: 'Employee Lifecycle',
        to: '/hr/lifecycle',
        icon: History,
        roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
        permissions: ['onboarding.read', 'offboarding.read', 'probation.read', 'promotions.request', 'lifecycle.history.read'],
        children: [
          {
            label: 'Onboarding Management',
            to: '/hr/lifecycle/onboarding',
            icon: Users,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['onboarding.read', 'onboarding.manage'],
          },
          {
            label: 'Offboarding & Exit',
            to: '/hr/lifecycle/offboarding',
            icon: FileText,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['offboarding.read', 'offboarding.manage'],
          },
          {
            label: 'Probation Management',
            to: '/hr/lifecycle/probation',
            icon: Clock,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['probation.read', 'probation.assess', 'probation.decide'],
          },
          {
            label: 'Promotions & Transfers',
            to: '/hr/lifecycle/changes',
            icon: TrendingUp,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['promotions.request', 'promotions.approve'],
          },
          {
            label: 'Employment History',
            to: '/hr/lifecycle/history',
            icon: History,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['lifecycle.history.read'],
          },
        ],
      },
      {
        label: 'Employee Services',
        to: '/hr/services',
        icon: Briefcase,
        roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
        permissions: ['documents.read', 'assets.read', 'loans.read', 'benefits.manage', 'helpdesk.read', 'policies.read', 'lms.read', 'compensation.read', 'succession.read', 'grievances.read', 'engagement.read'],
        children: [
          {
            label: 'Employee Documents',
            to: '/hr/services/documents',
            icon: FileText,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['documents.read', 'documents.verify', 'templates.read'],
          },
          {
            label: 'Asset Management',
            to: '/hr/services/assets',
            icon: Briefcase,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['assets.read', 'assets.manage'],
          },
          {
            label: 'Loans & Salary Advances',
            to: '/hr/services/loans',
            icon: DollarSign,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'FINANCE_MANAGER', 'FINANCE_EXECUTIVE'],
            permissions: ['loans.read', 'loans.manage', 'loans.disburse'],
          },
          {
            label: 'Benefits Administration',
            to: '/hr/services/benefits',
            icon: Award,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['benefits.manage'],
          },
          {
            label: 'HR Service Desk',
            to: '/hr/helpdesk',
            icon: FileText,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['helpdesk.read', 'helpdesk.manage'],
          },
          {
            label: 'Policy Management',
            to: '/hr/policies',
            icon: FileText,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['policies.read', 'policies.manage'],
          },
          {
            label: 'LMS Administration',
            to: '/hr/learning',
            icon: Award,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['lms.read', 'lms.manage'],
          },
          {
            label: 'Compensation Planning',
            to: '/hr/compensation',
            icon: DollarSign,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['compensation.read', 'compensation.manage'],
          },
          {
            label: 'Succession & Talent',
            to: '/hr/succession',
            icon: Award,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER'],
            permissions: ['succession.read', 'succession.manage'],
          },
          {
            label: 'Grievances (Restricted)',
            to: '/hr/grievances',
            icon: FileText,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['grievances.read', 'grievances.manage'],
          },
          {
            label: 'Engagement & eNPS',
            to: '/hr/engagement',
            icon: Award,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['engagement.read', 'engagement.manage'],
          },
        ],
      },
      {
        label: 'Workforce Management',
        to: '/hr/workforce',
        icon: Calendar,
        roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'MANAGER'],
        permissions: ['rostering.manage', 'leave.approve', 'attendance.read'],
        children: [
          {
            label: 'Shift Rostering',
            to: '/hr/workforce/rostering',
            icon: Calendar,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'MANAGER'],
            permissions: ['rostering.manage'],
          },
          {
            label: 'Leave Management',
            to: '/leave/manage',
            icon: CheckSquare,
            roles: ['ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'MANAGER'],
            excludeRoles: ['SUPER_ADMIN'],
            permissions: ['leave.approve', 'leave.manage'],
          },
          {
            label: 'Attendance Management',
            to: '/hr/attendance',
            icon: Clock,
            roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
            permissions: ['attendance.read', 'attendance.manage'],
          },
        ],
      },
      {
        label: 'HR Reports & Analytics',
        to: '/hr/reports',
        icon: TrendingUp,
        roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'FINANCE_MANAGER'],
        permissions: ['lifecycle.reports.read'],
      },
      {
        label: 'Payroll',
        to: '/hr/payroll',
        icon: DollarSign,
        roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE'],
        permissions: ['payroll.read', 'payroll.manage', 'payroll.approve'],
      },
      {
        label: 'Recruitment Management',
        to: '/recruitment',
        icon: Briefcase,
        roles: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'RECRUITER'],
        permissions: ['recruitment.read', 'recruitment.manage'],
      },
    ],
  },
  {
    title: 'Finance',
    roles: ['SUPER_ADMIN', 'ADMIN', 'FINANCE_MANAGER', 'FINANCE_EXECUTIVE'],
    items: [
      { label: 'Finance Overview', to: '/finance/dashboard', icon: DollarSign, permissions: ['finance.read'] },
      { label: 'Employee Reimbursements', to: '/finance/expenses', icon: Receipt, permissions: ['finance.expenses.approve'] },
      { label: 'Finance Operations', to: '/finance/operations', icon: Briefcase, permissions: ['finance.read', 'finance.manage'] },
      { label: 'Budgets & Cost Centres', to: '/finance/budgets', icon: TrendingUp, permissions: ['finance.read', 'finance.manage'] },
      { label: 'Payroll Financials', to: '/finance/payroll', icon: FileText, permissions: ['payroll.pay', 'payroll.read'] },
      { label: 'Finance Settings', to: '/finance/settings', icon: Settings, permissions: ['finance.settings.read', 'finance.settings.manage'] },
    ],
  },
  {
    title: 'Administration',
    roles: ['SUPER_ADMIN', 'ADMIN'],
    strictRoles: true,
    items: [
      {
        label: 'Admin Overview',
        to: '/admin/dashboard',
        icon: LayoutDashboard,
        roles: ['ADMIN'],
        strictRoles: true,
      },
      {
        label: 'Company Administration',
        to: '/admin',
        icon: Shield,
        roles: ['SUPER_ADMIN', 'ADMIN'],
        strictRoles: true,
        children: [
          {
            label: 'Company Setup',
            to: '/admin/org',
            icon: Building2,
            roles: ['SUPER_ADMIN', 'ADMIN'],
            strictRoles: true,
          },
          {
            label: 'Access & Sessions',
            to: '/admin/access',
            icon: Users,
            roles: ['SUPER_ADMIN', 'ADMIN'],
            strictRoles: true,
          },
          {
            label: 'Security Policies',
            to: '/admin/security',
            icon: Shield,
            roles: ['SUPER_ADMIN', 'ADMIN'],
            strictRoles: true,
          },
          {
            label: 'Company Config',
            to: '/admin/config',
            icon: Settings,
            roles: ['SUPER_ADMIN', 'ADMIN'],
            strictRoles: true,
          },
          {
            label: 'Workflows & Integrations',
            to: '/admin/workflows',
            icon: Sliders,
            roles: ['SUPER_ADMIN', 'ADMIN'],
            strictRoles: true,
          },
          {
            label: 'Data Management',
            to: '/admin/data',
            icon: Server,
            roles: ['SUPER_ADMIN', 'ADMIN'],
            strictRoles: true,
          },
        ],
      },
      {
        label: 'Audit Logs',
        to: '/admin/audit',
        icon: FileText,
        roles: ['SUPER_ADMIN', 'ADMIN'],
        permissions: ['admin.audit.read'],
      },
    ],
  },
];

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

const ROUTE_FEATURE_FLAG: Array<{ prefix: string; flag: string }> = [
  { prefix: '/recruitment', flag: 'recruitment' },
  { prefix: '/hr/payroll', flag: 'payroll' },
  { prefix: '/finance/payroll', flag: 'payroll' },
  { prefix: '/employee/payslip', flag: 'payroll' },
  { prefix: '/performance', flag: 'performance' },
  { prefix: '/me/learning', flag: 'lms' },
  { prefix: '/hr/learning', flag: 'lms' },
  { prefix: '/employee/expenses', flag: 'expenses' },
  { prefix: '/finance/expenses', flag: 'expenses' },
  { prefix: '/me/travel', flag: 'travel' },
  { prefix: '/intranet', flag: 'intranet' },
  { prefix: '/me/assets', flag: 'assets' },
  { prefix: '/hr/services/assets', flag: 'assets' },
  { prefix: '/me/benefits', flag: 'benefits' },
  { prefix: '/hr/services/benefits', flag: 'benefits' },
  { prefix: '/me/loans', flag: 'loans' },
  { prefix: '/hr/services/loans', flag: 'loans' },
  { prefix: '/me/engagement', flag: 'engagement' },
  { prefix: '/hr/engagement', flag: 'engagement' },
  { prefix: '/me/grievances', flag: 'grievances' },
  { prefix: '/hr/grievances', flag: 'grievances' },
];

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const { user } = useAuth();
  const { hasAnyPermission } = usePermissions();
  const workAccess = useWorkAccess();
  const { data: systemStatus } = useSystemStatus();
  const featureFlags = systemStatus?.featureFlags;
  const location = useLocation();
  const desktopAsideRef = useRef<HTMLElement | null>(null);
  const userRole = user?.role ?? 'EMPLOYEE';
  const [expandedGroups, setExpandedGroups] = React.useState<Record<string, boolean>>(() => ({
    '/hr/lifecycle': ['HR_MANAGER', 'HR_EXECUTIVE'].includes(userRole),
  }));

  useLayoutEffect(() => {
    const el = desktopAsideRef.current;
    if (!el) return;

    const saved = sessionStorage.getItem('sidebar_scroll_top');
    if (saved !== null) {
      el.scrollTop = Number(saved);
    }

    const activeLink = el.querySelector<HTMLElement>('[aria-current="page"]');
    if (activeLink) {
      const asideRect = el.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();
      if (linkRect.top < asideRect.top || linkRect.bottom > asideRect.bottom) {
        activeLink.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [location.pathname]);
  const canManageLeave = LEAVE_MANAGE_ROLES.includes(userRole);

  const { data: pendingCountData } = useQuery({
    queryKey: ['leave-approvals-count'],
    queryFn: () => getPendingApprovalCount().then((r) => r.data),
    enabled: canManageLeave,
    staleTime: 30_000,
  });
  const pendingLeaveCount = pendingCountData?.count ?? 0;

  const { data: approvalInboxData } = useQuery({
    queryKey: ['approval-inbox'],
    queryFn: () => getApprovalInbox().then((r) => r.data.data),
    enabled: Boolean(user?.id),
    staleTime: 30_000,
  });
  const pendingWorkflowApprovals = approvalInboxData?.length ?? 0;

  const isItemVisible = (item: SidebarItem) => {
    if (userRole !== 'SUPER_ADMIN' && featureFlags) {
      const matchedFlag = ROUTE_FEATURE_FLAG.find((entry) => item.to.startsWith(entry.prefix));
      if (matchedFlag && featureFlags[matchedFlag.flag] === false) {
        return false;
      }
    }
    if (item.to === '/tasks') {
      const canViewOrgTasks =
        workAccess.isAdmin ||
        workAccess.isProjectManager ||
        workAccess.isTeamLeader ||
        workAccess.headedDepartmentIds.length > 0 ||
        workAccess.can('task.create') ||
        ['MANAGER', 'TEAM_LEAD'].includes(userRole);
      if (!canViewOrgTasks) return false;
    }
    return canSeeSidebarItem(item, userRole, hasAnyPermission);
  };

  const visibleSections = SIDEBAR_SECTIONS.filter(
    (section) => !section.excludeRoles || !section.excludeRoles.includes(userRole),
  )
    .map((section) => {
    const baseItems: SidebarItem[] =
      section.title === 'My Space' && workAccess.departmentId
        ? [
            section.items[0],
            {
              label: 'My Department',
              to: `/departments/${workAccess.departmentId}`,
              icon: Building2,
            },
            ...section.items.slice(1),
          ]
        : section.items;

    const filteredItems = baseItems
      .filter(isItemVisible)
      .map((item) => {
        if (!item.children) return item;
        const visibleChildren = item.children.filter(isItemVisible);
        return { ...item, children: visibleChildren };
      })
      .filter((item) => !item.children || item.children.length > 0);

    return {
      ...section,
      items: filteredItems,
    };
  }).filter((section) => {
    if (section.items.length === 0) return false;
    if (section.strictRoles && section.roles && !section.roles.includes(userRole)) {
      // Allow non-strict individual items (e.g. Audit Logs via admin.audit.read)
      return section.items.some((item) => !item.strictRoles);
    }
    return true;
  });

  const navContent = (
    <nav aria-label="Sidebar Navigation" className="p-4 space-y-6">
      {visibleSections.map((section) => (
        <div key={section.title}>
          <h3 className="px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
            {section.title}
          </h3>
          <ul className="space-y-1">
            {section.items.map((item) => {
              const Icon = item.icon;
              if (item.children && item.children.length > 0) {
                const isGroupActive =
                  location.pathname.startsWith(item.to) ||
                  item.children.some((c) => location.pathname.startsWith(c.to));
                const isExpanded = expandedGroups[item.to] ?? isGroupActive;
                return (
                  <li key={item.to}>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGroups((prev) => ({ ...prev, [item.to]: !isExpanded }))
                      }
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                        isGroupActive
                          ? 'text-brand-700 dark:text-brand-300 font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate flex-1 text-left">{item.label}</span>
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </button>
                    {isExpanded && (
                      <ul className="mt-1 ml-4 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1">
                        {item.children.map((child) => {
                          const ChildIcon = child.icon;
                          return (
                            <li key={child.to}>
                              <NavLink
                                to={child.to}
                                onClick={onClose}
                                className={({ isActive }) =>
                                  `flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                    isActive
                                      ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 font-semibold'
                                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                                  }`
                                }
                              >
                                <ChildIcon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate flex-1">{child.label}</span>
                              </NavLink>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              }
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate flex-1">{item.label}</span>
                    {item.to === '/leave/manage' && pendingLeaveCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-red-500 text-white">
                        {pendingLeaveCount}
                      </span>
                    )}
                    {item.to === '/me/approvals' && pendingWorkflowApprovals > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                        {pendingWorkflowApprovals}
                      </span>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        ref={desktopAsideRef}
        onScroll={(e) => {
          sessionStorage.setItem('sidebar_scroll_top', String(e.currentTarget.scrollTop));
        }}
        className="hidden lg:block w-64 shrink-0 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto sidebar-scroll border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
      >
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full overflow-y-auto sidebar-scroll shadow-xl z-10">
            <div className="flex items-center justify-between px-4 h-16 border-b border-slate-200 dark:border-slate-800">
              <span className="font-bold text-sm text-slate-900 dark:text-white">
                Navigation
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close navigation sidebar"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
