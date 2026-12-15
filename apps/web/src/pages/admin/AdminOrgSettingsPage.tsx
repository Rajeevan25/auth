import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, GitBranch, MapPin, Plus, Trash2 } from 'lucide-react';
import { AdminConsoleLayout } from './AdminConsoleLayout';
import {
  CompanyProfile,
  OrgChartNode,
  createBranch,
  deleteBranch,
  getCompanyProfile,
  getOrgChart,
  listBranches,
  updateCompanyProfile,
} from '../../lib/admin-console-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

type OrgSection = 'profile' | 'branches' | 'chart';

export const AdminOrgSettingsPage: React.FC<{ section: OrgSection; embedded?: boolean }> = ({
  section,
  embedded = false,
}) => {
  const qc = useQueryClient();
  const [savedMsg, setSavedMsg] = useState('');

  // Company Profile
  const profileQuery = useQuery({
    queryKey: ['admin-company-profile'],
    queryFn: () => getCompanyProfile().then((r) => r.data.profile),
    enabled: section === 'profile',
  });
  const [form, setForm] = useState<Partial<CompanyProfile>>({});

  useEffect(() => {
    if (profileQuery.data) setForm(profileQuery.data);
  }, [profileQuery.data]);

  const updateProfileMutation = useMutation({
    mutationFn: (payload: Partial<CompanyProfile>) => updateCompanyProfile(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-company-profile'] });
      setSavedMsg('Company profile saved.');
      setTimeout(() => setSavedMsg(''), 3000);
    },
  });

  // Branches
  const branchesQuery = useQuery({
    queryKey: ['admin-branches'],
    queryFn: () => listBranches().then((r) => r.data.branches),
    enabled: section === 'branches',
  });
  const [newBranch, setNewBranch] = useState({
    name: '',
    code: '',
    city: '',
    country: '',
    isHeadquarters: false,
  });
  const createBranchMutation = useMutation({
    mutationFn: () => createBranch(newBranch),
    onSuccess: () => {
      setNewBranch({ name: '', code: '', city: '', country: '', isHeadquarters: false });
      qc.invalidateQueries({ queryKey: ['admin-branches'] });
    },
  });
  const deleteBranchMutation = useMutation({
    mutationFn: (id: string) => deleteBranch(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-branches'] }),
  });

  // Org Chart
  const orgChartQuery = useQuery({
    queryKey: ['admin-org-chart'],
    queryFn: () => getOrgChart().then((r) => r.data.nodes),
    enabled: section === 'chart',
  });

  const renderTree = (
    nodes: OrgChartNode[],
    parentId: string | null = null,
    depth = 0,
  ): React.ReactNode => {
    const children = nodes.filter((n) => n.managerId === parentId);
    if (children.length === 0) return null;
    return (
      <div className={depth > 0 ? 'ml-6 pl-4 border-l border-slate-200 dark:border-slate-700 space-y-2' : 'space-y-2'}>
        {children.map((node) => (
          <div key={node.id} className="space-y-2">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold">{node.name}</p>
                <p className="text-xs text-slate-500">
                  {node.designation?.name ?? node.role} • {node.department?.name ?? 'No Dept'}
                </p>
              </div>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                {node.role}
              </span>
            </div>
            {renderTree(nodes, node.id, depth + 1)}
          </div>
        ))}
      </div>
    );
  };

  return (
    <AdminConsoleLayout embedded={embedded}>
      <div className="space-y-6">
        {section === 'profile' && (
          <>
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold flex items-center gap-2">
                  <Building2 className="w-6 h-6 text-indigo-500" />
                  Company Profile
                </h1>
                <p className="text-sm text-slate-500">
                  Manage legal identity, registration details, and regional defaults.
                </p>
              </div>
              {savedMsg && (
                <span className="text-xs font-semibold text-emerald-600 bg-emerald-500/10 px-3 py-1.5 rounded-lg">
                  {savedMsg}
                </span>
              )}
            </div>

            {profileQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateProfileMutation.mutate({
                    legalName: form.legalName,
                    displayName: form.displayName,
                    registrationNo: form.registrationNo,
                    taxId: form.taxId,
                    industry: form.industry,
                    website: form.website,
                    email: form.email,
                    phone: form.phone,
                    address: form.address,
                    city: form.city,
                    country: form.country,
                    timezone: form.timezone,
                    currency: form.currency,
                  });
                }}
                className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                {(
                  [
                    ['Legal Name', 'legalName'],
                    ['Display Name', 'displayName'],
                    ['Registration No', 'registrationNo'],
                    ['Tax / VAT ID', 'taxId'],
                    ['Industry', 'industry'],
                    ['Website', 'website'],
                    ['Contact Email', 'email'],
                    ['Phone', 'phone'],
                    ['Address', 'address'],
                    ['City', 'city'],
                    ['Country', 'country'],
                    ['Timezone', 'timezone'],
                    ['Default Currency', 'currency'],
                  ] as const
                ).map(([label, key]) => (
                  <label key={key} className="block space-y-1">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {label}
                    </span>
                    <input
                      value={(form[key] as string) ?? ''}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </label>
                ))}
                <div className="md:col-span-2 flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={updateProfileMutation.isPending}
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition"
                  >
                    {updateProfileMutation.isPending ? 'Saving...' : 'Save Company Profile'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {section === 'branches' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <MapPin className="w-6 h-6 text-indigo-500" />
                Branches & Locations
              </h1>
              <p className="text-sm text-slate-500">
                Manage office locations and designate your headquarters.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createBranchMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <input
                required
                placeholder="Branch Name"
                value={newBranch.name}
                onChange={(e) => setNewBranch((p) => ({ ...p, name: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                required
                placeholder="Code (e.g. BR-KND)"
                value={newBranch.code}
                onChange={(e) => setNewBranch((p) => ({ ...p, code: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                placeholder="City"
                value={newBranch.city}
                onChange={(e) => setNewBranch((p) => ({ ...p, city: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <label className="flex items-center gap-2 text-xs font-medium px-2 py-2">
                <input
                  type="checkbox"
                  checked={newBranch.isHeadquarters}
                  onChange={(e) =>
                    setNewBranch((p) => ({ ...p, isHeadquarters: e.target.checked }))
                  }
                />
                Headquarters
              </label>
              <button
                type="submit"
                disabled={createBranchMutation.isPending}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                <Plus className="w-4 h-4" />
                Add Branch
              </button>
            </form>

            {branchesQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(branchesQuery.data ?? []).map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-sm">{b.name}</h3>
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                          {b.code}
                        </span>
                        {b.isHeadquarters && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600">
                            HQ
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {[b.city, b.country].filter(Boolean).join(', ') || 'No location set'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteBranchMutation.mutate(b.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'chart' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <GitBranch className="w-6 h-6 text-indigo-500" />
                Organization Chart
              </h1>
              <p className="text-sm text-slate-500">
                Live reporting hierarchy derived from employee manager assignments.
              </p>
            </div>

            {orgChartQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                {renderTree(orgChartQuery.data ?? [], null, 0) ?? (
                  <p className="text-sm text-slate-500">No active users found.</p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </AdminConsoleLayout>
  );
};
