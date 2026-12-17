import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, X, ArrowRight, Flag, Megaphone, Plug, Gauge, Server, Rocket, LifeBuoy, User, Building2, Shield, Sliders, Key, Database, Terminal, Cpu, Lock, MailPlus } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import { getUsers } from '../../lib/hrm-api';
import { canSeeSidebarItem, SIDEBAR_SECTIONS } from '../layout/Sidebar';

interface CommandItem {
  label: string;
  section: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const CommandPalette: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { hasAnyPermission } = usePermissions();

  const userRole = user?.role ?? 'EMPLOYEE';
  const canSearchPeople = userRole === 'SUPER_ADMIN' || userRole === 'ADMIN';

  const trimmedQuery = query.trim();
  const peopleQuery = useQuery({
    queryKey: ['command-palette-people', trimmedQuery],
    queryFn: () => getUsers({ search: trimmedQuery, limit: 6 }).then((r) => r.data.users ?? []),
    enabled: open && canSearchPeople && trimmedQuery.length >= 2,
    staleTime: 30_000,
  });

  const items = useMemo<CommandItem[]>(() => {
    const canSee = (item: {
      roles?: string[];
      excludeRoles?: string[];
      permission?: string;
      permissions?: string[];
      strictRoles?: boolean;
    }) => canSeeSidebarItem(item, userRole, hasAnyPermission);

    const flat: CommandItem[] = [];
    const seen = new Set<string>();
    const pushUnique = (entry: CommandItem) => {
      if (seen.has(entry.to)) return;
      seen.add(entry.to);
      flat.push(entry);
    };

    if (userRole === 'SUPER_ADMIN') {
      const superAdminTabShortcuts: CommandItem[] = [
        { label: 'Feature Flags', section: 'Super Admin › Platform Settings', to: '/super-admin/settings?tab=feature-flags', icon: Flag },
        { label: 'Maintenance & Banners', section: 'Super Admin › Platform Settings', to: '/super-admin/settings?tab=maintenance', icon: Megaphone },
        { label: 'Email, OAuth & Storage', section: 'Super Admin › Platform Settings', to: '/super-admin/settings?tab=providers', icon: Plug },
        { label: 'Rate Limits', section: 'Super Admin › Platform Settings', to: '/super-admin/settings?tab=rate-limits', icon: Gauge },
        { label: 'Server & DB Health', section: 'Super Admin › Infrastructure & Ops', to: '/super-admin/ops?tab=infrastructure', icon: Server },
        { label: 'Deployment Info', section: 'Super Admin › Infrastructure & Ops', to: '/super-admin/ops?tab=deployment', icon: Rocket },
        { label: 'Support Tickets', section: 'Super Admin › Infrastructure & Ops', to: '/super-admin/ops?tab=tickets', icon: LifeBuoy },
        { label: 'App & Error Logs', section: 'Super Admin › Infrastructure & Ops', to: '/super-admin/ops?tab=logs', icon: Terminal },
        { label: 'Background Jobs', section: 'Super Admin › Infrastructure & Ops', to: '/super-admin/ops?tab=jobs', icon: Cpu },
        { label: 'System Audit Logs', section: 'Administration › Audit Logs', to: '/admin/audit?tab=system', icon: Shield },
      ];
      for (const item of superAdminTabShortcuts) {
        pushUnique(item);
      }
    }

    if (userRole === 'SUPER_ADMIN' || userRole === 'ADMIN') {
      const adminTabShortcuts: CommandItem[] = [
        { label: 'Company Profile', section: 'Administration › Company Setup', to: '/admin/org?tab=profile', icon: Building2 },
        { label: 'Branches & Locations', section: 'Administration › Company Setup', to: '/admin/org?tab=branches', icon: Building2 },
        { label: 'Organization Chart', section: 'Administration › Company Setup', to: '/admin/org?tab=chart', icon: Building2 },
        { label: 'Invite Users', section: 'Administration › Access & Sessions', to: '/admin/access?tab=invites', icon: MailPlus },
        { label: 'User Groups', section: 'Administration › Access & Sessions', to: '/admin/access?tab=groups', icon: User },
        { label: 'Login Sessions', section: 'Administration › Access & Sessions', to: '/admin/access?tab=sessions', icon: Shield },
        { label: 'Account Lockouts', section: 'Administration › Access & Sessions', to: '/admin/access?tab=lockouts', icon: Lock },
        { label: 'Password, MFA & Sessions', section: 'Administration › Security Policies', to: '/admin/security?tab=policies', icon: Shield },
        { label: 'IP Restrictions', section: 'Administration › Security Policies', to: '/admin/security?tab=ip-rules', icon: Shield },
        { label: 'Security Events', section: 'Administration › Security Policies', to: '/admin/security?tab=events', icon: Shield },
        { label: 'Working Days & Holidays', section: 'Administration › Company Config', to: '/admin/config?tab=working-days', icon: Sliders },
        { label: 'Email & Notifications', section: 'Administration › Company Config', to: '/admin/config?tab=notifications', icon: Sliders },
        { label: 'Numbering Sequences', section: 'Administration › Company Config', to: '/admin/config?tab=sequences', icon: Sliders },
        { label: 'Custom Fields', section: 'Administration › Company Config', to: '/admin/config?tab=custom-fields', icon: Sliders },
        { label: 'Approval Delegation', section: 'Administration › Workflows & Integrations', to: '/admin/workflows?tab=delegation', icon: Sliders },
        { label: 'API Credentials', section: 'Administration › Workflows & Integrations', to: '/admin/workflows?tab=api-keys', icon: Key },
        { label: 'Webhooks & Logs', section: 'Administration › Workflows & Integrations', to: '/admin/workflows?tab=webhooks', icon: Plug },
        { label: 'Data Import & Export', section: 'Administration › Data Management', to: '/admin/data?tab=import-export', icon: Database },
        { label: 'Retention & Backups', section: 'Administration › Data Management', to: '/admin/data?tab=retention', icon: Database },
      ];
      for (const item of adminTabShortcuts) {
        pushUnique(item);
      }
    }

    for (const section of SIDEBAR_SECTIONS) {
      if (section.excludeRoles && section.excludeRoles.includes(userRole)) continue;
      for (const item of section.items) {
        if (!canSee(item)) continue;
        if (item.children && item.children.length > 0) {
          for (const child of item.children) {
            if (canSee(child)) {
              pushUnique({
                label: child.label,
                section: `${section.title} › ${item.label}`,
                to: child.to,
                icon: child.icon,
              });
            }
          }
        } else {
          pushUnique({
            label: item.label,
            section: section.title,
            to: item.to,
            icon: item.icon,
          });
        }
      }
    }
    return flat;
  }, [userRole, hasAnyPermission]);

  const filtered = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    const pageMatches = !q
      ? items.slice(0, 12)
      : items
          .filter(
            (item) =>
              item.label.toLowerCase().includes(q) ||
              item.section.toLowerCase().includes(q) ||
              item.to.toLowerCase().includes(q),
          )
          .slice(0, 12);

    const peopleMatches: CommandItem[] =
      canSearchPeople && q.length >= 2
        ? (peopleQuery.data ?? []).map((u) => ({
            label: u.name,
            section: `User · ${u.role}${u.department?.name ? ` · ${u.department.name}` : ''} (${u.email})`,
            to: `/users/${u.id}`,
            icon: User,
          }))
        : [];

    return [...peopleMatches, ...pageMatches];
  }, [items, trimmedQuery, canSearchPeople, peopleQuery.data]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const goTo = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      goTo(filtered[selectedIndex].to);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-500 dark:text-slate-400 hover:border-brand-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
      >
        <Search className="w-3.5 h-3.5" />
        <span>Quick jump...</span>
        <kbd className="ml-2 px-1.5 py-0.5 text-[10px] font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded">
          Ctrl K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center pt-20 px-4 bg-slate-950/50 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder={
                  canSearchPeople
                    ? 'Jump to any page or search users by name/email...'
                    : 'Jump to any page (e.g. Payroll, Leave, Payslips, Approvals)...'
                }
                className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Close command palette"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto py-2">
              {filtered.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                  No matching pages found.
                </p>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => goTo(item.to)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`w-full flex items-center justify-between px-4 py-2.5 text-left text-sm transition-colors ${
                        active
                          ? 'bg-brand-50 dark:bg-brand-950/50 text-brand-700 dark:text-brand-300'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <div className="truncate">
                          <div className="font-medium truncate">{item.label}</div>
                          <div className="text-[11px] text-slate-400 truncate">{item.section}</div>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
