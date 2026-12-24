import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    BarChart3,
    BookOpen,
    Calendar,
    Check,
    Copy,
    Edit3,
    Eye,
    EyeOff,
    Globe,
    Lock,
    Plus,
    Trash2,
    Trophy,
    Users,
} from 'lucide-react';
import AppLayout from '@/Components/AppLayout';

interface TeacherCompItem {
    id: number;
    title: string;
    slug: string;
    visibility: 'public' | 'private';
    join_code: string | null;
    scoring_mode: 'points' | 'icpc';
    status: 'upcoming' | 'live' | 'ended';
    is_published: boolean;
    starts_at: string;
    ends_at: string;
    teacher_name: string | null;
    classroom_name: string | null;
    tasks_count: number;
    participants_count: number;
}

export default function TeacherCompetitionsIndex({ competitions }: { competitions: TeacherCompItem[] }) {
    const [copiedId, setCopiedId] = useState<number | null>(null);

    const copyCode = (id: number, code: string) => {
        navigator.clipboard?.writeText(code);
        setCopiedId(id);
        window.setTimeout(() => setCopiedId(null), 1800);
    };

    const handleDelete = (c: TeacherCompItem) => {
        if (!window.confirm(`Delete competition "${c.title}"? Underlying tasks will be kept.`)) return;
        router.delete(`/teacher/competitions/${c.slug}`);
    };

    return (
        <AppLayout>
            <Head title="Manage Competitions" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500">
                            <Trophy className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Manage Competitions</h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Schedule coding contests, attach tasks, track participant solve times, and export rankings.
                            </p>
                        </div>
                    </div>

                    <Link
                        href="/teacher/competitions/create"
                        className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-sm font-semibold text-white transition shadow-sm"
                    >
                        <Plus className="w-4 h-4" />
                        Create Competition
                    </Link>
                </div>

                {competitions.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-12 text-center">
                        <p className="text-slate-700 dark:text-slate-300 font-medium">No competitions created yet.</p>
                        <Link
                            href="/teacher/competitions/create"
                            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-semibold text-white"
                        >
                            <Plus className="w-4 h-4" /> Create your first competition
                        </Link>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-xs">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">Competition</th>
                                    <th className="px-4 py-3">Schedule</th>
                                    <th className="px-4 py-3">Access</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Tasks / Joined</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                {competitions.map((c) => (
                                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                        <td className="px-4 py-3.5">
                                            <Link
                                                href={`/teacher/competitions/${c.slug}/edit`}
                                                className="font-semibold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400"
                                            >
                                                {c.title}
                                            </Link>
                                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                                <span className="uppercase font-semibold text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                                                    {c.scoring_mode}
                                                </span>
                                                {c.classroom_name && (
                                                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                                        <BookOpen className="w-3 h-3" /> {c.classroom_name}
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300">
                                            <div className="flex items-center gap-1">
                                                <Calendar className="w-3 h-3 text-slate-400" />
                                                {new Date(c.starts_at).toLocaleString()}
                                            </div>
                                            <div className="text-[11px] text-slate-500 pl-4">
                                                to {new Date(c.ends_at).toLocaleString()}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-xs">
                                            {c.visibility === 'private' ? (
                                                <div className="flex items-center gap-1.5">
                                                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300">
                                                        <Lock className="w-3 h-3" /> Private
                                                    </span>
                                                    {c.join_code && (
                                                        <button
                                                            type="button"
                                                            onClick={() => copyCode(c.id, c.join_code!)}
                                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px] text-amber-700 dark:text-amber-200 cursor-pointer"
                                                        >
                                                            {c.join_code}
                                                            {copiedId === c.id ? (
                                                                <Check className="w-3 h-3 text-emerald-500" />
                                                            ) : (
                                                                <Copy className="w-3 h-3" />
                                                            )}
                                                        </button>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300">
                                                    <Globe className="w-3.5 h-3.5" /> Public
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5 text-xs space-y-1">
                                            <div>
                                                <span
                                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                                                        c.status === 'live'
                                                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                                            : c.status === 'upcoming'
                                                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                                                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                                                    }`}
                                                >
                                                    {c.status}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-1 text-[11px] text-slate-500">
                                                {c.is_published ? (
                                                    <>
                                                        <Eye className="w-3 h-3 text-emerald-500" /> Published
                                                    </>
                                                ) : (
                                                    <>
                                                        <EyeOff className="w-3 h-3" /> Draft
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-600 dark:text-slate-300">
                                            <div>{c.tasks_count} task(s)</div>
                                            <div className="inline-flex items-center gap-1 text-slate-500">
                                                <Users className="w-3 h-3" /> {c.participants_count}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <Link
                                                    href={`/teacher/competitions/${c.slug}/leaderboard`}
                                                    className="p-1.5 rounded text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                    title="Leaderboard & Timing"
                                                >
                                                    <BarChart3 className="w-4 h-4" />
                                                </Link>
                                                <Link
                                                    href={`/teacher/competitions/${c.slug}/edit`}
                                                    className="p-1.5 rounded text-slate-400 hover:text-sky-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                    title="Edit Competition"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(c)}
                                                    className="p-1.5 rounded text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                                    title="Delete Competition"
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
