import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Award,
    BarChart3,
    Check,
    Copy,
    Edit3,
    Eye,
    EyeOff,
    Globe,
    Lock,
    Plus,
    RefreshCw,
    Star,
    Trash2,
    UserMinus,
    Users,
} from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import LeaderboardView from '@/Components/LeaderboardView';
import { DifficultyBadge } from '@/Components/StatusBadge';
import { LeaderboardData, PageProps } from '@/types';

interface Props {
    classroom: {
        id: number;
        name: string;
        section: string | null;
        description: string | null;
        join_code: string;
    };
    students: {
        id: number;
        name: string;
        email: string;
        joined_at: string | null;
    }[];
    tasks: {
        id: number;
        title: string;
        slug: string;
        difficulty: string;
        is_published: boolean;
        is_task_of_the_day: boolean;
        visibility: 'public' | 'private';
        access_code: string | null;
        test_cases_count: number;
        max_points: number;
        submit_count: number;
        attempted_by: number;
        solved_by: number;
        acceptance_rate: number | null;
    }[];
    leaderboard: LeaderboardData;
}

export default function TeacherClassShow({ classroom, students, tasks, leaderboard }: Props) {
    const { auth } = usePage<PageProps>().props;
    const [activeTab, setActiveTab] = useState<'tasks' | 'leaderboard' | 'students'>('tasks');
    const [copied, setCopied] = useState(false);

    const handlePeriodChange = (nextPeriod: 'all' | 'month' | 'week') => {
        router.get(
            `/teacher/classes/${classroom.id}`,
            { period: nextPeriod === 'all' ? undefined : nextPeriod },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const copyJoinCode = () => {
        navigator.clipboard?.writeText(classroom.join_code);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
    };

    const handleRegenerateCode = () => {
        if (!window.confirm('Generate a new join code? The old code will stop working.')) return;
        router.post(`/teacher/classes/${classroom.id}/regenerate-code`);
    };

    const handleDeleteClass = () => {
        if (!window.confirm(`Delete class "${classroom.name}"? Tasks will be kept as standalone tasks.`)) return;
        router.delete(`/teacher/classes/${classroom.id}`);
    };

    const handleRemoveStudent = (studentId: number, studentName: string) => {
        if (!window.confirm(`Remove ${studentName} from this class?`)) return;
        router.delete(`/teacher/classes/${classroom.id}/students/${studentId}`);
    };

    return (
        <AppLayout>
            <Head title={`Class: ${classroom.name}`} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8 animate-fade-up">
                {/* Header & Join Code Banner */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-white to-slate-100 dark:from-slate-900 dark:to-slate-950 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs">
                    <div className="flex items-start gap-3">
                        <Link
                            href="/teacher/classes"
                            className="mt-1 p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-900 transition"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{classroom.name}</h1>
                                {classroom.section && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-xs text-sky-700 dark:text-sky-300">
                                        {classroom.section}
                                    </span>
                                )}
                            </div>
                            {classroom.description && (
                                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{classroom.description}</p>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 flex items-center gap-3">
                            <div>
                                <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Class Join Code
                                </div>
                                <div className="font-mono text-lg font-bold tracking-widest text-sky-600 dark:text-sky-300">
                                    {classroom.join_code}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={copyJoinCode}
                                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                                title="Copy join code"
                            >
                                {copied ? <Check className="w-4 h-4 text-emerald-500 dark:text-emerald-400" /> : <Copy className="w-4 h-4" />}
                            </button>
                            <button
                                type="button"
                                onClick={handleRegenerateCode}
                                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                                title="Regenerate join code"
                            >
                                <RefreshCw className="w-4 h-4" />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={handleDeleteClass}
                            className="p-2.5 rounded-lg border border-slate-300 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:border-rose-500/40 transition cursor-pointer"
                            title="Delete class"
                        >
                            <Trash2 className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <button
                        type="button"
                        onClick={() => setActiveTab('tasks')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            activeTab === 'tasks'
                                ? 'bg-sky-600 text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                    >
                        Class Tasks ({tasks.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('leaderboard')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            activeTab === 'leaderboard'
                                ? 'bg-amber-500 text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                    >
                        <Award className="w-3.5 h-3.5" />
                        Top Performers
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('students')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            activeTab === 'students'
                                ? 'bg-sky-600 text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                    >
                        <Users className="w-3.5 h-3.5" />
                        Students ({students.length})
                    </button>
                </div>

                {/* Class Top Performers */}
                {activeTab === 'leaderboard' && (
                    <LeaderboardView
                        performers={leaderboard.performers}
                        summary={leaderboard.summary}
                        myStanding={null}
                        currentUserId={auth.user?.id ?? null}
                        period={leaderboard.period}
                        onPeriodChange={handlePeriodChange}
                        emptyMessage="No enrolled students have submitted solutions for this class yet."
                    />
                )}

                {/* Class Tasks */}
                {activeTab === 'tasks' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden shadow-xs">
                    <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Class Tasks ({tasks.length})</h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Published public tasks here are automatically visible to all enrolled students.
                            </p>
                        </div>
                        <Link
                            href={`/teacher/tasks/create?classroom_id=${classroom.id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white transition"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            Add Class Task
                        </Link>
                    </div>

                    {tasks.length === 0 ? (
                        <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                            No tasks assigned to this class yet.
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500 dark:text-slate-400">
                                <tr>
                                    <th className="px-4 py-2.5">Task</th>
                                    <th className="px-4 py-2.5">Access</th>
                                    <th className="px-4 py-2.5">Status</th>
                                    <th className="px-4 py-2.5">Stats</th>
                                    <th className="px-4 py-2.5 text-right">Cases / Pts</th>
                                    <th className="px-4 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                {tasks.map((task) => (
                                    <tr key={task.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Link
                                                    href={`/teacher/tasks/${task.slug}/edit`}
                                                    className="font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400"
                                                >
                                                    {task.title}
                                                </Link>
                                                {task.is_task_of_the_day && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                                                        <Star className="w-3 h-3 fill-current" /> TOTD
                                                    </span>
                                                )}
                                            </div>
                                            <div className="mt-0.5">
                                                <DifficultyBadge difficulty={task.difficulty} />
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-xs">
                                            {task.visibility === 'private' ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-mono">
                                                    <Lock className="w-3 h-3" /> {task.access_code}
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300">
                                                    <Globe className="w-3.5 h-3.5" /> Class Public
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-xs">
                                            {task.is_published ? (
                                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300">
                                                    <Eye className="w-3.5 h-3.5" /> Published
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-slate-400">
                                                    <EyeOff className="w-3.5 h-3.5" /> Draft
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="space-y-0.5 text-xs font-mono">
                                                <div className="flex items-center gap-2">
                                                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                                                        <Users className="w-3 h-3" />
                                                        {task.solved_by} solved
                                                    </span>
                                                    {task.acceptance_rate !== null && (
                                                        <span className="text-slate-500 dark:text-slate-400">
                                                            {task.acceptance_rate}%
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    {task.attempted_by} tried · {task.submit_count} subs
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300">
                                            {task.test_cases_count} ({task.max_points} pts)
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <Link
                                                    href={`/teacher/tasks/${task.slug}/submissions`}
                                                    className="p-1.5 rounded text-slate-400 hover:text-amber-500 dark:hover:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                    title="Submissions"
                                                >
                                                    <BarChart3 className="w-4 h-4" />
                                                </Link>
                                                <Link
                                                    href={`/teacher/tasks/${task.slug}/edit`}
                                                    className="p-1.5 rounded text-slate-400 hover:text-sky-500 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                    title="Edit"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </Link>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
                )}

                {/* Enrolled Students */}
                {activeTab === 'students' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 overflow-hidden shadow-xs">
                    <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Enrolled Students ({students.length})</h2>
                    </div>

                    {students.length === 0 ? (
                        <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                            No students have joined yet. Share join code{' '}
                            <span className="font-mono text-sky-600 dark:text-sky-300">{classroom.join_code}</span> with your students.
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500 dark:text-slate-400">
                                <tr>
                                    <th className="px-4 py-2.5">Name</th>
                                    <th className="px-4 py-2.5">Email</th>
                                    <th className="px-4 py-2.5 text-right">Joined</th>
                                    <th className="px-4 py-2.5 text-right">Remove</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                {students.map((s) => (
                                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">{s.name}</td>
                                        <td className="px-4 py-3 text-xs text-slate-400">{s.email}</td>
                                        <td className="px-4 py-3 text-right text-xs text-slate-500">
                                            {s.joined_at ? new Date(s.joined_at).toLocaleDateString() : '—'}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveStudent(s.id, s.name)}
                                                className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                                                title="Remove student"
                                            >
                                                <UserMinus className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
                )}
            </div>
        </AppLayout>
    );
}
