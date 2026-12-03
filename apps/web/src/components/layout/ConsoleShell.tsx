import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Search,
  X,
} from 'lucide-react';
import { DashboardNavbar } from './DashboardNavbar';

export interface ConsoleNavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export interface ConsoleNavGroup {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  items: ConsoleNavItem[];
}

interface ConsoleShellProps {
  title: string;
  subtitle: string;
  accentColor?: 'indigo' | 'amber';
  groups: ConsoleNavGroup[];
  children: React.ReactNode;
}

export const ConsoleShell: React.FC<ConsoleShellProps> = ({
  title,
  subtitle,
  accentColor = 'indigo',
  groups,
  children,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const activeGroupId = useMemo(() => {
    const match = groups.find((g) =>
      g.items.some((item) => location.pathname.startsWith(item.to)),
    );
    return match?.id ?? groups[0]?.id ?? '';
  }, [groups, location.pathname]);

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    [activeGroupId]: true,
  });

  useEffect(() => {
    if (activeGroupId) {
      setExpandedGroups((prev) => ({ ...prev, [activeGroupId]: true }));
    }
  }, [activeGroupId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const flatItems = useMemo(
    () =>
      groups.flatMap((g) =>
        g.items.map((item) => ({ ...item, groupTitle: g.title })),
      ),
    [groups],
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return flatItems;
    return flatItems.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.groupTitle.toLowerCase().includes(q),
    );
  }, [flatItems, searchQuery]);

  const toggleGroup = (id: string) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const badgeBg =
    accentColor === 'amber'
      ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
      : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20';

  const activeNavClass =
    accentColor === 'amber'
      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold'
      : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-semibold';

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Workspace
        </Link>
        <div>
          <span
            className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full border ${badgeBg}`}
          >
            {subtitle}
          </span>
          <h2 className="text-base font-bold text-slate-900 dark:text-white mt-1.5">
            {title}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="w-full flex items-center justify-between px-3 py-2 text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 transition"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5" />
            Quick jump...
          </span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-700">
            Ctrl+K
          </kbd>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {groups.map((group) => {
          const isOpen = !!expandedGroups[group.id];
          const GroupIcon = group.icon;
          return (
            <div key={group.id} className="space-y-0.5">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="w-full flex items-center justify-between px-2.5 py-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-lg transition"
              >
                <span className="flex items-center gap-2">
                  <GroupIcon className="w-4 h-4 text-slate-400" />
                  {group.title}
                </span>
                {isOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>
              {isOpen && (
                <div className="pl-3 space-y-0.5">
                  {group.items.map((item) => {
                    const ItemIcon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center justify-between px-3 py-2 text-sm rounded-lg transition ${
                            isActive
                              ? activeNavClass
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                          }`
                        }
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <ItemIcon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                            {item.badge}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setMobileOpen((p) => !p)} />

      <div className="flex flex-1">
        <aside className="hidden lg:block w-72 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 sticky top-16 h-[calc(100vh-4rem)]">
          {sidebarContent}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full shadow-xl z-10">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
              {sidebarContent}
            </aside>
          </div>
        )}

        <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-start justify-center pt-24 px-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${title} pages...`}
                className="flex-1 bg-transparent text-sm outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 space-y-1">
              {filteredItems.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  No matching pages found.
                </p>
              ) : (
                filteredItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        setSearchQuery('');
                        navigate(item.to);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 text-sm rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 text-slate-400" />
                        <span className="font-medium text-slate-900 dark:text-white">
                          {item.label}
                        </span>
                      </span>
                      <span className="text-xs text-slate-400">{item.groupTitle}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
