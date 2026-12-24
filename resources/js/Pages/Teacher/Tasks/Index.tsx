import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { BarChart3, BookOpen, Check, Copy, Edit3, Eye, EyeOff, Globe, Lock, Plus, PlayCircle, Star, Trash2, Users } from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import { DifficultyBadge } from '@/Components/StatusBadge';
import TeacherHelpGuide from '@/Components/TeacherHelpGuide';

interface TeacherTaskItem {
    id: number;
    title: string;
    slug: string;
    difficulty: 'easy' | 'medium' | 'hard';
    is_published: boolean;
    is_task_of_the_day: boolean;
    task_of_the_day_at: string | null;
    visibility: 'public' | 'private';
    access_code: string | null;
    classroom_id: number | null;
    classroom_name: string | null;
    due_at: string | null;
    test_cases_count: number;
    submit_count: number;
    attempted_by: number;
    solved_by: number;
    acceptance_rate: number | null;
    max_points: number;
    created_at: string | null;
}

export default function TeacherTasksIndex({ tasks }: { tasks: TeacherTaskItem[] }) {
    const [copiedId, setCopiedId] = useState<number | null>(null);

    const handleDelete = (task: TeacherTaskItem) => {
        if (!window.confirm(`Delete "${task.title}" and all its test cases and submissions?`)) {
            return;
        }
        router.delete(`/teacher/tasks/${task.slug}`);
    };

    const handleToggleTotd = (task: TeacherTaskItem) => {
        router.post(`/teacher/tasks/${task.slug}/task-of-the-day`, {}, { preserveScroll: true });
    };

    const copyCode = (taskId: number, code: string) => {
        navigator.clipboard?.writeText(code);
        setCopiedId(taskId);
        window.setTimeout(() => setCopiedId(null), 1800);
    };

    return (
        <AppLayout>
            <Head title="Teacher Tasks" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 animate-fade-up">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Teacher Tasks</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                            Manage public/private tasks, 6-digit access codes, class assignments, and test cases.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <Link
                            href="/teacher/classes"
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 transition"
                        >
                            <BookOpen className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                            Manage Classes
                        </Link>
                        <Link
                            href="/teacher/tasks/create"
                            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-sm font-semibold text-white transition shadow-sm"
                        >
                            <Plus className="w-4 h-4" />
                            Create Task
                        </Link>
                    </div>
                </div>

                <div className="mb-6">
                    <TeacherHelpGuide defaultOpen={tasks.length === 0} />
                </div>

                {tasks.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-12 text-center">
                        <p className="text-slate-600 dark:text-slate-300 font-medium">You haven&apos;t created any tasks yet.</p>
                        <Link
                            href="/teacher/tasks/create"
                            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-semibold text-white transition"
                        >
                            <Plus className="w-4 h-4" />
                            Create your first task
                        </Link>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-xs">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                <tr>
                                    <th className="px-4 py-3">Title</th>
                                    <th className="px-4 py-3">Class</th>
                                    <th className="px-4 py-3">Access</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Stats</th>
                                    <th className="px-4 py-3 text-right">Cases / Pts</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                {tasks.map((task) => (
                                    <tr key={task.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                                        <td className="px-4 py-3.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Link
                                                    href={`/teacher/tasks/${task.slug}/edit`}
                                                    className="font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 transition"
                                                >
                                                    {task.title}
                                                </Link>
                                                {task.is_task_of_the_day && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                                                        <Star className="w-3 h-3 fill-current" />
                                                        Task of the Day
                                                    </span>
                                                )}
                                            </div>
                                            <div className="mt-0.5 flex items-center gap-2">
                                                <DifficultyBadge difficulty={task.difficulty} />
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-xs">
                                            {task.classroom_name ? (
                                                <Link
                                                    href={`/teacher/classes/${task.classroom_id}`}
                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-sky-700 dark:text-sky-300 hover:underline"
                                                >
                                                    <BookOpen className="w-3 h-3" />
                                                    {task.classroom_name}
                                                </Link>
                                            ) : (
                                                <span className="text-slate-500">All Students</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            {task.visibility === 'private' ? (
                                                <div className="flex items-center gap-1.5">
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-medium">
                                                        <Lock className="w-3 h-3" />
                                                        Private
                                                    </span>
                                                    {task.access_code && (
                                                        <button
                                                            type="button"
                                                            onClick={() => copyCode(task.id, task.access_code!)}
                                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-mono text-xs text-amber-700 dark:text-amber-200 cursor-pointer"
                                                            title="Copy 6-digit access code"
                                                        >
                                                            {task.access_code}
                                                            {copiedId === task.id ? (
                                                                <Check className="w-3 h-3 text-emerald-500" />
                                                            ) : (
                                                                <Copy className="w-3 h-3 text-slate-400" />
                                                            )}
                                                        </button>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
                                                    <Globe className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" /> Public
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            {task.is_published ? (
                                                <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-300">
                                                    <Eye className="w-3.5 h-3.5" /> Published
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                                                    <EyeOff className="w-3.5 h-3.5" /> Draft
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5">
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
                                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-600 dark:text-slate-300">
                                            {task.test_cases_count} cases ({task.max_points} pts)
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleTotd(task)}
                                                    className={`p-1.5 rounded-md transition cursor-pointer ${
                                                        task.is_task_of_the_day
                                                            ? 'text-amber-500 bg-amber-500/15 hover:bg-amber-500/25'
                                                            : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                                                    }`}
                                                    title={
                                                        task.is_task_of_the_day
                                                            ? 'Remove as Task of the Day'
                                                            : 'Set as Task of the Day'
                                                    }
                                                >
                                                    <Star className={`w-4 h-4 ${task.is_task_of_the_day ? 'fill-current' : ''}`} />
                                                </button>
                                                <Link
                                                    href={`/tasks/${task.slug}`}
                                                    className="p-1.5 rounded-md text-slate-400 hover:text-emerald-500 dark:hover:text-emerald-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                                    title="Test Solution in IDE"
                                                >
                                                    <PlayCircle className="w-4 h-4" />
                                                </Link>
                                                <Link
                                                    href={`/teacher/tasks/${task.slug}/submissions`}
                                                    className="p-1.5 rounded-md text-slate-400 hover:text-amber-500 dark:hover:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                                    title="Submissions & Grades"
                                                >
                                                    <BarChart3 className="w-4 h-4" />
                                                </Link>
                                                <Link
                                                    href={`/teacher/tasks/${task.slug}/edit`}
                                                    className="p-1.5 rounded-md text-slate-400 hover:text-sky-500 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                                    title="Edit Task & Test Cases"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(task)}
                                                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                                    title="Delete Task"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
