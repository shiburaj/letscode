import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    BarChart3,
    Check,
    Copy,
    Eye,
    Globe,
    Lock,
    Plus,
    RefreshCw,
    Save,
    Trash2,
} from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import { DifficultyBadge } from '@/Components/StatusBadge';

interface ClassroomOption {
    id: number;
    name: string;
    section: string | null;
}

interface AttachedTask {
    id: number;
    title: string;
    slug: string;
    difficulty: string;
    label: string;
    points_override: number | null;
    sort_order: number;
    test_cases_count: number;
    default_max_points: number;
}

interface AvailableTask {
    id: number;
    title: string;
    slug: string;
    difficulty: string;
    test_cases_count: number;
    max_points: number;
}

interface EditableCompetition {
    id: number;
    classroom_id: number | null;
    title: string;
    slug: string;
    description: string;
    visibility: 'public' | 'private';
    join_code: string | null;
    scoring_mode: 'points' | 'icpc';
    penalty_minutes: number;
    freeze_leaderboard_minutes: number | null;
    starts_at: string;
    ends_at: string;
    is_published: boolean;
    status: string;
    tasks: AttachedTask[];
}

interface Props {
    competition: EditableCompetition | null;
    classrooms: ClassroomOption[];
    available_tasks: AvailableTask[];
}

function defaultDateTime(addHours: number): string {
    const d = new Date(Date.now() + addHours * 3600 * 1000);
    d.setMinutes(0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function TeacherCompetitionForm({ competition, classrooms, available_tasks }: Props) {
    const isEditing = competition !== null;
    const [copied, setCopied] = useState(false);

    const { data, setData, post, put, processing, errors } = useForm({
        classroom_id: competition?.classroom_id ?? '',
        title: competition?.title ?? '',
        description: competition?.description ?? '',
        visibility: competition?.visibility ?? 'public',
        scoring_mode: competition?.scoring_mode ?? 'points',
        penalty_minutes: competition?.penalty_minutes ?? 20,
        freeze_leaderboard_minutes: competition?.freeze_leaderboard_minutes ?? '',
        starts_at: competition?.starts_at ?? defaultDateTime(1),
        ends_at: competition?.ends_at ?? defaultDateTime(3),
        is_published: competition?.is_published ?? false,
    });

    const attachForm = useForm({
        task_id: available_tasks[0]?.id ?? '',
        label: '',
        points_override: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isEditing && competition) {
            put(`/teacher/competitions/${competition.slug}`);
        } else {
            post('/teacher/competitions');
        }
    };

    const handleRegenerateCode = () => {
        if (!competition) return;
        router.post(`/teacher/competitions/${competition.slug}/regenerate-code`, {}, { preserveScroll: true });
    };

    const copyJoinCode = (code: string) => {
        navigator.clipboard?.writeText(code);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
    };

    const handleAttach = (e: React.FormEvent) => {
        e.preventDefault();
        if (!competition || !attachForm.data.task_id) return;
        attachForm.post(`/teacher/competitions/${competition.slug}/tasks`, {
            preserveScroll: true,
            onSuccess: () => attachForm.reset('label', 'points_override'),
        });
    };

    const handleDetach = (taskSlug: string) => {
        if (!competition || !window.confirm('Remove this task from the competition?')) return;
        router.delete(`/teacher/competitions/${competition.slug}/tasks/${taskSlug}`, {
            preserveScroll: true,
        });
    };

    return (
        <AppLayout>
            <Head title={isEditing ? `Edit: ${competition?.title}` : 'Create Competition'} />
            <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8 animate-fade-up">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/teacher/competitions"
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                                {isEditing ? `Edit: ${competition?.title}` : 'Create New Competition'}
                            </h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Configure schedule, scoring rules, leaderboard freeze, and attach tasks.
                            </p>
                        </div>
                    </div>

                    {isEditing && competition && (
                        <div className="flex items-center gap-2">
                            <Link
                                href={`/competitions/${competition.slug}`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                            >
                                <Eye className="w-4 h-4 text-sky-500" /> Preview
                            </Link>
                            <Link
                                href={`/teacher/competitions/${competition.slug}/leaderboard`}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                                <BarChart3 className="w-4 h-4" /> Live Leaderboard
                            </Link>
                        </div>
                    )}
                </div>

                {/* Competition Details Form */}
                <form
                    onSubmit={handleSubmit}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 space-y-5 shadow-xs"
                >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                Competition Title
                            </label>
                            <input
                                type="text"
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                placeholder="e.g., Spring Coding Championship 2026"
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                                required
                            />
                            {errors.title && <p className="mt-1 text-xs text-rose-500">{errors.title}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                Restrict to Class (optional)
                            </label>
                            <select
                                value={data.classroom_id}
                                onChange={(e) => setData('classroom_id', e.target.value ? Number(e.target.value) : '')}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                            >
                                <option value="">None (Open / By Join Code)</option>
                                {classrooms.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}{c.section ? ` (${c.section})` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                Start Time
                            </label>
                            <input
                                type="datetime-local"
                                value={data.starts_at}
                                onChange={(e) => setData('starts_at', e.target.value)}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                                required
                            />
                            {errors.starts_at && <p className="mt-1 text-xs text-rose-500">{errors.starts_at}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                End Time
                            </label>
                            <input
                                type="datetime-local"
                                value={data.ends_at}
                                onChange={(e) => setData('ends_at', e.target.value)}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white"
                                required
                            />
                            {errors.ends_at && <p className="mt-1 text-xs text-rose-500">{errors.ends_at}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                Scoring Mode
                            </label>
                            <select
                                value={data.scoring_mode}
                                onChange={(e) => setData('scoring_mode', e.target.value as 'points' | 'icpc')}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                            >
                                <option value="points">Points (IOI-style partial + tie-break by time)</option>
                                <option value="icpc">ICPC (Solved count + time + wrong penalty)</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                Wrong Attempt Penalty (min)
                            </label>
                            <input
                                type="number"
                                min="0"
                                max="120"
                                value={data.penalty_minutes}
                                onChange={(e) => setData('penalty_minutes', Number(e.target.value))}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                Freeze Leaderboard (last N min)
                            </label>
                            <input
                                type="number"
                                min="0"
                                max="600"
                                placeholder="Blank = never freeze"
                                value={data.freeze_leaderboard_minutes}
                                onChange={(e) => setData('freeze_leaderboard_minutes', e.target.value)}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                        <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                                Visibility
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setData('visibility', 'public')}
                                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                                        data.visibility === 'public'
                                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                            : 'border-slate-300 dark:border-slate-700 text-slate-500'
                                    }`}
                                >
                                    <Globe className="w-3.5 h-3.5" /> Public
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setData('visibility', 'private')}
                                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                                        data.visibility === 'private'
                                            ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                            : 'border-slate-300 dark:border-slate-700 text-slate-500'
                                    }`}
                                >
                                    <Lock className="w-3.5 h-3.5" /> Private (Join Code)
                                </button>
                            </div>
                            {data.visibility === 'private' && isEditing && competition?.join_code && (
                                <div className="mt-2 flex items-center gap-2 text-xs">
                                    <span className="px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/30 font-mono font-bold text-amber-700 dark:text-amber-300">
                                        {competition.join_code}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => copyJoinCode(competition.join_code!)}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                                    >
                                        {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                                        {copied ? 'Copied' : 'Copy'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleRegenerateCode}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                                    >
                                        <RefreshCw className="w-3 h-3" /> New Code
                                    </button>
                                </div>
                            )}
                        </div>

                        <label className="inline-flex items-center gap-2.5 cursor-pointer pt-5">
                            <input
                                type="checkbox"
                                checked={data.is_published}
                                onChange={(e) => setData('is_published', e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300 text-sky-600"
                            />
                            <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                Publish competition (visible to participants)
                            </span>
                        </label>
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                            Rules &amp; Description (Markdown, optional)
                        </label>
                        <textarea
                            rows={4}
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            placeholder="Share contest rules, tie-breaking notes, prizes..."
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-white"
                        />
                    </div>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={processing}
                            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
                        >
                            <Save className="w-4 h-4" />
                            {processing ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Competition & Add Tasks'}
                        </button>
                    </div>
                </form>

                {/* Attached Tasks Manager */}
                {isEditing && competition && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 space-y-5 shadow-xs">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                                Competition Tasks ({competition.tasks.length})
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Add existing tasks from your task library. Participants&apos; solve times are tracked automatically once the competition starts.
                            </p>
                        </div>

                        {competition.tasks.length > 0 && (
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                                    <tr>
                                        <th className="py-2 w-16">Label</th>
                                        <th className="py-2">Task</th>
                                        <th className="py-2">Difficulty</th>
                                        <th className="py-2 text-right">Points</th>
                                        <th className="py-2 text-right">Remove</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                    {competition.tasks.map((t) => (
                                        <tr key={t.id}>
                                            <td className="py-3 font-mono font-bold text-sky-600 dark:text-sky-400">
                                                {t.label}
                                            </td>
                                            <td className="py-3">
                                                <Link
                                                    href={`/teacher/tasks/${t.slug}/edit`}
                                                    className="font-semibold text-slate-900 dark:text-white hover:underline"
                                                >
                                                    {t.title}
                                                </Link>
                                                <div className="text-xs text-slate-500">{t.test_cases_count} test cases</div>
                                            </td>
                                            <td className="py-3">
                                                <DifficultyBadge difficulty={t.difficulty} />
                                            </td>
                                            <td className="py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300">
                                                {t.points_override ?? t.default_max_points} pts
                                            </td>
                                            <td className="py-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => handleDetach(t.slug)}
                                                    className="p-1.5 rounded text-slate-400 hover:text-rose-500 cursor-pointer"
                                                    title="Remove task from competition"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}

                        {available_tasks.length > 0 ? (
                            <form
                                onSubmit={handleAttach}
                                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                            >
                                <div className="sm:col-span-6">
                                    <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                                        Select Task
                                    </label>
                                    <select
                                        value={attachForm.data.task_id}
                                        onChange={(e) => attachForm.setData('task_id', Number(e.target.value))}
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                                        required
                                    >
                                        <option value="">Choose a task...</option>
                                        {available_tasks.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                {t.title} ({t.difficulty} · {t.max_points} pts)
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                                        Label (auto)
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={10}
                                        placeholder="A, B..."
                                        value={attachForm.data.label}
                                        onChange={(e) => attachForm.setData('label', e.target.value.toUpperCase())}
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-xs uppercase text-slate-900 dark:text-white"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
                                        Points Override
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        placeholder="Default"
                                        value={attachForm.data.points_override}
                                        onChange={(e) => attachForm.setData('points_override', e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <button
                                        type="submit"
                                        disabled={attachForm.processing || !attachForm.data.task_id}
                                        className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                                    >
                                        <Plus className="w-3.5 h-3.5" /> Add
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <p className="text-xs text-slate-500">
                                All your existing tasks are attached.{' '}
                                <Link href="/teacher/tasks/create" className="text-sky-600 dark:text-sky-400 hover:underline">
                                    Create a new task →
                                </Link>
                            </p>
                        )}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
