import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { BookOpen, Check, Copy, Plus, Users } from 'lucide-react';
import AppLayout from '@/Components/AppLayout';

interface TeacherClassroomItem {
    id: number;
    name: string;
    section: string | null;
    description: string | null;
    join_code: string;
    students_count: number;
    tasks_count: number;
}

export default function TeacherClassesIndex({ classrooms }: { classrooms: TeacherClassroomItem[] }) {
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        section: '',
        description: '',
    });

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        post('/teacher/classes', {
            onSuccess: () => reset(),
        });
    };

    const copyCode = (e: React.MouseEvent, id: number, code: string) => {
        e.preventDefault();
        e.stopPropagation();
        navigator.clipboard?.writeText(code);
        setCopiedId(id);
        window.setTimeout(() => setCopiedId(null), 1800);
    };

    return (
        <AppLayout>
            <Head title="Teacher Classes" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8 animate-fade-up">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Teacher Classes</h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        Create classes and share join codes with students so they can access all tasks assigned to that class.
                    </p>
                </div>

                {/* Create Class Form */}
                <form
                    onSubmit={handleCreate}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4 shadow-xs"
                >
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Create a New Class</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Class Name</label>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                placeholder="e.g., Data Structures & Algorithms"
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                                required
                            />
                            {errors.name && <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">{errors.name}</p>}
                        </div>
                        <div>
                            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Section (optional)</label>
                            <input
                                type="text"
                                value={data.section}
                                onChange={(e) => setData('section', e.target.value)}
                                placeholder="e.g., CS-201 Fall"
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Description (optional)</label>
                            <input
                                type="text"
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                                placeholder="Weekly lab exercises..."
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                            />
                        </div>
                    </div>
                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={processing}
                            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
                        >
                            <Plus className="w-4 h-4" />
                            {processing ? 'Creating...' : 'Create Class'}
                        </button>
                    </div>
                </form>

                {classrooms.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-12 text-center text-sm text-slate-500 dark:text-slate-400">
                        No classes created yet. Use the form above to create your first class.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {classrooms.map((c) => (
                            <div
                                key={c.id}
                                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 flex flex-col justify-between hover:border-sky-400 dark:hover:border-slate-700 hover:-translate-y-0.5 transition shadow-xs"
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="h-9 w-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
                                            <BookOpen className="w-4 h-4" />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={(e) => copyCode(e, c.id, c.join_code)}
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 hover:border-sky-500 font-mono text-xs text-sky-700 dark:text-sky-300 cursor-pointer"
                                            title="Copy class join code"
                                        >
                                            {c.join_code}
                                            {copiedId === c.id ? (
                                                <Check className="w-3 h-3 text-emerald-500 dark:text-emerald-400" />
                                            ) : (
                                                <Copy className="w-3 h-3 text-slate-400" />
                                            )}
                                        </button>
                                    </div>

                                    <Link
                                        href={`/teacher/classes/${c.id}`}
                                        className="mt-3 block text-lg font-bold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400 transition"
                                    >
                                        {c.name}
                                    </Link>
                                    {c.section && <p className="text-xs text-slate-500 dark:text-slate-400">{c.section}</p>}
                                    {c.description && (
                                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{c.description}</p>
                                    )}
                                </div>

                                <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                    <span className="inline-flex items-center gap-1">
                                        <Users className="w-3.5 h-3.5" /> {c.students_count} student(s)
                                    </span>
                                    <span>{c.tasks_count} task(s)</span>
                                    <Link
                                        href={`/teacher/classes/${c.id}`}
                                        className="text-sky-600 dark:text-sky-400 hover:underline font-semibold"
                                    >
                                        Manage →
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
