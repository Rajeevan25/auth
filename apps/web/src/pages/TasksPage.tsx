import React, { useState } from 'react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { TaskBoardPanel } from '../components/tasks/TaskBoardPanel';
import { useWorkAccess } from '../hooks/useWorkAccess';

export const TasksPage: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const workAccess = useWorkAccess();
  const canCreate =
    workAccess.isAdmin ||
    workAccess.isProjectManager ||
    workAccess.isTeamLeader ||
    workAccess.headedDepartmentIds.length > 0 ||
    workAccess.can('task.create');

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-5">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Organization Task Board
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Track tasks, subtasks, dependencies, reviews, and overdue items across projects and teams
            </p>
          </div>
          <TaskBoardPanel canCreate={canCreate} />
        </main>
      </div>
    </div>
  );
};
