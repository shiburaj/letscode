import React, { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import Editor from '@monaco-editor/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
    ArrowLeft,
    BarChart3,
    Check,
    Copy,
    Eye,
    EyeOff,
    Globe,
    Lock,
    PlayCircle,
    Plus,
    RefreshCw,
    Save,
    Trash2,
    Upload,
} from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import { DifficultyBadge } from '@/Components/StatusBadge';
import { useTheme } from '@/hooks/useTheme';
import { JudgeLanguage, TeacherTestCase } from '@/types';

interface ClassroomOption {
    id: number;
    name: string;
    section: string | null;
}

interface EditableTask {
    id: number;
    classroom_id: number | null;
    title: string;
    slug: string;
    description: string;
    difficulty: 'easy' | 'medium' | 'hard';
    time_limit_sec: number;
    memory_limit_kb: number;
    is_published: boolean;
    visibility: 'public' | 'private';
    access_code: string | null;
    due_at: string | null;
    languages: {
        id: number;
        name: string;
        monaco_language: string;
        starter_code: string;
    }[];
    test_cases: TeacherTestCase[];
}

interface Props {
    task: EditableTask | null;
    available_languages: JudgeLanguage[];
    classrooms: ClassroomOption[];
    default_classroom_id: number | null;
}

export default function TeacherTaskForm({ task, available_languages, classrooms, default_classroom_id }: Props) {
    const isEditing = task !== null;
    const { isDark } = useTheme();
    const [copiedCode, setCopiedCode] = useState(false);

    const initialSelectedLangs = useMemo(() => {
        if (task) {
            return task.languages.map((l) => ({ id: l.id, starter_code: l.starter_code ?? '' }));
        }
        const defaults = available_languages.filter((l) => [71, 54, 63].includes(l.judge0_id));
        const picked = defaults.length > 0 ? defaults : available_languages.slice(0, 2);
        return picked.map((l) => ({ id: l.id, starter_code: l.default_template ?? '' }));
    }, [task, available_languages]);

    const { data, setData, post, put, processing, errors } = useForm({
        classroom_id: task?.classroom_id ?? default_classroom_id ?? '',
        title: task?.title ?? '',
        description:
            task?.description ??
            'Describe the problem statement here.\n\n### Input Format\n- ...\n\n### Output Format\n- ...\n',
        difficulty: task?.difficulty ?? 'easy',
        time_limit_sec: task?.time_limit_sec ?? 2,
        memory_limit_kb: task?.memory_limit_kb ?? 128000,
        is_published: task?.is_published ?? false,
        visibility: task?.visibility ?? 'public',
        due_at: task?.due_at ?? '',
        languages: initialSelectedLangs,
    });

    const [previewMarkdown, setPreviewMarkdown] = useState(false);
    const [activeStarterLangId, setActiveStarterLangId] = useState<number>(
        initialSelectedLangs[0]?.id ?? available_languages[0]?.id ?? 0
    );

    const tcForm = useForm({
        stdin: '',
        expected_output: '',
        is_sample: false,
        points: 25,
    });

    const [importFiles, setImportFiles] = useState<FileList | null>(null);
    const [importPoints, setImportPoints] = useState(10);
    const [importSample, setImportSample] = useState(false);
    const [importing, setImporting] = useState(false);

    const toggleLanguage = (lang: JudgeLanguage) => {
        const exists = data.languages.some((l) => l.id === lang.id);
        if (exists) {
            const next = data.languages.filter((l) => l.id !== lang.id);
            setData('languages', next);
            if (activeStarterLangId === lang.id && next.length > 0) {
                setActiveStarterLangId(next[0].id);
            }
        } else {
            const next = [...data.languages, { id: lang.id, starter_code: lang.default_template ?? '' }];
            setData('languages', next);
            setActiveStarterLangId(lang.id);
        }
    };

    const updateStarterCode = (langId: number, code: string) => {
        setData(
            'languages',
            data.languages.map((l) => (l.id === langId ? { ...l, starter_code: code } : l))
        );
    };

    const handleSubmitTask = (e: React.FormEvent) => {
        e.preventDefault();
        if (isEditing && task) {
            put(`/teacher/tasks/${task.slug}`);
        } else {
            post('/teacher/tasks');
        }
    };

    const handleRegenerateCode = () => {
        if (!task) return;
        router.post(`/teacher/tasks/${task.slug}/regenerate-code`, {}, { preserveScroll: true });
    };

    const copyAccessCode = (code: string) => {
        navigator.clipboard?.writeText(code);
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1800);
    };

    const handleAddTestCase = (e: React.FormEvent) => {
        e.preventDefault();
        if (!task) return;
        tcForm.post(`/teacher/tasks/${task.slug}/test-cases`, {
            preserveScroll: true,
            onSuccess: () => tcForm.reset('stdin', 'expected_output'),
        });
    };

    const handleToggleSample = (tc: TeacherTestCase) => {
        if (!task) return;
        router.put(
            `/teacher/tasks/${task.slug}/test-cases/${tc.id}`,
            {
                stdin: tc.stdin,
                expected_output: tc.expected_output,
                is_sample: !tc.is_sample,
                points: tc.points,
            },
            { preserveScroll: true }
        );
    };

    const handleDeleteTestCase = (tc: TeacherTestCase) => {
        if (!task || !window.confirm('Remove this test case?')) return;
        router.delete(`/teacher/tasks/${task.slug}/test-cases/${tc.id}`, {
            preserveScroll: true,
        });
    };

    const handleBulkImport = (e: React.FormEvent) => {
        e.preventDefault();
        if (!task || !importFiles || importFiles.length === 0) return;

        setImporting(true);
        const formData = new FormData();
        Array.from(importFiles).forEach((file) => formData.append('files[]', file));
        formData.append('points', String(importPoints));
        formData.append('is_sample', importSample ? '1' : '0');

        router.post(`/teacher/tasks/${task.slug}/test-cases/import`, formData, {
            preserveScroll: true,
            forceFormData: true,
            onFinish: () => setImporting(false),
        });
    };

    const activeStarterEntry = data.languages.find((l) => l.id === activeStarterLangId);
    const activeStarterLangMeta = available_languages.find((l) => l.id === activeStarterLangId);

    return (
        <AppLayout>
            <Head title={isEditing ? `Edit: ${task?.title}` : 'Create Task'} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8 animate-fade-up">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/teacher/tasks"
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-900 transition"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
                                {isEditing ? `Edit Task: ${task?.title}` : 'Create New Coding Task'}
                            </h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                Configure visibility (public/private), class assignment, limits, languages, and test cases.
                            </p>
                        </div>
                    </div>

                    {isEditing && task && (
                        <div className="flex items-center gap-2">
                            <Link
                                href={`/tasks/${task.slug}`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition"
                            >
                                <PlayCircle className="w-4 h-4" />
                                Test Solution
                            </Link>
                            <Link
                                href={`/teacher/tasks/${task.slug}/submissions`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
                            >
                                <BarChart3 className="w-4 h-4" />
                                Submissions
                            </Link>
                        </div>
                    )}
                </div>

                {/* Task Details Form */}
                <form onSubmit={handleSubmitTask} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 space-y-6 shadow-xs">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                        <div className="md:col-span-6">
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Title</label>
                            <input
                                type="text"
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                                required
                            />
                            {errors.title && <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">{errors.title}</p>}
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Difficulty</label>
                            <select
                                value={data.difficulty}
                                onChange={(e) => setData('difficulty', e.target.value as 'easy' | 'medium' | 'hard')}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                            >
                                <option value="easy">Easy</option>
                                <option value="medium">Medium</option>
                                <option value="hard">Hard</option>
                            </select>
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Time Limit (s)</label>
                            <input
                                type="number"
                                step="0.5"
                                min="0.5"
                                max="15"
                                value={data.time_limit_sec}
                                onChange={(e) => setData('time_limit_sec', Number(e.target.value))}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Memory (KB)</label>
                            <input
                                type="number"
                                step="1000"
                                min="16000"
                                max="512000"
                                value={data.memory_limit_kb}
                                onChange={(e) => setData('memory_limit_kb', Number(e.target.value))}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                            />
                        </div>
                    </div>

                    {/* Class Assignment, Visibility & Publish */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4">
                        <div className="md:col-span-4">
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Assign to Class</label>
                            <select
                                value={data.classroom_id}
                                onChange={(e) => setData('classroom_id', e.target.value ? Number(e.target.value) : '')}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                            >
                                <option value="">None (Standalone / All Students)</option>
                                {classrooms.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}{c.section ? ` (${c.section})` : ''}
                                    </option>
                                ))}
                            </select>
                            <p className="mt-1 text-[11px] text-slate-500">
                                Public class tasks are visible only to students enrolled in that class.
                            </p>
                        </div>

                        <div className="md:col-span-5">
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Task Visibility</label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setData('visibility', 'public')}
                                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                                        data.visibility === 'public'
                                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    <Globe className="w-3.5 h-3.5" />
                                    Public
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setData('visibility', 'private')}
                                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                                        data.visibility === 'private'
                                            ? 'border-amber-500/60 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    <Lock className="w-3.5 h-3.5" />
                                    Private (6-digit code)
                                </button>
                            </div>

                            {data.visibility === 'private' && (
                                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                                    {isEditing && task?.access_code ? (
                                        <>
                                            <span className="text-slate-500 dark:text-slate-400">Access Code:</span>
                                            <span className="px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/30 font-mono font-bold tracking-widest text-amber-700 dark:text-amber-300">
                                                {task.access_code}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => copyAccessCode(task.access_code!)}
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                                            >
                                                {copiedCode ? <Check className="w-3 h-3 text-emerald-500 dark:text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                                {copiedCode ? 'Copied' : 'Copy'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleRegenerateCode}
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                                                title="Generate a new 6-digit code"
                                            >
                                                <RefreshCw className="w-3 h-3" />
                                                New Code
                                            </button>
                                        </>
                                    ) : (
                                        <span className="text-[11px] text-amber-600 dark:text-amber-300/90">
                                            A unique 6-digit access code will be generated when you save.
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="md:col-span-3 space-y-3">
                            <div>
                                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                                    Due Date (optional)
                                </label>
                                <input
                                    type="datetime-local"
                                    value={data.due_at}
                                    onChange={(e) => setData('due_at', e.target.value)}
                                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                                />
                            </div>
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={data.is_published}
                                    onChange={(e) => setData('is_published', e.target.checked)}
                                    className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sky-500"
                                />
                                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                                    Published
                                </span>
                            </label>
                        </div>
                    </div>

                    {/* Problem Description Markdown */}
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                Problem Description (Markdown)
                            </label>
                            <button
                                type="button"
                                onClick={() => setPreviewMarkdown((v) => !v)}
                                className="text-xs text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                            >
                                {previewMarkdown ? 'Edit Markdown' : 'Preview Markdown'}
                            </button>
                        </div>

                        {previewMarkdown ? (
                            <div className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 min-h-[200px] markdown-body text-sm">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.description}</ReactMarkdown>
                            </div>
                        ) : (
                            <textarea
                                rows={8}
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
                                required
                            />
                        )}
                        {errors.description && <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">{errors.description}</p>}
                    </div>

                    {/* Allowed Languages & Starter Code */}
                    <div className="space-y-3">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Allowed Languages ({data.languages.length} selected)
                        </label>
                        {errors.languages && <p className="text-xs text-rose-500 dark:text-rose-400">{errors.languages}</p>}

                        <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                            {available_languages.map((lang) => {
                                const selected = data.languages.some((l) => l.id === lang.id);
                                return (
                                    <button
                                        key={lang.id}
                                        type="button"
                                        onClick={() => toggleLanguage(lang)}
                                        className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs text-left transition cursor-pointer ${
                                            selected
                                                ? 'border-sky-500/60 bg-sky-500/15 text-sky-700 dark:text-sky-200'
                                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                        }`}
                                    >
                                        <span
                                            className={`h-3.5 w-3.5 rounded flex items-center justify-center shrink-0 ${
                                                selected ? 'bg-sky-500 text-white' : 'border border-slate-300 dark:border-slate-700'
                                            }`}
                                        >
                                            {selected && <Check className="w-2.5 h-2.5" />}
                                        </span>
                                        <span className="truncate">{lang.name}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {data.languages.length > 0 && (
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
                                <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center gap-1.5">
                                    <span className="text-xs text-slate-500 dark:text-slate-400 mr-2">Starter Code:</span>
                                    {data.languages.map((entry) => {
                                        const meta = available_languages.find((a) => a.id === entry.id);
                                        return (
                                            <button
                                                key={entry.id}
                                                type="button"
                                                onClick={() => setActiveStarterLangId(entry.id)}
                                                className={`px-2.5 py-1 rounded text-xs font-medium transition cursor-pointer ${
                                                    activeStarterLangId === entry.id
                                                        ? 'bg-sky-600 text-white'
                                                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                                }`}
                                            >
                                                {meta?.name ?? `Lang #${entry.id}`}
                                            </button>
                                        );
                                    })}
                                </div>
                                {activeStarterEntry && (
                                    <div className="h-52">
                                        <Editor
                                            height="100%"
                                            theme={isDark ? 'vs-dark' : 'light'}
                                            language={activeStarterLangMeta?.monaco_language ?? 'plaintext'}
                                            value={activeStarterEntry.starter_code}
                                            onChange={(val) => updateStarterCode(activeStarterEntry.id, val ?? '')}
                                            options={{
                                                fontSize: 13,
                                                minimap: { enabled: false },
                                                scrollBeyondLastLine: false,
                                                automaticLayout: true,
                                            }}
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end">
                        <button
                            type="submit"
                            disabled={processing}
                            className="inline-flex items-center gap-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
                        >
                            <Save className="w-4 h-4" />
                            {processing ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Task & Continue'}
                        </button>
                    </div>
                </form>

                {/* Test Case Manager */}
                {isEditing && task && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 space-y-6 shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                                    Test Cases ({task.test_cases.length})
                                </h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Sample cases are visible to students for testing. Hidden cases are used only for grading.
                                </p>
                            </div>
                            <div className="text-xs font-mono text-slate-700 dark:text-slate-300">
                                Total Points: {task.test_cases.reduce((acc, tc) => acc + tc.points, 0)}
                            </div>
                        </div>

                        {task.test_cases.length > 0 && (
                            <div className="space-y-3">
                                {task.test_cases.map((tc, index) => (
                                    <div
                                        key={tc.id}
                                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5">
                                                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                                    Case #{index + 1}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleSample(tc)}
                                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer ${
                                                        tc.is_sample
                                                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                                                    }`}
                                                >
                                                    {tc.is_sample ? (
                                                        <>
                                                            <Eye className="w-3 h-3" /> Sample (Visible)
                                                        </>
                                                    ) : (
                                                        <>
                                                            <EyeOff className="w-3 h-3" /> Hidden
                                                        </>
                                                    )}
                                                </button>
                                                <span className="text-xs font-mono text-amber-600 dark:text-amber-300">
                                                    {tc.points} pts
                                                </span>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => handleDeleteTestCase(tc)}
                                                className="p-1 rounded text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-slate-200 dark:hover:bg-slate-900 transition cursor-pointer"
                                                title="Delete test case"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
                                            <div>
                                                <div className="text-[10px] uppercase text-slate-500 mb-1">Stdin</div>
                                                <pre className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 text-slate-800 dark:text-slate-200 whitespace-pre-wrap max-h-32 overflow-y-auto">
                                                    {tc.stdin || '(empty)'}
                                                </pre>
                                            </div>
                                            <div>
                                                <div className="text-[10px] uppercase text-slate-500 mb-1">
                                                    Expected Output
                                                </div>
                                                <pre className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap max-h-32 overflow-y-auto">
                                                    {tc.expected_output}
                                                </pre>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Add Single Test Case */}
                        <form
                            onSubmit={handleAddTestCase}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-4 space-y-4"
                        >
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Add Test Case</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Stdin</label>
                                    <textarea
                                        rows={3}
                                        value={tcForm.data.stdin}
                                        onChange={(e) => tcForm.setData('stdin', e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 font-mono text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                                        placeholder="Input lines..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Expected Output</label>
                                    <textarea
                                        rows={3}
                                        value={tcForm.data.expected_output}
                                        onChange={(e) => tcForm.setData('expected_output', e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 font-mono text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                                        placeholder="Expected stdout..."
                                        required
                                    />
                                    {tcForm.errors.expected_output && (
                                        <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">{tcForm.errors.expected_output}</p>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex items-center gap-4">
                                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={tcForm.data.is_sample}
                                            onChange={(e) => tcForm.setData('is_sample', e.target.checked)}
                                            className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sky-500"
                                        />
                                        Sample (visible to students)
                                    </label>

                                    <div className="flex items-center gap-2 text-xs">
                                        <span className="text-slate-600 dark:text-slate-400">Points:</span>
                                        <input
                                            type="number"
                                            min="0"
                                            max="1000"
                                            value={tcForm.data.points}
                                            onChange={(e) => tcForm.setData('points', Number(e.target.value))}
                                            className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-white"
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={tcForm.processing}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    Add Test Case
                                </button>
                            </div>
                        </form>

                        {/* Bulk .in / .out Upload */}
                        <form
                            onSubmit={handleBulkImport}
                            className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/40 p-4 flex flex-wrap items-center justify-between gap-4"
                        >
                            <div>
                                <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                    Bulk Import (.in / .out pairs)
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Select matching pairs like <code>01.in</code> + <code>01.out</code> (or <code>.ans</code>).
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <input
                                    type="file"
                                    multiple
                                    accept=".in,.out,.ans,.txt"
                                    onChange={(e) => setImportFiles(e.target.files)}
                                    className="text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:rounded file:border-0 file:bg-slate-200 dark:file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-300 dark:hover:file:bg-slate-700"
                                />
                                <input
                                    type="number"
                                    min="0"
                                    value={importPoints}
                                    onChange={(e) => setImportPoints(Number(e.target.value))}
                                    className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-white"
                                    title="Points per case"
                                />
                                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                                    <input
                                        type="checkbox"
                                        checked={importSample}
                                        onChange={(e) => setImportSample(e.target.checked)}
                                    />
                                    Sample
                                </label>
                                <button
                                    type="submit"
                                    disabled={importing || !importFiles?.length}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white transition cursor-pointer"
                                >
                                    <Upload className="w-3.5 h-3.5" />
                                    {importing ? 'Importing...' : 'Import'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
