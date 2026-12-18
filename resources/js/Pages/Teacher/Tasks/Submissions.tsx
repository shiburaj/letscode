import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Code, Download, XCircle } from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import { VerdictBadge } from '@/Components/StatusBadge';
import { SubmissionItem } from '@/types';

interface GradebookEntry {
    student_id: number;
    student_name: string;
    student_email: string;
    attempts: number;
    best_score: number;
    max_score: number;
    best_verdict: string | null;
    last_submitted_at: string | null;
}

interface Props {
    task: {
        id: number;
        title: string;
        slug: string;
        max_points: number;
    };
    gradebook: GradebookEntry[];
    submissions: SubmissionItem[];
}

export default function TeacherTaskSubmissions({ task, gradebook, submissions }: Props) {
    const [selectedSub, setSelectedSub] = useState<SubmissionItem | null>(submissions[0] ?? null);

    return (
        <AppLayout>
            <Head title={`Submissions: ${task.title}`} />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8 animate-fade-up">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/teacher/tasks"
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900 transition"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{task.title} — Gradebook</h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {gradebook.length} student(s) · {submissions.length} total submission(s) · Max {task.max_points} pts
                            </p>
                        </div>
                    </div>

                    <a
                        href={`/teacher/tasks/${task.slug}/grades/export`}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 transition"
                    >
                        <Download className="w-4 h-4 text-sky-500 dark:text-sky-400" />
                        Export Grades CSV
                    </a>
                </div>

                {/* Gradebook Summary Table */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden shadow-xs">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 font-semibold text-sm text-slate-900 dark:text-white">
                        Student Best Scores
                    </div>
                    {gradebook.length === 0 ? (
                        <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                            No student submissions recorded for this task yet.
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500 dark:text-slate-400">
                                <tr>
                                    <th className="px-4 py-2.5">Student</th>
                                    <th className="px-4 py-2.5">Best Verdict</th>
                                    <th className="px-4 py-2.5 text-right">Attempts</th>
                                    <th className="px-4 py-2.5 text-right">Best Score</th>
                                    <th className="px-4 py-2.5 text-right">Last Submitted</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                {gradebook.map((row) => (
                                    <tr key={row.student_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                        <td className="px-4 py-3">
                                            <div className="font-medium text-slate-900 dark:text-slate-100">{row.student_name}</div>
                                            <div className="text-xs text-slate-500">{row.student_email}</div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <VerdictBadge status="graded" verdict={row.best_verdict} />
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300">
                                            {row.attempts}
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                                            {row.best_score} / {row.max_score}
                                        </td>
                                        <td className="px-4 py-3 text-right text-xs text-slate-500 dark:text-slate-400">
                                            {row.last_submitted_at
                                                ? new Date(row.last_submitted_at).toLocaleString()
                                                : '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Submissions Inspector */}
                {submissions.length > 0 && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden shadow-xs">
                            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 font-semibold text-sm text-slate-900 dark:text-white">
                                Submission Log
                            </div>
                            <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800/80">
                                {submissions.map((sub) => (
                                    <button
                                        key={sub.id}
                                        type="button"
                                        onClick={() => setSelectedSub(sub)}
                                        className={`w-full text-left px-4 py-3 transition cursor-pointer ${
                                            selectedSub?.id === sub.id ? 'bg-sky-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-medium text-sm text-slate-900 dark:text-slate-100">
                                                {sub.student_name}
                                            </span>
                                            <VerdictBadge status={sub.status} verdict={sub.verdict} />
                                        </div>
                                        <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                            <span>{sub.language_name}</span>
                                            <span className="font-mono">
                                                {sub.score}/{sub.max_score} pts ({sub.passed_count}/{sub.total_count})
                                            </span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4 shadow-xs">
                            {selectedSub ? (
                                <>
                                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                                        <div>
                                            <div className="font-semibold text-slate-900 dark:text-white">
                                                {selectedSub.student_name}{' '}
                                                <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">
                                                    ({selectedSub.language_name})
                                                </span>
                                            </div>
                                            <div className="text-xs text-slate-500">
                                                Submitted{' '}
                                                {selectedSub.submitted_at
                                                    ? new Date(selectedSub.submitted_at).toLocaleString()
                                                    : ''}
                                            </div>
                                        </div>
                                        <VerdictBadge status={selectedSub.status} verdict={selectedSub.verdict} />
                                    </div>

                                    <div>
                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                                            <Code className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                                            Submitted Source Code
                                        </div>
                                        <pre className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-800 dark:text-slate-200 overflow-x-auto max-h-64 overflow-y-auto">
                                            {selectedSub.source_code}
                                        </pre>
                                    </div>

                                    <div className="space-y-2">
                                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                            Test Case Breakdown
                                        </div>
                                        {selectedSub.results.map((res) => (
                                            <div
                                                key={res.id}
                                                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs space-y-2"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2 font-semibold">
                                                        {res.passed ? (
                                                            <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                                                        ) : (
                                                            <XCircle className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                                                        )}
                                                        <span className="text-slate-800 dark:text-slate-200">
                                                            Case #{res.case_number} ({res.is_sample ? 'Sample' : 'Hidden'})
                                                        </span>
                                                        <span className="text-slate-500 dark:text-slate-400 font-normal">
                                                            — {res.status_description}
                                                        </span>
                                                    </div>
                                                    <span className="font-mono text-slate-500 dark:text-slate-400">
                                                        {res.points} pts
                                                        {res.time_sec !== null
                                                            ? ` · ${Math.round(res.time_sec * 1000)} ms`
                                                            : ''}
                                                    </span>
                                                </div>

                                                {res.compile_output && (
                                                    <pre className="rounded bg-rose-500/10 p-2 font-mono text-rose-700 dark:text-rose-300 whitespace-pre-wrap">
                                                        {res.compile_output}
                                                    </pre>
                                                )}

                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 font-mono">
                                                    <div>
                                                        <div className="text-[10px] text-slate-500">Stdin</div>
                                                        <pre className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 text-slate-800 dark:text-slate-300 whitespace-pre-wrap">
                                                            {res.stdin || '(empty)'}
                                                        </pre>
                                                    </div>
                                                    <div>
                                                        <div className="text-[10px] text-slate-500">Stdout</div>
                                                        <pre className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                                                            {res.stdout ?? '(empty)'}
                                                        </pre>
                                                    </div>
                                                    <div>
                                                        <div className="text-[10px] text-slate-500">Expected</div>
                                                        <pre className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap">
                                                            {res.expected_output ?? ''}
                                                        </pre>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            ) : null}
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
