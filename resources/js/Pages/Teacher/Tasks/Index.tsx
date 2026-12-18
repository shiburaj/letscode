import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { BarChart3, Edit3, Eye, EyeOff, Plus, PlayCircle, Trash2 } from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import { DifficultyBadge } from '@/Components/StatusBadge';

interface TeacherTaskItem {
    id: number;
    title: string;
    slug: string;
    difficulty: 'easy' | 'medium' | 'hard';
    is_published: boolean;
    due_at: string | null;
    test_cases_count: number;
    submit_count: number;
    max_points: number;
    created_at: string | null;
}

export default function TeacherTasksIndex({ tasks }: { tasks: TeacherTaskItem[] }) {
    const handleDelete = (task: TeacherTaskItem) => {
        if (!window.confirm(`Delete "${task.title}" and all its test cases and submissions?`)) {
            return;
        }
        router.delete(`/teacher/tasks/${task.slug}`);
    };

    return (
        <AppLayout>
            <Head title="Teacher Studio" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-white">Teacher Studio</h1>
                        <p className="text-sm text-slate-400 mt-0.5">
                            Create coding tasks, configure sample and hidden test cases, and review student grades.
                        </p>
                    </div>

                    <Link
                        href="/teacher/tasks/create"
                        className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-sm font-semibold text-white transition"
                    >
                        <Plus className="w-4 h-4" />
                        Create Task
                    </Link>
                </div>

                {tasks.length === 0 ? (
                    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-12 text-center">
                        <p className="text-slate-300 font-medium">You haven&apos;t created any tasks yet.</p>
                        <Link
                            href="/teacher/tasks/create"
                            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-semibold text-white transition"
                        >
                            <Plus className="w-4 h-4" />
                            Create your first task
                        </Link>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-800 bg-slate-900 text-xs uppercase tracking-wider text-slate-400">
                                <tr>
                                    <th className="px-4 py-3">Title</th>
                                    <th className="px-4 py-3">Difficulty</th>
                                    <th className="px-4 py-3">Visibility</th>
                                    <th className="px-4 py-3 text-right">Cases / Pts</th>
                                    <th className="px-4 py-3 text-right">Submissions</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/80">
                                {tasks.map((task) => (
                                    <tr key={task.id} className="hover:bg-slate-800/40 transition">
                                        <td className="px-4 py-3.5">
                                            <Link
                                                href={`/teacher/tasks/${task.slug}/edit`}
                                                className="font-semibold text-slate-100 hover:text-sky-400 transition block"
                                            >
                                                {task.title}
                                            </Link>
                                            <span className="text-xs text-slate-500 font-mono">{task.slug}</span>
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <DifficultyBadge difficulty={task.difficulty} />
                                        </td>
                                        <td className="px-4 py-3.5">
                                            {task.is_published ? (
                                                <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                                                    <Eye className="w-3.5 h-3.5" /> Published
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                                                    <EyeOff className="w-3.5 h-3.5" /> Draft
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-300">
                                            {task.test_cases_count} cases ({task.max_points} pts)
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-300">
                                            {task.submit_count}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <Link
                                                    href={`/tasks/${task.slug}`}
                                                    className="p-1.5 rounded-md text-slate-400 hover:text-emerald-300 hover:bg-slate-800 transition"
                                                    title="Test Solution in IDE"
                                                >
                                                    <PlayCircle className="w-4 h-4" />
                                                </Link>
                                                <Link
                                                    href={`/teacher/tasks/${task.slug}/submissions`}
                                                    className="p-1.5 rounded-md text-slate-400 hover:text-amber-300 hover:bg-slate-800 transition"
                                                    title="Submissions & Grades"
                                                >
                                                    <BarChart3 className="w-4 h-4" />
                                                </Link>
                                                <Link
                                                    href={`/teacher/tasks/${task.slug}/edit`}
                                                    className="p-1.5 rounded-md text-slate-400 hover:text-sky-300 hover:bg-slate-800 transition"
                                                    title="Edit Task & Test Cases"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(task)}
                                                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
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
