import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import {
  applyToPublicVacancy,
  getPublicVacancyBySlug,
} from '../../lib/recruitment-api';

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const CareerDetailApplyPage: React.FC = () => {
  const { slug = '' } = useParams();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [currentTitle, setCurrentTitle] = useState('');
  const [skills, setSkills] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [consentGiven, setConsentGiven] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{
    applicationCode: string;
    portalToken: string;
  } | null>(null);

  const { data: vacancy, isLoading } = useQuery({
    queryKey: ['public-career-detail', slug],
    queryFn: async () => (await getPublicVacancyBySlug(slug)).data.vacancy,
    enabled: Boolean(slug),
  });

  const applyMutation = useMutation({
    mutationFn: async () => {
      if (!cvFile) throw new Error('Please attach your CV (PDF/DOC/DOCX)');
      const base64Content = await fileToBase64(cvFile);
      const res = await applyToPublicVacancy(slug, {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        location: location.trim() || null,
        currentTitle: currentTitle.trim() || null,
        skills: skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        consentGiven: true,
        cvFile: {
          fileName: cvFile.name,
          mimeType: cvFile.type || 'application/pdf',
          base64Content,
        },
      });
      return res.data;
    },
    onSuccess: (data) => {
      setSubmitted({
        applicationCode: data.applicationCode,
        portalToken: data.portalToken,
      });
      setErrorMsg(null);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err as Error).message ||
        'Application submission failed';
      setErrorMsg(msg);
    },
  });

  if (isLoading) {
    return <div className="p-12 text-center text-sm text-slate-500">Loading job details...</div>;
  }

  if (!vacancy) {
    return (
      <div className="p-12 text-center">
        <p className="text-sm text-slate-500">This vacancy is no longer available.</p>
        <Link to="/careers" className="mt-3 inline-block text-sm text-indigo-600">
          ← Back to open positions
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-6 dark:bg-slate-950">
      <div className="mx-auto max-w-4xl space-y-6">
        <Link
          to="/careers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-500"
        >
          <ArrowLeft className="h-4 w-4" />
          All Open Positions
        </Link>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {vacancy.title}
          </h1>
          <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {vacancy.department.name} · {vacancy.employmentType.replace('_', ' ')} ·{' '}
            {vacancy.workArrangement} {vacancy.location ? `· ${vacancy.location}` : ''}
          </div>

          {vacancy.jdOverview && (
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Overview
              </h3>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">
                {vacancy.jdOverview}
              </p>
            </div>
          )}

          {vacancy.jdResponsibilities && (
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Key Responsibilities
              </h3>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">
                {vacancy.jdResponsibilities}
              </p>
            </div>
          )}

          {vacancy.jdTechnicalSkills.length > 0 && (
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Technical Skills
              </h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {vacancy.jdTechnicalSkills.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {submitted ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center dark:border-emerald-900 dark:bg-emerald-950/40">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h2 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">
              Application Received ({submitted.applicationCode})
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              We have emailed your secure tracking link. You can also open your candidate portal immediately below:
            </p>
            <Link
              to={`/candidate/portal?token=${submitted.portalToken}`}
              className="mt-4 inline-block rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-500"
            >
              Open Candidate Portal
            </Link>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Quick Apply (No Account Required)
            </h2>
            {errorMsg && (
              <div className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Email Address *
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Location
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Current Job Title
                </label>
                <input
                  type="text"
                  value={currentTitle}
                  onChange={(e) => setCurrentTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  CV / Resume (PDF, DOC, DOCX, max 10MB) *
                </label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setCvFile(e.target.files?.[0] ?? null)}
                  className="w-full text-sm text-slate-600 dark:text-slate-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => setConsentGiven(e.target.checked)}
                    className="mt-0.5"
                  />
                  I consent to the processing of my personal data and CV for recruitment purposes.
                </label>
              </div>
            </div>

            <div className="mt-5">
              <button
                type="button"
                disabled={
                  applyMutation.isPending ||
                  !fullName.trim() ||
                  !email.trim() ||
                  !cvFile ||
                  !consentGiven
                }
                onClick={() => applyMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {applyMutation.isPending ? 'Submitting...' : 'Submit Application'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
