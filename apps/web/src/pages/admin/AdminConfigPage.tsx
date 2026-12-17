import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Globe, Hash, ListPlus, Mail, Plus, Trash2 } from 'lucide-react';
import { AdminConsoleLayout } from './AdminConsoleLayout';
import {
  createCustomField,
  createHoliday,
  deleteCustomField,
  deleteHoliday,
  deleteSequence,
  getWorkingDays,
  listCompanySettings,
  listCustomFields,
  listSequences,
  NonWorkingDayClockInPolicy,
  updateCompanySetting,
  updateWorkSchedule,
  upsertSequence,
} from '../../lib/admin-console-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

type ConfigSection =
  | 'general'
  | 'working-days'
  | 'notifications'
  | 'sequences'
  | 'custom-fields';

const WEEKDAYS = [
  { day: 1, label: 'Mon' },
  { day: 2, label: 'Tue' },
  { day: 3, label: 'Wed' },
  { day: 4, label: 'Thu' },
  { day: 5, label: 'Fri' },
  { day: 6, label: 'Sat' },
  { day: 7, label: 'Sun' },
];

export const AdminConfigPage: React.FC<{ section: ConfigSection; embedded?: boolean }> = ({
  section,
  embedded = false,
}) => {
  const qc = useQueryClient();
  const [savedMsg, setSavedMsg] = useState('');

  const settingsQuery = useQuery({
    queryKey: ['admin-company-settings'],
    queryFn: () => listCompanySettings().then((r) => r.data.settings),
    enabled: section === 'general' || section === 'notifications',
  });

  const saveSettingMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: Record<string, unknown> }) =>
      updateCompanySetting(key, value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-company-settings'] });
      qc.invalidateQueries({ queryKey: ['asset-assignment-policy'] });
      setSavedMsg('Configuration saved.');
      setTimeout(() => setSavedMsg(''), 3000);
    },
  });

  const [general, setGeneral] = useState({
    defaultLanguage: 'en',
    dateFormat: 'YYYY-MM-DD',
    timeFormat: '24h',
    currency: 'LKR',
    currencyPosition: 'BEFORE',
    weekStartsOn: 'MONDAY',
  });

  const [notifications, setNotifications] = useState({
    fromName: '',
    fromEmail: '',
    notifyOnLeaveRequest: true,
    notifyOnExpenseApproval: true,
    notifyOnAccountLockout: true,
    dailyDigestEnabled: false,
  });

  const [assetSettings, setAssetSettings] = useState({
    allowDirectAssignment: true,
  });

  useEffect(() => {
    if (!settingsQuery.data) return;
    const g = settingsQuery.data.find((s) => s.key === 'company.general_settings')
      ?.value as Partial<typeof general> | undefined;
    if (g) setGeneral((p) => ({ ...p, ...g }));
    const n = settingsQuery.data.find((s) => s.key === 'company.email_notifications')
      ?.value as Partial<typeof notifications> | undefined;
    if (n) setNotifications((p) => ({ ...p, ...n }));
    const a = settingsQuery.data.find((s) => s.key === 'company.asset_management_settings')
      ?.value as Partial<typeof assetSettings> | undefined;
    if (a) setAssetSettings((p) => ({ ...p, ...a }));
  }, [settingsQuery.data]);

  // Working days & holidays
  const workingDaysQuery = useQuery({
    queryKey: ['admin-working-days'],
    queryFn: () => getWorkingDays().then((r) => r.data),
    enabled: section === 'working-days',
  });
  const [newHoliday, setNewHoliday] = useState({
    name: '',
    date: '',
    isOptional: false,
  });
  const createHolidayMutation = useMutation({
    mutationFn: () => createHoliday(newHoliday),
    onSuccess: () => {
      setNewHoliday({ name: '', date: '', isOptional: false });
      qc.invalidateQueries({ queryKey: ['admin-working-days'] });
    },
  });
  const deleteHolidayMutation = useMutation({
    mutationFn: (id: string) => deleteHoliday(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-working-days'] }),
  });
  const updateScheduleMutation = useMutation({
    mutationFn: ({
      id,
      workingDays,
      holidayClockInPolicy,
      weekendClockInPolicy,
    }: {
      id: string;
      workingDays?: number[];
      holidayClockInPolicy?: NonWorkingDayClockInPolicy;
      weekendClockInPolicy?: NonWorkingDayClockInPolicy;
    }) =>
      updateWorkSchedule(id, {
        workingDays,
        holidayClockInPolicy,
        weekendClockInPolicy,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-working-days'] }),
  });

  // Sequences
  const sequencesQuery = useQuery({
    queryKey: ['admin-sequences'],
    queryFn: () => listSequences().then((r) => r.data.sequences),
    enabled: section === 'sequences',
  });
  const [seqForm, setSeqForm] = useState({
    entityType: '',
    prefix: '',
    nextNumber: 1,
    padding: 4,
  });
  const upsertSeqMutation = useMutation({
    mutationFn: () => upsertSequence(seqForm),
    onSuccess: () => {
      setSeqForm({ entityType: '', prefix: '', nextNumber: 1, padding: 4 });
      qc.invalidateQueries({ queryKey: ['admin-sequences'] });
    },
  });
  const deleteSeqMutation = useMutation({
    mutationFn: (id: string) => deleteSequence(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-sequences'] }),
  });

  // Custom fields
  const fieldsQuery = useQuery({
    queryKey: ['admin-custom-fields'],
    queryFn: () => listCustomFields().then((r) => r.data.fields),
    enabled: section === 'custom-fields',
  });
  const [fieldForm, setFieldForm] = useState({
    entityType: 'USER',
    fieldKey: '',
    label: '',
    fieldType: 'TEXT',
    isRequired: false,
  });
  const createFieldMutation = useMutation({
    mutationFn: () => createCustomField(fieldForm),
    onSuccess: () => {
      setFieldForm({
        entityType: 'USER',
        fieldKey: '',
        label: '',
        fieldType: 'TEXT',
        isRequired: false,
      });
      qc.invalidateQueries({ queryKey: ['admin-custom-fields'] });
    },
  });
  const deleteFieldMutation = useMutation({
    mutationFn: (id: string) => deleteCustomField(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-custom-fields'] }),
  });

  return (
    <AdminConsoleLayout embedded={embedded}>
      <div className="space-y-6">
        {savedMsg && (
          <div className="px-4 py-2 rounded-lg bg-emerald-500/10 text-emerald-600 text-xs font-semibold">
            {savedMsg}
          </div>
        )}

        {section === 'general' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Globe className="w-6 h-6 text-indigo-500" />
                Regional, Currency & General Settings
              </h1>
              <p className="text-sm text-slate-500">
                Configure company-wide localization, date/time formats, and currency rules.
              </p>
            </div>
            {settingsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveSettingMutation.mutate({
                    key: 'company.general_settings',
                    value: general,
                  });
                }}
                className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                <label className="space-y-1">
                  <span className="text-xs font-medium">Default Language</span>
                  <select
                    value={general.defaultLanguage}
                    onChange={(e) =>
                      setGeneral((p) => ({ ...p, defaultLanguage: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="en">English (en)</option>
                    <option value="si">Sinhala (si)</option>
                    <option value="ta">Tamil (ta)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium">Date Format</span>
                  <select
                    value={general.dateFormat}
                    onChange={(e) =>
                      setGeneral((p) => ({ ...p, dateFormat: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium">Time Format</span>
                  <select
                    value={general.timeFormat}
                    onChange={(e) =>
                      setGeneral((p) => ({ ...p, timeFormat: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="24h">24-hour (14:30)</option>
                    <option value="12h">12-hour (02:30 PM)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium">Default Currency</span>
                  <input
                    value={general.currency}
                    onChange={(e) =>
                      setGeneral((p) => ({ ...p, currency: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </label>
                <div className="md:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Save Regional Settings
                  </button>
                </div>
              </form>
            )}
            {!settingsQuery.isLoading && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveSettingMutation.mutate({
                    key: 'company.asset_management_settings',
                    value: assetSettings,
                  });
                }}
                className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
              >
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Asset Management Settings
                  </h2>
                  <p className="text-xs text-slate-500">
                    Control whether authorized roles (with the <code>assets.direct_assign</code> permission) can assign assets directly to employees without an approved asset request.
                  </p>
                </div>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assetSettings.allowDirectAssignment}
                    onChange={(e) =>
                      setAssetSettings((p) => ({ ...p, allowDirectAssignment: e.target.checked }))
                    }
                    className="mt-0.5 rounded border-slate-300 dark:border-slate-600"
                  />
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-white">
                      Allow Direct Asset Assignment (without an approved request)
                    </div>
                    <div className="text-xs text-slate-500">
                      When disabled, all asset assignments must fulfill an approved asset request. When enabled, only roles granted <code>assets.direct_assign</code> in Roles &amp; Permissions can perform direct assignments.
                    </div>
                  </div>
                </label>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Save Asset Settings
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {section === 'notifications' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Mail className="w-6 h-6 text-indigo-500" />
                Email & Notification Settings
              </h1>
              <p className="text-sm text-slate-500">
                Configure company sender identity and automated alert triggers.
              </p>
            </div>
            {settingsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveSettingMutation.mutate({
                    key: 'company.email_notifications',
                    value: notifications,
                  });
                }}
                className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="space-y-1">
                    <span className="text-xs font-medium">Sender Display Name</span>
                    <input
                      value={notifications.fromName}
                      onChange={(e) =>
                        setNotifications((p) => ({ ...p, fromName: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-xs font-medium">Sender Email</span>
                    <input
                      value={notifications.fromEmail}
                      onChange={(e) =>
                        setNotifications((p) => ({ ...p, fromEmail: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </label>
                </div>
                <div className="space-y-2">
                  {(
                    [
                      ['notifyOnLeaveRequest', 'Notify managers on new leave requests'],
                      ['notifyOnExpenseApproval', 'Notify employees on expense claim decisions'],
                      ['notifyOnAccountLockout', 'Alert admins when an account is locked out'],
                      ['dailyDigestEnabled', 'Send daily pending-approvals digest email'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={notifications[key]}
                        onChange={(e) =>
                          setNotifications((p) => ({ ...p, [key]: e.target.checked }))
                        }
                      />
                      {label}
                    </label>
                  ))}
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    Save Notification Settings
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {section === 'working-days' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <CalendarDays className="w-6 h-6 text-indigo-500" />
                Working Days & Holidays
              </h1>
              <p className="text-sm text-slate-500">
                Manage standard workweek schedules and company public holidays.
              </p>
            </div>
            {workingDaysQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="space-y-6">
                <div className="space-y-3">
                  {(workingDaysQuery.data?.schedules ?? []).map((s) => (
                    <div
                      key={s.id}
                      className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-sm">{s.name}</p>
                          <p className="text-xs text-slate-500">
                            {s.hoursPerDay} hrs/day {s.isDefault ? '• Default' : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {WEEKDAYS.map((wd) => {
                            const active = s.workingDays.includes(wd.day);
                            return (
                              <button
                                key={wd.day}
                                type="button"
                                onClick={() => {
                                  const next = active
                                    ? s.workingDays.filter((d) => d !== wd.day)
                                    : [...s.workingDays, wd.day].sort();
                                  updateScheduleMutation.mutate({
                                    id: s.id,
                                    workingDays: next,
                                  });
                                }}
                                className={`px-2.5 py-1 rounded text-xs font-semibold transition ${
                                  active
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                                }`}
                              >
                                {wd.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="flex flex-col gap-1 text-xs">
                          <span className="font-medium text-slate-600 dark:text-slate-300">
                            Holiday Clock-In Policy
                          </span>
                          <select
                            value={s.holidayClockInPolicy ?? 'BLOCK'}
                            onChange={(e) =>
                              updateScheduleMutation.mutate({
                                id: s.id,
                                holidayClockInPolicy: e.target.value as NonWorkingDayClockInPolicy,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                          >
                            <option value="BLOCK">Block (Enjoy the holiday)</option>
                            <option value="REQUIRE_APPROVAL">Require Manager Approval (Overtime Pending)</option>
                            <option value="ALLOW_AS_OVERTIME">Allow as Overtime (Auto-Approved)</option>
                          </select>
                        </label>

                        <label className="flex flex-col gap-1 text-xs">
                          <span className="font-medium text-slate-600 dark:text-slate-300">
                            Weekend Clock-In Policy
                          </span>
                          <select
                            value={s.weekendClockInPolicy ?? 'BLOCK'}
                            onChange={(e) =>
                              updateScheduleMutation.mutate({
                                id: s.id,
                                weekendClockInPolicy: e.target.value as NonWorkingDayClockInPolicy,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                          >
                            <option value="BLOCK">Block (Weekend off)</option>
                            <option value="REQUIRE_APPROVAL">Require Manager Approval (Overtime Pending)</option>
                            <option value="ALLOW_AS_OVERTIME">Allow as Overtime (Auto-Approved)</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createHolidayMutation.mutate();
                  }}
                  className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 items-center"
                >
                  <input
                    required
                    placeholder="Holiday Name"
                    value={newHoliday.name}
                    onChange={(e) =>
                      setNewHoliday((p) => ({ ...p, name: e.target.value }))
                    }
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    required
                    type="date"
                    value={newHoliday.date}
                    onChange={(e) =>
                      setNewHoliday((p) => ({ ...p, date: e.target.value }))
                    }
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <label className="flex items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={newHoliday.isOptional}
                      onChange={(e) =>
                        setNewHoliday((p) => ({ ...p, isOptional: e.target.checked }))
                      }
                    />
                    Optional Holiday
                  </label>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
                  >
                    <Plus className="w-4 h-4" />
                    Add Holiday
                  </button>
                </form>

                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {(workingDaysQuery.data?.holidays ?? []).map((h) => (
                    <div
                      key={h.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold">{h.name}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(h.date).toISOString().slice(0, 10)}{' '}
                          {h.isOptional ? '• Optional' : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteHolidayMutation.mutate(h.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {section === 'sequences' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Hash className="w-6 h-6 text-indigo-500" />
                Numbering & ID Sequences
              </h1>
              <p className="text-sm text-slate-500">
                Configure auto-generated prefixes and counters for company records.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                upsertSeqMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3"
            >
              <input
                required
                placeholder="Entity (e.g. TICKET)"
                value={seqForm.entityType}
                onChange={(e) =>
                  setSeqForm((p) => ({ ...p, entityType: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                required
                placeholder="Prefix (e.g. TKT-)"
                value={seqForm.prefix}
                onChange={(e) => setSeqForm((p) => ({ ...p, prefix: e.target.value }))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                type="number"
                min={1}
                placeholder="Next #"
                value={seqForm.nextNumber}
                onChange={(e) =>
                  setSeqForm((p) => ({ ...p, nextNumber: Number(e.target.value) }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                type="number"
                min={1}
                max={10}
                placeholder="Padding"
                value={seqForm.padding}
                onChange={(e) =>
                  setSeqForm((p) => ({ ...p, padding: Number(e.target.value) }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Save Sequence
              </button>
            </form>

            {sequencesQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(sequencesQuery.data ?? []).map((seq) => {
                  const preview = `${seq.prefix}${String(seq.nextNumber).padStart(seq.padding, '0')}${seq.suffix ?? ''}`;
                  return (
                    <div
                      key={seq.id}
                      className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-bold">{seq.entityType}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Preview: <code className="font-mono font-semibold">{preview}</code>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteSeqMutation.mutate(seq.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {section === 'custom-fields' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <ListPlus className="w-6 h-6 text-indigo-500" />
                Custom Fields
              </h1>
              <p className="text-sm text-slate-500">
                Extend Users, Projects, Departments, and Expenses with custom metadata fields.
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createFieldMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3 items-center"
            >
              <select
                value={fieldForm.entityType}
                onChange={(e) =>
                  setFieldForm((p) => ({ ...p, entityType: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="USER">USER</option>
                <option value="PROJECT">PROJECT</option>
                <option value="DEPARTMENT">DEPARTMENT</option>
                <option value="EXPENSE">EXPENSE</option>
              </select>
              <input
                required
                placeholder="Key (e.g. shirt_size)"
                value={fieldForm.fieldKey}
                onChange={(e) =>
                  setFieldForm((p) => ({ ...p, fieldKey: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                required
                placeholder="Label (e.g. T-Shirt Size)"
                value={fieldForm.label}
                onChange={(e) =>
                  setFieldForm((p) => ({ ...p, label: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <select
                value={fieldForm.fieldType}
                onChange={(e) =>
                  setFieldForm((p) => ({ ...p, fieldType: e.target.value }))
                }
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="TEXT">TEXT</option>
                <option value="NUMBER">NUMBER</option>
                <option value="DATE">DATE</option>
                <option value="BOOLEAN">BOOLEAN</option>
              </select>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                Add Field
              </button>
            </form>

            {fieldsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(fieldsQuery.data ?? []).map((f) => (
                  <div
                    key={f.id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-semibold">
                        {f.label}{' '}
                        <code className="text-xs font-mono text-slate-400">
                          ({f.fieldKey})
                        </code>
                      </p>
                      <p className="text-xs text-slate-500">
                        {f.entityType} • {f.fieldType}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteFieldMutation.mutate(f.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {(fieldsQuery.data ?? []).length === 0 && (
                  <p className="p-6 text-xs text-slate-500">No custom fields defined yet.</p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </AdminConsoleLayout>
  );
};
