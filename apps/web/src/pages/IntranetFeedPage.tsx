import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, Heart, Megaphone, Plus, ThumbsUp } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface Post {
  id: string;
  postType: string;
  title: string;
  body: string;
  requiresAck: boolean;
  acknowledged: boolean;
  createdAt: string;
  author: { name: string };
  reactions: Array<{ id: string }>;
  comments: Array<{ id: string; body: string; createdAt: string }>;
  pollOpts: Array<{ id: string; label: string; voteCount: number }>;
}

export const IntranetFeedPage: React.FC = () => {
  const qc = useQueryClient();
  const [showNew, setShowNew] = useState(false);
  const [postType, setPostType] = useState('NEWS');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [requiresAck, setRequiresAck] = useState(false);

  const { data: posts = [] } = useQuery<Post[]>({
    queryKey: ['intranet-feed'],
    queryFn: () => api.get('/intranet/feed').then((r) => r.data.data ?? []),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/intranet/posts', {
        postType,
        title,
        body,
        requiresAck: postType === 'ANNOUNCEMENT' ? requiresAck : false,
      }),
    onSuccess: () => {
      setShowNew(false);
      setTitle('');
      setBody('');
      setRequiresAck(false);
      qc.invalidateQueries({ queryKey: ['intranet-feed'] });
    },
  });

  const reactMutation = useMutation({
    mutationFn: (id: string) => api.post(`/intranet/posts/${id}/react`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['intranet-feed'] }),
  });

  const ackMutation = useMutation({
    mutationFn: (id: string) => api.post(`/intranet/posts/${id}/acknowledge`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['intranet-feed'] }),
  });

  const voteMutation = useMutation({
    mutationFn: ({ postId, optionId }: { postId: string; optionId: string }) =>
      api.post(`/intranet/posts/${postId}/vote`, { optionId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['intranet-feed'] }),
  });

  return (
    <AppPageShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Company Intranet & Kudos
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Company news, official announcements, peer kudos, events, and polls.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> New Post
          </button>
        </div>

        {showNew && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <div className="flex justify-between font-bold text-sm">
              <span>Publish to Company Feed</span>
              <button type="button" onClick={() => setShowNew(false)} className="text-slate-500">
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                value={postType}
                onChange={(e) => setPostType(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="NEWS">Company News</option>
                <option value="ANNOUNCEMENT">Official Announcement</option>
                <option value="KUDOS">Kudos & Recognition</option>
                <option value="EVENT">Company Event</option>
              </select>
              <input
                type="text"
                placeholder="Post Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="md:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
            </div>
            <textarea
              rows={3}
              placeholder="Write your update or kudos..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
            />
            {postType === 'ANNOUNCEMENT' && (
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={requiresAck}
                  onChange={(e) => setRequiresAck(e.target.checked)}
                />
                Require mandatory employee acknowledgment
              </label>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!title.trim() || !body.trim() || createMutation.isPending}
                onClick={() => createMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
              >
                Publish Post
              </button>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {posts.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[10px] font-semibold uppercase text-brand-600 flex items-center gap-1">
                    {p.postType === 'KUDOS' ? (
                      <Award className="w-3.5 h-3.5" />
                    ) : (
                      <Megaphone className="w-3.5 h-3.5" />
                    )}
                    {p.postType} · {p.author.name}
                  </div>
                  <h3 className="text-base font-bold mt-0.5">{p.title}</h3>
                </div>
                <span className="text-[11px] text-slate-400">
                  {new Date(p.createdAt).toLocaleDateString()}
                </span>
              </div>

              <p className="text-slate-600 dark:text-slate-300 whitespace-pre-wrap">{p.body}</p>

              {p.pollOpts.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  {p.pollOpts.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => voteMutation.mutate({ postId: p.id, optionId: opt.id })}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-brand-500"
                    >
                      <span>{opt.label}</span>
                      <span className="font-bold">{opt.voteCount} votes</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => reactMutation.mutate(p.id)}
                  className="inline-flex items-center gap-1.5 text-slate-500 hover:text-brand-600 font-semibold"
                >
                  {p.postType === 'KUDOS' ? (
                    <Heart className="w-3.5 h-3.5" />
                  ) : (
                    <ThumbsUp className="w-3.5 h-3.5" />
                  )}
                  React ({p.reactions.length})
                </button>

                {p.requiresAck && (
                  p.acknowledged ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledged
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => ackMutation.mutate(p.id)}
                      className="px-3 py-1 rounded-lg bg-amber-600 text-white font-semibold"
                    >
                      Acknowledge
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
          {posts.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
              No posts on the company feed yet. Be the first to share an update or kudos!
            </div>
          )}
        </div>
      </div>
    </AppPageShell>
  );
};
