import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, UserCheck, RotateCcw } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { TabbedPage } from '../components/common/TabbedPage';
import {
  AssetAssignmentItem,
  AssetAssignmentPolicy,
  AssetCategoryItem,
  AssetItem,
  AssetRequestItem,
  assignAsset,
  getAssetAssignmentPolicy,
  getAssetsOverview,
  listAssetAssignments,
  listAssetCategories,
  listAssetRequests,
  listAssets,
  registerAsset,
  returnAsset,
} from '../lib/assets-api';
import { apiClient as api } from '../lib/api';

export const AssetManagementPage: React.FC = () => {
  const qc = useQueryClient();
  const [catId, setCatId] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [model, setModel] = useState('');
  const [serial, setSerial] = useState('');
  const [cost, setCost] = useState('');

  const [assignModalAsset, setAssignModalAsset] = useState<AssetItem | null>(null);
  const [assignSelection, setAssignSelection] = useState('');
  const [assignAcc, setAssignAcc] = useState('');

  const [fulfillRequestModal, setFulfillRequestModal] = useState<AssetRequestItem | null>(null);
  const [fulfillAssetId, setFulfillAssetId] = useState('');
  const [fulfillAcc, setFulfillAcc] = useState('');

  const { data: overview } = useQuery<Record<string, number>>({
    queryKey: ['assets-overview'],
    queryFn: () => getAssetsOverview().then((r) => r.data.data),
  });

  const { data: assignmentPolicy } = useQuery<AssetAssignmentPolicy>({
    queryKey: ['asset-assignment-policy'],
    queryFn: () => getAssetAssignmentPolicy().then((r) => r.data.data),
  });

  const { data: categories = [] } = useQuery<AssetCategoryItem[]>({
    queryKey: ['asset-categories'],
    queryFn: () => listAssetCategories().then((r) => r.data.data),
  });

  const { data: assets = [] } = useQuery<AssetItem[]>({
    queryKey: ['assets-all'],
    queryFn: () => listAssets().then((r) => r.data.data),
  });

  const { data: assignments = [] } = useQuery<AssetAssignmentItem[]>({
    queryKey: ['asset-assignments'],
    queryFn: () => listAssetAssignments().then((r) => r.data.data),
  });

  const { data: requests = [] } = useQuery<AssetRequestItem[]>({
    queryKey: ['asset-requests'],
    queryFn: () => listAssetRequests().then((r) => r.data.data),
  });

  const { data: usersList = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['users-lookup'],
    queryFn: () =>
      api.get('/users?limit=100').then((r) => {
        const list = r.data?.users ?? r.data?.data?.users ?? r.data?.data;
        return Array.isArray(list) ? list : [];
      }),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['assets-overview'] });
    qc.invalidateQueries({ queryKey: ['assets-all'] });
    qc.invalidateQueries({ queryKey: ['asset-assignments'] });
    qc.invalidateQueries({ queryKey: ['asset-requests'] });
  };

  const regMutation = useMutation({
    mutationFn: () =>
      registerAsset({
        categoryId: catId,
        manufacturer: manufacturer || undefined,
        model,
        serialNumber: serial || undefined,
        purchaseCost: cost ? Number(cost) : undefined,
      }),
    onSuccess: () => {
      setModel('');
      setSerial('');
      setCost('');
      invalidate();
    },
  });

  const approvedRequests = requests.filter((r) => r.status === 'APPROVED');
  const availableAssets = assets.filter((a) => a.status === 'AVAILABLE');

  const assignMutation = useMutation({
    mutationFn: () => {
      if (assignSelection.startsWith('req:')) {
        const reqId = assignSelection.slice(4);
        const req = approvedRequests.find((r) => r.id === reqId);
        if (!req) throw new Error('Selected request not found');
        return assignAsset(assignModalAsset!.id, {
          employeeId: req.employeeId,
          requestId: req.id,
          accessories: assignAcc || undefined,
        });
      }
      const employeeId = assignSelection.startsWith('emp:')
        ? assignSelection.slice(4)
        : assignSelection;
      return assignAsset(assignModalAsset!.id, {
        employeeId,
        accessories: assignAcc || undefined,
      });
    },
    onSuccess: () => {
      setAssignModalAsset(null);
      setAssignSelection('');
      setAssignAcc('');
      invalidate();
    },
  });

  const fulfillMutation = useMutation({
    mutationFn: () =>
      assignAsset(fulfillAssetId, {
        employeeId: fulfillRequestModal!.employeeId,
        requestId: fulfillRequestModal!.id,
        accessories: fulfillAcc || undefined,
      }),
    onSuccess: () => {
      setFulfillRequestModal(null);
      setFulfillAssetId('');
      setFulfillAcc('');
      invalidate();
    },
  });

  const returnMutation = useMutation({
    mutationFn: (assignmentId: string) =>
      returnAsset(assignmentId, { conditionAtReturn: 'GOOD', returnNotes: 'Inspected and returned' }),
    onSuccess: invalidate,
  });

  return (
    <AppPageShell>
      <TabbedPage
        title="Asset Management"
        subtitle="Company property register, employee assignments, handover acknowledgments, maintenance, and exit returns."
        tabs={[
          {
            key: 'overview',
            label: 'Overview',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
                {[
                  { label: 'Total Assets', value: overview?.total ?? 0 },
                  { label: 'Available', value: overview?.available ?? 0 },
                  { label: 'Assigned', value: overview?.assigned ?? 0 },
                  { label: 'In Repair', value: overview?.inRepair ?? 0 },
                  { label: 'Pending Requests', value: overview?.pendingRequests ?? 0 },
                ].map((c) => (
                  <div
                    key={c.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
                  >
                    <div className="text-xs text-slate-500">{c.label}</div>
                    <div className="text-2xl font-bold mt-2">{c.value}</div>
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'all',
            label: 'All Assets',
            badge: assets.length,
            render: () => (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Asset #</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Model</th>
                      <th className="px-4 py-3">Serial</th>
                      <th className="px-4 py-3">Holder</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {assets.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3 font-mono font-semibold">{a.assetNumber}</td>
                        <td className="px-4 py-3">{a.category.name}</td>
                        <td className="px-4 py-3 font-semibold">{a.manufacturer ? `${a.manufacturer} ` : ''}{a.model}</td>
                        <td className="px-4 py-3 font-mono">{a.serialNumber ?? '—'}</td>
                        <td className="px-4 py-3">{a.holder?.name ?? '—'}</td>
                        <td className="px-4 py-3">{a.status}</td>
                        <td className="px-4 py-3 text-right">
                          {a.status === 'AVAILABLE' && (
                            <button
                              type="button"
                              onClick={() => {
                                assignMutation.reset();
                                setAssignSelection('');
                                setAssignAcc('');
                                setAssignModalAsset(a);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand-600 text-white text-[11px] font-semibold"
                            >
                              <UserCheck className="w-3 h-3" /> Assign
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ),
          },
          {
            key: 'register',
            label: 'Asset Registration',
            render: () => (
              <div className="max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3 text-xs">
                <h3 className="text-sm font-bold flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Register New Asset
                </h3>
                <select
                  value={catId}
                  onChange={(e) => setCatId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                >
                  <option value="">Select category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Manufacturer (e.g. Lenovo)"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                  <input
                    type="text"
                    placeholder="Model (e.g. ThinkPad T14)"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Serial number"
                    value={serial}
                    onChange={(e) => setSerial(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                  <input
                    type="number"
                    placeholder="Purchase cost"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>
                <button
                  type="button"
                  disabled={!catId || !model.trim() || regMutation.isPending}
                  onClick={() => regMutation.mutate()}
                  className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
                >
                  Register Asset
                </button>
              </div>
            ),
          },
          {
            key: 'assignments',
            label: 'Employee Assignments',
            render: () => (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Asset #</th>
                      <th className="px-4 py-3">Model</th>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Issued</th>
                      <th className="px-4 py-3">Returned</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {assignments.map((as) => (
                      <tr key={as.id}>
                        <td className="px-4 py-3 font-mono font-semibold">{as.asset.assetNumber}</td>
                        <td className="px-4 py-3">{as.asset.model}</td>
                        <td className="px-4 py-3 font-semibold">{as.employee?.name ?? as.employeeId}</td>
                        <td className="px-4 py-3">{as.assignedAt.slice(0, 10)}</td>
                        <td className="px-4 py-3">{as.returnedAt ? as.returnedAt.slice(0, 10) : 'Active'}</td>
                        <td className="px-4 py-3 text-right">
                          {!as.returnedAt && (
                            <button
                              type="button"
                              onClick={() => returnMutation.mutate(as.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold"
                            >
                              <RotateCcw className="w-3 h-3" /> Return & Inspect
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ),
          },
          {
            key: 'requests',
            label: 'Asset Requests',
            badge: requests.length,
            render: () => (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {requests.length === 0 ? (
                  <div className="p-6 text-center text-slate-500">No asset requests found.</div>
                ) : (
                  requests.map((r) => (
                    <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {r.requestNumber} · {r.title}
                        </div>
                        <div className="text-slate-500">
                          Employee:{' '}
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {r.employee?.name ?? r.employeeId}
                          </span>
                          {r.category ? ` · Category: ${r.category.name}` : ''}
                          {` · Source: ${r.source}`}
                          {r.fulfilledAsset
                            ? ` · Fulfilled by ${r.fulfilledAsset.assetNumber} (${r.fulfilledAsset.model})`
                            : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 h-fit font-semibold">
                          {r.status}
                        </span>
                        {r.status === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => {
                              fulfillMutation.reset();
                              setFulfillAssetId('');
                              setFulfillAcc('');
                              setFulfillRequestModal(r);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-semibold"
                          >
                            <UserCheck className="w-3 h-3" /> Assign Asset
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            ),
          },
          {
            key: 'categories',
            label: 'Asset Categories',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {categories.map((c) => (
                  <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
                    <div className="font-bold">{c.name} ({c.code})</div>
                    <div className="text-slate-500 mt-1">Returnable: {c.isReturnable ? 'Yes' : 'No'}</div>
                  </div>
                ))}
              </div>
            ),
          },
        ]}
      />

      {assignModalAsset && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold">
                Assign {assignModalAsset.assetNumber} ({assignModalAsset.category.name})
              </h3>
              <button type="button" onClick={() => setAssignModalAsset(null)}>
                Close
              </button>
            </div>
            {assignMutation.isError && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400">
                {(
                  assignMutation.error as {
                    response?: { data?: { message?: string } };
                    message?: string;
                  }
                )?.response?.data?.message ??
                  (assignMutation.error as Error)?.message ??
                  'Failed to assign asset'}
              </div>
            )}
            <select
              value={assignSelection}
              onChange={(e) => setAssignSelection(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              <option value="">Select approved request or employee...</option>
              {approvedRequests.some((r) => r.categoryId === assignModalAsset.category.id) && (
                <optgroup label={`Approved Requests (${assignModalAsset.category.name})`}>
                  {approvedRequests
                    .filter((r) => r.categoryId === assignModalAsset.category.id)
                    .map((r) => (
                      <option key={r.id} value={`req:${r.id}`}>
                        {r.employee?.name ?? r.employeeId} — {r.requestNumber}: {r.title}
                      </option>
                    ))}
                </optgroup>
              )}
              {approvedRequests.some((r) => r.categoryId !== assignModalAsset.category.id) && (
                <optgroup label="Other Approved Requests">
                  {approvedRequests
                    .filter((r) => r.categoryId !== assignModalAsset.category.id)
                    .map((r) => (
                      <option key={r.id} value={`req:${r.id}`}>
                        {r.employee?.name ?? r.employeeId} — {r.requestNumber}: {r.title}
                        {r.category ? ` (${r.category.name})` : ''}
                      </option>
                    ))}
                </optgroup>
              )}
              {assignmentPolicy?.canDirectAssign && (
                <optgroup label="Direct Assignment (All Employees)">
                  {usersList.map((u) => (
                    <option key={u.id} value={`emp:${u.id}`}>
                      {u.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            {assignmentPolicy && !assignmentPolicy.canDirectAssign && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                {!assignmentPolicy.allowDirectAssignment
                  ? 'Direct assignment without an approved request is disabled in company asset-management settings.'
                  : 'You do not have permission (assets.direct_assign) for direct assignment without an approved request.'}
              </p>
            )}
            <input
              type="text"
              placeholder="Accessories (e.g. Charger, Bag)"
              value={assignAcc}
              onChange={(e) => setAssignAcc(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <button
              type="button"
              disabled={!assignSelection || assignMutation.isPending}
              onClick={() => assignMutation.mutate()}
              className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
            >
              {assignMutation.isPending ? 'Assigning…' : 'Assign & Generate Handover'}
            </button>
          </div>
        </div>
      )}

      {fulfillRequestModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold">
                Fulfill {fulfillRequestModal.requestNumber}
              </h3>
              <button type="button" onClick={() => setFulfillRequestModal(null)}>
                Close
              </button>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
              <div>
                <span className="text-slate-500">Employee:</span>{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {fulfillRequestModal.employee?.name ?? fulfillRequestModal.employeeId}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Request:</span>{' '}
                <span className="font-medium">{fulfillRequestModal.title}</span>
              </div>
              {fulfillRequestModal.category && (
                <div>
                  <span className="text-slate-500">Requested Category:</span>{' '}
                  <span className="font-medium">{fulfillRequestModal.category.name}</span>
                </div>
              )}
            </div>
            {fulfillMutation.isError && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400">
                {(
                  fulfillMutation.error as {
                    response?: { data?: { message?: string } };
                    message?: string;
                  }
                )?.response?.data?.message ??
                  (fulfillMutation.error as Error)?.message ??
                  'Failed to assign asset'}
              </div>
            )}
            <select
              value={fulfillAssetId}
              onChange={(e) => setFulfillAssetId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              <option value="">Select available asset...</option>
              {fulfillRequestModal.categoryId &&
                availableAssets.some((a) => a.category.id === fulfillRequestModal.categoryId) && (
                  <optgroup label={`Matching Category (${fulfillRequestModal.category?.name ?? ''})`}>
                    {availableAssets
                      .filter((a) => a.category.id === fulfillRequestModal.categoryId)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.assetNumber} — {a.manufacturer ? `${a.manufacturer} ` : ''}
                          {a.model}
                          {a.serialNumber ? ` (${a.serialNumber})` : ''}
                        </option>
                      ))}
                  </optgroup>
                )}
              <optgroup label={fulfillRequestModal.categoryId ? 'Other Available Assets' : 'Available Assets'}>
                {availableAssets
                  .filter((a) => a.category.id !== fulfillRequestModal.categoryId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetNumber} — {a.category.name}:{' '}
                      {a.manufacturer ? `${a.manufacturer} ` : ''}
                      {a.model}
                    </option>
                  ))}
              </optgroup>
            </select>
            <input
              type="text"
              placeholder="Accessories (e.g. Charger, Bag)"
              value={fulfillAcc}
              onChange={(e) => setFulfillAcc(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <button
              type="button"
              disabled={!fulfillAssetId || fulfillMutation.isPending}
              onClick={() => fulfillMutation.mutate()}
              className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
            >
              {fulfillMutation.isPending ? 'Assigning…' : 'Assign & Fulfill Request'}
            </button>
          </div>
        </div>
      )}
    </AppPageShell>
  );
};
