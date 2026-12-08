import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { usePermissions } from '../../hooks/usePermissions';

export interface TabDefinition {
  key: string;
  label: string;
  permission?: string;
  badge?: number | string;
  render: () => React.ReactNode;
}

interface TabbedPageProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  tabs: TabDefinition[];
  defaultTab?: string;
}

export const TabbedPage: React.FC<TabbedPageProps> = ({
  title,
  subtitle,
  actions,
  tabs,
  defaultTab,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission } = usePermissions();

  const visibleTabs = tabs.filter((t) => hasPermission(t.permission));
  const requested = searchParams.get('tab');
  const activeTab =
    visibleTabs.find((t) => t.key === requested) ??
    visibleTabs.find((t) => t.key === defaultTab) ??
    visibleTabs[0];

  const handleSelect = (key: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', key);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2 flex-wrap">{actions}</div>}
      </div>

      {visibleTabs.length > 0 && (
        <div className="border-b border-slate-200 dark:border-slate-800">
          <nav className="flex flex-wrap gap-1" aria-label={`${title} tabs`}>
            {visibleTabs.map((tab) => {
              const isActive = activeTab?.key === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleSelect(tab.key)}
                  className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                    isActive
                      ? 'border-brand-600 text-brand-600 dark:text-brand-400'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && tab.badge !== 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      )}

      <div>{activeTab ? activeTab.render() : null}</div>
    </div>
  );
};
