import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MonitorPlay } from 'lucide-react';
import {
  getInterviewPlatforms,
  upsertInterviewPlatform,
  type InterviewPlatformConfigItem,
} from '../../lib/recruitment-api';

interface Props {
  canManage: boolean;
}

export const RecruitmentPlatformsTab: React.FC<Props> = ({ canManage }) => {
  const queryClient = useQueryClient();

  const { data: platforms = [], isLoading } = useQuery({
    queryKey: ['recruitment-platforms'],
    queryFn: async () => (await getInterviewPlatforms()).data.platforms,
  });

  const toggleMutation = useMutation({
    mutationFn: (platform: InterviewPlatformConfigItem) =>
      upsertInterviewPlatform({
        platformType: platform.platformType,
        displayName: platform.displayName,
        connectedAccount: platform.connectedAccount,
        isConnected: !platform.isConnected,
        defaultDurationMinutes: platform.defaultDurationMinutes,
        autoCreateMeetings: platform.autoCreateMeetings,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment-platforms'] });
    },
  });

  if (isLoading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        Loading interview platforms...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-500 dark:text-slate-400">
        MVP supports manual meeting links + automatic `.ics` calendar invites. OAuth auto-meeting creation can be enabled in Phase 5.
      </p>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {platforms.map((p) => (
          <div
            key={p.id}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MonitorPlay className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                    {p.displayName}
                  </h4>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    p.isConnected
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {p.isConnected ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Default duration: {p.defaultDurationMinutes} mins · Mode: Manual Link + .ics
              </div>
            </div>

            {canManage && (
              <div className="mt-4 flex justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => toggleMutation.mutate(p)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  {p.isConnected ? 'Disable' : 'Enable'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
