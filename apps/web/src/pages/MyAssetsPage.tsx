import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Laptop, Plus } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import {
  AssetAssignmentItem,
  AssetCategoryItem,
  createAssetRequest,
  listAssetCategories,
  listMyAssets,
} from '../lib/assets-api';

export const MyAssetsPage: React.FC = () => {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [catId, setCatId] = useState('');

  const { data: myAssets = [] } = useQuery<AssetAssignmentItem[]>({
    queryKey: ['my-assets'],
    queryFn: () => listMyAssets().then((r) => r.data.data),
  });

  const { data: categories = [] } = useQuery<AssetCategoryItem[]>({
    queryKey: ['asset-categories'],
    queryFn: () => listAssetCategories().then((r) => r.data.data),
  });

  const reqMutation = useMutation({
    mutationFn: () => createAssetRequest({ categoryId: catId || undefined, title }),
    onSuccess: () => {
      setTitle('');
      qc.invalidateQueries({ queryKey: ['asset-requests'] });
    },
  });

  return (
    <AppPageShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            My Assigned Assets
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Company equipment assigned to you and asset requests.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-3">
            {myAssets.length === 0 ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
                <Laptop className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                No company assets currently assigned.
              </div>
            ) : (
              myAssets.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {a.asset.assetNumber} · {a.asset.model}
                    </div>
                    <div className="text-slate-500">
                      {a.asset.category.name} · S/N: {a.asset.serialNumber ?? '—'} · Issued {a.assignedAt.slice(0, 10)}
                    </div>
                  </div>
                  {a.signatureReqId && (
                    <Link
                      to={`/sign/${a.signatureReqId}`}
                      className="px-3 py-1 rounded bg-brand-600 text-white font-semibold"
                    >
                      Handover Form
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit text-xs">
            <h2 className="font-bold flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Request Asset
            </h2>
            <select
              value={catId}
              onChange={(e) => setCatId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              <option value="">Category (optional)...</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <input
              type="text"
              placeholder="What do you need?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <button
              type="button"
              disabled={!title.trim() || reqMutation.isPending}
              onClick={() => reqMutation.mutate()}
              className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
            >
              Submit Request
            </button>
          </div>
        </div>
      </div>
    </AppPageShell>
  );
};
