import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Briefcase, MapPin, Search } from 'lucide-react';
import { getPublicVacancies } from '../../lib/recruitment-api';

export const CareersBoardPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [workArrangement, setWorkArrangement] = useState('');

  const { data: vacancies = [], isLoading } = useQuery({
    queryKey: ['public-careers', search, workArrangement],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (workArrangement) params.workArrangement = workArrangement;
      return (await getPublicVacancies(params)).data.vacancies;
    },
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-indigo-600" />
            <span className="text-lg font-bold text-slate-900 dark:text-white">
              Careers Portal
            </span>
          </div>
          <Link
            to="/candidate/portal"
            className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            Track My Application
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            Open Positions
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Explore current opportunities and apply in minutes — no account required.
          </p>
        </div>

        <div className="mb-6 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by job title or keyword..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
          <select
            value={workArrangement}
            onChange={(e) => setWorkArrangement(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="">All Arrangements</option>
            <option value="OFFICE">Office</option>
            <option value="HYBRID">Hybrid</option>
            <option value="REMOTE">Remote</option>
          </select>
        </div>

        {isLoading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading open positions...
          </div>
        ) : vacancies.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
            No open positions match your search right now.
          </div>
        ) : (
          <div className="space-y-4">
            {vacancies.map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    {v.title}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span>{v.department.name}</span>
                    <span>· {v.employmentType.replace('_', ' ')}</span>
                    <span>· {v.workArrangement}</span>
                    {v.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {v.location}
                      </span>
                    )}
                  </div>
                </div>
                <Link
                  to={`/careers/${v.slug}`}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
                >
                  View & Apply
                </Link>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
