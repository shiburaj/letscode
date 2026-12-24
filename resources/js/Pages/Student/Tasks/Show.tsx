import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import Editor from '@monaco-editor/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
    AlertTriangle,
    ArrowLeft,
    BarChart3,
    CheckCircle2,
    Clock,
    Cpu,
    ExternalLink,
    History,
    Loader2,
    Play,
    RotateCcw,
    Send,
    Terminal,
    Timer,
    Trophy,
    XCircle,
} from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import ExecutionResultPopup from '@/Components/ExecutionResultPopup';
import { DifficultyBadge, VerdictBadge } from '@/Components/StatusBadge';
import TaskStatsPanel from '@/Components/TaskStatsPanel';
import { useTheme } from '@/hooks/useTheme';
import { formatDuration, formatRemaining, useServerClock } from '@/lib/time';
import { JudgeLanguage, SampleTestCase, SubmissionItem, TaskDetailedStats } from '@/types';

interface TaskDetail {
    id: number;
    title: string;
    slug: string;
    description: string;
    difficulty: string;
    time_limit_sec: number;
    memory_limit_kb: number;
    is_published: boolean;
    due_at: string | null;
    teacher_name: string | null;
    languages: JudgeLanguage[];
    sample_test_cases: SampleTestCase[];
    total_test_cases: number;
    max_points: number;
}

interface CompetitionContext {
    id: number;
    title: string;
    slug: string;
    label: string;
    status: 'upcoming' | 'live' | 'ended';
    starts_at: string;
    ends_at: string;
    server_now: string;
    is_organizer: boolean;
    task_started_at: string | null;
    is_solved: boolean;
    time_taken_seconds: number | null;
    task_elapsed_seconds: number | null;
    run_url: string;
    submit_url: string;
}

interface Props {
    task: TaskDetail;
    submissions: SubmissionItem[];
    task_stats?: TaskDetailedStats | null;
    initial_code: string | null;
    initial_language_id: number | null;
    competition?: CompetitionContext | null;
}

function getCsrfToken(): string {
    return document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
}

export default function StudentTaskShow({
    task,
    submissions: initialSubmissions,
    task_stats = null,
    initial_code,
    initial_language_id,
    competition = null,
}: Props) {
    const { isDark } = useTheme();
    const nowMs = useServerClock(competition?.server_now ?? new Date().toISOString());
    const defaultLanguage = useMemo(() => {
        if (initial_language_id) {
            const match = task.languages.find((l) => l.id === initial_language_id);
            if (match) return match;
        }
        return task.languages[0];
    }, [task.languages, initial_language_id]);

    const [selectedLangId, setSelectedLangId] = useState<number>(defaultLanguage?.id ?? 0);
    const selectedLanguage = useMemo(
        () => task.languages.find((l) => l.id === selectedLangId) ?? task.languages[0],
        [task.languages, selectedLangId]
    );

    const [codeByLang, setCodeByLang] = useState<Record<number, string>>(() => {
        const map: Record<number, string> = {};
        task.languages.forEach((lang) => {
            map[lang.id] = lang.starter_code ?? '';
        });
        if (initial_language_id && initial_code !== null) {
            map[initial_language_id] = initial_code;
        }
        return map;
    });

    const [leftTab, setLeftTab] = useState<'description' | 'submissions' | 'stats'>('description');
    const [consoleTab, setConsoleTab] = useState<'samples' | 'custom' | 'results'>('samples');
    const [customStdin, setCustomStdin] = useState<string>(task.sample_test_cases[0]?.stdin ?? '');
    const [useCustomInput, setUseCustomInput] = useState(false);

    const [submissions, setSubmissions] = useState<SubmissionItem[]>(initialSubmissions);
    const [activeSubmission, setActiveSubmission] = useState<SubmissionItem | null>(null);
    const [popupSubmission, setPopupSubmission] = useState<SubmissionItem | null>(null);
    const [isDispatching, setIsDispatching] = useState(false);
    const [actionError, setActionError] = useState<string | null>(null);
    const [queueWarning, setQueueWarning] = useState(false);

    const pollTimerRef = useRef<number | null>(null);
    const queueStartedAtRef = useRef<number | null>(null);
    const awaitingPopupIdRef = useRef<number | null>(null);

    const currentCode = codeByLang[selectedLangId] ?? '';

    useEffect(() => {
        return () => {
            if (pollTimerRef.current) {
                window.clearTimeout(pollTimerRef.current);
            }
        };
    }, []);

    const pollSubmission = (submissionId: number) => {
        if (pollTimerRef.current) {
            window.clearTimeout(pollTimerRef.current);
        }

        const tick = async () => {
            try {
                const res = await fetch(`/submissions/${submissionId}`, {
                    headers: { Accept: 'application/json' },
                });
                if (!res.ok) return;
                const payload = await res.json();
                const updated: SubmissionItem = payload.submission;
                setActiveSubmission(updated);

                if (updated.mode === 'submit') {
                    setSubmissions((prev) => {
                        const idx = prev.findIndex((s) => s.id === updated.id);
                        if (idx === -1) return [updated, ...prev];
                        const copy = [...prev];
                        copy[idx] = updated;
                        return copy;
                    });
                }

                if (updated.status === 'queued' || updated.status === 'running') {
                    if (
                        updated.status === 'queued' &&
                        queueStartedAtRef.current &&
                        Date.now() - queueStartedAtRef.current > 6000
                    ) {
                        setQueueWarning(true);
                    }
                    pollTimerRef.current = window.setTimeout(tick, 900);
                } else {
                    setQueueWarning(false);
                    if (awaitingPopupIdRef.current === updated.id) {
                        awaitingPopupIdRef.current = null;
                        setPopupSubmission(updated);
                    }
                }
            } catch {
                pollTimerRef.current = window.setTimeout(tick, 1500);
            }
        };

        pollTimerRef.current = window.setTimeout(tick, 600);
    };

    const triggerExecution = async (mode: 'run' | 'submit') => {
        if (!selectedLanguage || isDispatching) return;

        setIsDispatching(true);
        setActionError(null);
        setQueueWarning(false);
        setConsoleTab('results');
        queueStartedAtRef.current = Date.now();

        try {
            const url = competition
                ? mode === 'run'
                    ? competition.run_url
                    : competition.submit_url
                : mode === 'run'
                ? `/tasks/${task.slug}/run`
                : `/tasks/${task.slug}/submit`;
            const body: Record<string, unknown> = {
                judge_language_id: selectedLanguage.id,
                source_code: currentCode,
            };
            if (mode === 'run' && useCustomInput) {
                body.custom_stdin = customStdin;
            }

            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify(body),
            });

            const data = await res.json();
            if (!res.ok) {
                setActionError(data.message || 'Failed to enqueue execution.');
                setIsDispatching(false);
                return;
            }

            const created: SubmissionItem = data.submission;
            awaitingPopupIdRef.current = created.id;
            setPopupSubmission(null);
            setActiveSubmission(created);
            if (mode === 'submit') {
                setSubmissions((prev) => [created, ...prev]);
            }
            pollSubmission(created.id);
        } catch {
            setActionError('Network error while contacting server.');
        } finally {
            setIsDispatching(false);
        }
    };

    const handleResetStarter = () => {
        if (!selectedLanguage) return;
        setCodeByLang((prev) => ({
            ...prev,
            [selectedLanguage.id]: selectedLanguage.starter_code ?? '',
        }));
    };

    const loadPastSubmission = (sub: SubmissionItem) => {
        if (sub.source_code !== undefined) {
            setSelectedLangId(sub.language_id);
            setCodeByLang((prev) => ({ ...prev, [sub.language_id]: sub.source_code ?? '' }));
        }
        setActiveSubmission(sub);
        setConsoleTab('results');
    };

    const isRunning =
        isDispatching || activeSubmission?.status === 'queued' || activeSubmission?.status === 'running';

    const compEndsMs = competition ? new Date(competition.ends_at).getTime() : 0;
    const compLiveStatus = competition
        ? nowMs < new Date(competition.starts_at).getTime()
            ? 'upcoming'
            : nowMs > compEndsMs
            ? 'ended'
            : 'live'
        : null;
    const taskElapsedLiveSec =
        competition?.task_started_at && !competition.is_solved && compLiveStatus === 'live'
            ? Math.max(0, (nowMs - new Date(competition.task_started_at).getTime()) / 1000)
            : competition?.task_elapsed_seconds ?? null;

    return (
        <AppLayout fullHeight>
            <Head title={competition ? `[${competition.label}] ${task.title}` : task.title} />
            {competition && (
                <div className="shrink-0 px-4 sm:px-6 py-2 border-b border-amber-500/30 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-200">
                        <Trophy className="w-4 h-4 text-amber-500" />
                        <Link href={`/competitions/${competition.slug}`} className="hover:underline">
                            {competition.title}
                        </Link>
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 font-mono">
                            Problem {competition.label}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 font-mono">
                        {taskElapsedLiveSec !== null && (
                            <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                                <Clock className="w-3.5 h-3.5" />
                                Task Time: {formatDuration(taskElapsedLiveSec)}
                            </span>
                        )}
                        <span
                            className={`inline-flex items-center gap-1 font-bold ${
                                compLiveStatus === 'live'
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : 'text-rose-600 dark:text-rose-400'
                            }`}
                        >
                            <Timer className="w-3.5 h-3.5" />
                            {compLiveStatus === 'live'
                                ? `${formatRemaining(compEndsMs - nowMs)} left`
                                : compLiveStatus === 'ended'
                                ? 'Competition Ended'
                                : 'Not Started'}
                        </span>
                    </div>
                </div>
            )}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-slate-950">
                {/* Left Pane: Problem Description & Submissions */}
                <section className="lg:col-span-5 flex flex-col min-h-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
                    <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-100/80 dark:bg-slate-900">
                        <div className="flex items-center gap-1">
                            <Link
                                href={competition ? `/competitions/${competition.slug}` : '/tasks'}
                                className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition mr-1"
                                title={competition ? 'Back to competition' : 'Back to problems'}
                            >
                                <ArrowLeft className="w-4 h-4" />
                            </Link>
                            <button
                                type="button"
                                onClick={() => setLeftTab('description')}
                                className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                                    leftTab === 'description'
                                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                }`}
                            >
                                Description
                            </button>
                            <button
                                type="button"
                                onClick={() => setLeftTab('submissions')}
                                className={`px-3 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                                    leftTab === 'submissions'
                                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                }`}
                            >
                                <History className="w-3.5 h-3.5" />
                                Submissions ({submissions.length})
                            </button>
                            {task_stats && (
                                <button
                                    type="button"
                                    onClick={() => setLeftTab('stats')}
                                    className={`px-3 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                                        leftTab === 'stats'
                                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                    }`}
                                >
                                    <BarChart3 className="w-3.5 h-3.5" />
                                    Stats
                                </button>
                            )}
                        </div>

                        {!task.is_published && (
                            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-medium">
                                Draft Preview
                            </span>
                        )}
                    </div>

                    <div className="flex-1 overflow-y-auto p-5">
                        {leftTab === 'description' ? (
                            <div>
                                <div className="flex items-start justify-between gap-3 mb-3">
                                    <h1 className="text-xl font-bold text-slate-900 dark:text-white">{task.title}</h1>
                                    <DifficultyBadge difficulty={task.difficulty} />
                                </div>

                                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mb-5 pb-4 border-b border-slate-200 dark:border-slate-800">
                                    <span className="inline-flex items-center gap-1">
                                        <Clock className="w-3.5 h-3.5" /> {task.time_limit_sec}s limit
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <Cpu className="w-3.5 h-3.5" /> {Math.round(task.memory_limit_kb / 1024)} MB
                                    </span>
                                    <span>
                                        {task.total_test_cases} cases ({task.max_points} pts)
                                    </span>
                                </div>

                                <div className="markdown-body text-sm">
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{task.description}</ReactMarkdown>
                                </div>

                                {task.sample_test_cases.length > 0 && (
                                    <div className="mt-6 space-y-4">
                                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Sample Cases</h3>
                                        {task.sample_test_cases.map((tc) => (
                                            <div
                                                key={tc.id}
                                                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3 text-xs font-mono space-y-2"
                                            >
                                                <div className="text-slate-500 dark:text-slate-400 font-sans font-semibold">
                                                    Example {tc.case_number}
                                                </div>
                                                <div>
                                                    <div className="text-[11px] text-slate-500 uppercase mb-1">Input</div>
                                                    <pre className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-2 text-slate-800 dark:text-slate-200 whitespace-pre-wrap overflow-x-auto">
                                                        {tc.stdin || '(empty)'}
                                                    </pre>
                                                </div>
                                                <div>
                                                    <div className="text-[11px] text-slate-500 uppercase mb-1">
                                                        Expected Output
                                                    </div>
                                                    <pre className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-2 text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap overflow-x-auto">
                                                        {tc.expected_output}
                                                    </pre>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ) : leftTab === 'submissions' ? (
                            <div className="space-y-2.5">
                                {submissions.length === 0 ? (
                                    <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-10">
                                        No submissions yet. Write your solution and click Submit!
                                    </p>
                                ) : (
                                    submissions.map((sub) => (
                                        <button
                                            key={sub.id}
                                            type="button"
                                            onClick={() => loadPastSubmission(sub)}
                                            className="w-full text-left rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 hover:border-sky-400 dark:hover:border-slate-700 p-3 transition cursor-pointer"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <VerdictBadge status={sub.status} verdict={sub.verdict} />
                                                <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                                                    {sub.score} / {sub.max_score} pts
                                                </span>
                                            </div>
                                            <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                                                <span>{sub.language_name}</span>
                                                <span>
                                                    {sub.passed_count}/{sub.total_count} passed
                                                    {sub.max_time_ms !== null ? ` · ${sub.max_time_ms} ms` : ''}
                                                </span>
                                            </div>
                                        </button>
                                    ))
                                )}
                            </div>
                        ) : task_stats ? (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                                            Problem Stats
                                        </h2>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            See how everyone is performing on this problem.
                                        </p>
                                    </div>
                                    {!competition && (
                                        <a
                                            href={`/tasks/${task.slug}/stats`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-sky-500 px-2.5 py-1.5 text-[11px] font-semibold text-sky-600 dark:text-sky-400 transition shrink-0"
                                            title="Open full stats page in a new tab without losing your code"
                                        >
                                            Full Page
                                            <ExternalLink className="w-3 h-3" />
                                        </a>
                                    )}
                                </div>
                                <TaskStatsPanel stats={task_stats} compact />
                            </div>
                        ) : null}
                    </div>
                </section>

                {/* Right Pane: Monaco Editor + Test/Result Console */}
                <section className="lg:col-span-7 flex flex-col min-h-0">
                    {/* Editor Toolbar */}
                    <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <select
                                value={selectedLangId}
                                onChange={(e) => setSelectedLangId(Number(e.target.value))}
                                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
                            >
                                {task.languages.map((lang) => (
                                    <option key={lang.id} value={lang.id}>
                                        {lang.name}
                                    </option>
                                ))}
                            </select>

                            <button
                                type="button"
                                onClick={handleResetStarter}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-transparent hover:bg-slate-200 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 transition cursor-pointer"
                                title="Reset to starter code"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Reset
                            </button>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={isRunning || !selectedLanguage}
                                onClick={() => triggerExecution('run')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold text-slate-800 dark:text-slate-100 transition cursor-pointer"
                            >
                                {isRunning && activeSubmission?.mode === 'run' ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                    <Play className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                                )}
                                {useCustomInput ? 'Run Custom' : 'Run Samples'}
                            </button>

                            <button
                                type="button"
                                disabled={isRunning || !selectedLanguage}
                                onClick={() => triggerExecution('submit')}
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white transition cursor-pointer shadow-sm"
                            >
                                {isRunning && activeSubmission?.mode === 'submit' ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                    <Send className="w-3.5 h-3.5" />
                                )}
                                Submit
                            </button>
                        </div>
                    </div>

                    {/* Monaco Editor */}
                    <div className="flex-1 min-h-[260px]">
                        <Editor
                            height="100%"
                            theme={isDark ? 'vs-dark' : 'light'}
                            language={selectedLanguage?.monaco_language ?? 'plaintext'}
                            value={currentCode}
                            onChange={(val) =>
                                setCodeByLang((prev) => ({
                                    ...prev,
                                    [selectedLangId]: val ?? '',
                                }))
                            }
                            options={{
                                fontSize: 14,
                                fontFamily: 'JetBrains Mono, monospace',
                                minimap: { enabled: false },
                                scrollBeyondLastLine: false,
                                automaticLayout: true,
                                tabSize: 4,
                                padding: { top: 12 },
                            }}
                        />
                    </div>

                    {/* Bottom Console */}
                    <div className="h-64 shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 flex flex-col">
                        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setConsoleTab('samples');
                                        setUseCustomInput(false);
                                    }}
                                    className={`px-2.5 py-1 rounded text-xs font-medium transition cursor-pointer ${
                                        consoleTab === 'samples'
                                            ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                    }`}
                                >
                                    Sample Cases ({task.sample_test_cases.length})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setConsoleTab('custom');
                                        setUseCustomInput(true);
                                    }}
                                    className={`px-2.5 py-1 rounded text-xs font-medium transition cursor-pointer ${
                                        consoleTab === 'custom'
                                            ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                    }`}
                                >
                                    Custom Input
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setConsoleTab('results')}
                                    className={`px-2.5 py-1 rounded text-xs font-medium transition flex items-center gap-1.5 cursor-pointer ${
                                        consoleTab === 'results'
                                            ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white'
                                            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                    }`}
                                >
                                    <Terminal className="w-3.5 h-3.5" />
                                    Test Result
                                </button>
                            </div>

                            <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={useCustomInput}
                                    onChange={(e) => {
                                        setUseCustomInput(e.target.checked);
                                        if (e.target.checked) setConsoleTab('custom');
                                    }}
                                    className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sky-500"
                                />
                                Use Custom Stdin for Run
                            </label>
                        </div>

                        <div className="flex-1 overflow-y-auto p-4">
                            {actionError && (
                                <div className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
                                    {actionError}
                                </div>
                            )}

                            {consoleTab === 'samples' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    {task.sample_test_cases.map((tc) => (
                                        <div
                                            key={tc.id}
                                            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-mono"
                                        >
                                            <div className="text-slate-600 dark:text-slate-400 font-sans font-semibold mb-1.5">
                                                Sample #{tc.case_number}
                                            </div>
                                            <div className="text-[11px] text-slate-500">stdin:</div>
                                            <pre className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap mb-1.5">{tc.stdin}</pre>
                                            <div className="text-[11px] text-slate-500">expected:</div>
                                            <pre className="text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap">
                                                {tc.expected_output}
                                            </pre>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {consoleTab === 'custom' && (
                                <div>
                                    <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1.5">
                                        Custom Standard Input (stdin)
                                    </label>
                                    <textarea
                                        value={customStdin}
                                        onChange={(e) => setCustomStdin(e.target.value)}
                                        rows={5}
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
                                        placeholder="Enter stdin for quick testing..."
                                    />
                                </div>
                            )}

                            {consoleTab === 'results' && (
                                <div>
                                {isDispatching && !activeSubmission?.id ? (
                                        <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 dark:bg-sky-500/10 p-4 space-y-2.5 animate-fade-up">
                                            <div className="flex items-center gap-2.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                <span>Sending your code to Judge0...</span>
                                            </div>
                                            <div className="h-1.5 w-full rounded-full bg-sky-500/20 overflow-hidden">
                                                <div className="h-full w-2/5 rounded-full bg-sky-500 animate-shimmer-slide" />
                                            </div>
                                        </div>
                                    ) : !activeSubmission ? (
                                        <p className="text-xs text-slate-500">
                                            Click <strong>Run Samples</strong> or <strong>Submit</strong> to evaluate your code with Judge0.
                                        </p>
                                    ) : (
                                        <div className="space-y-3">
                                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                                                <div className="flex items-center gap-3">
                                                    <VerdictBadge
                                                        status={activeSubmission.status}
                                                        verdict={activeSubmission.verdict}
                                                    />
                                                    {activeSubmission.status === 'graded' && (
                                                        <span className="text-xs text-slate-700 dark:text-slate-300 font-mono">
                                                            {activeSubmission.passed_count}/{activeSubmission.total_count} passed
                                                            {activeSubmission.mode === 'submit' &&
                                                                ` · Score: ${activeSubmission.score}/${activeSubmission.max_score}`}
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    {activeSubmission.max_time_ms !== null && (
                                                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                                                            Peak: {activeSubmission.max_time_ms} ms ·{' '}
                                                            {activeSubmission.max_memory_kb ?? 0} KB
                                                        </span>
                                                    )}
                                                    {(activeSubmission.status === 'graded' || activeSubmission.status === 'system_error') && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setPopupSubmission(activeSubmission)}
                                                            className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                                                        >
                                                            View Summary
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            {(activeSubmission.status === 'queued' || activeSubmission.status === 'running') && (
                                                <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 dark:bg-sky-500/10 p-3.5 space-y-2 animate-fade-up">
                                                    <div className="flex items-center justify-between text-xs font-semibold text-sky-700 dark:text-sky-300">
                                                        <span className="inline-flex items-center gap-2">
                                                            <Loader2 className="w-4 h-4 animate-spin" />
                                                            {activeSubmission.status === 'queued'
                                                                ? 'Queued — waiting for Judge0 worker...'
                                                                : activeSubmission.mode === 'run'
                                                                ? 'Running your code against sample cases...'
                                                                : 'Grading your solution on all test cases...'}
                                                        </span>
                                                        <span className="font-mono text-[11px] uppercase opacity-80">
                                                            {activeSubmission.status}
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 w-full rounded-full bg-sky-500/20 overflow-hidden">
                                                        <div className="h-full w-2/5 rounded-full bg-sky-500 animate-shimmer-slide" />
                                                    </div>
                                                </div>
                                            )}

                                            {queueWarning && (
                                                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                                                    <AlertTriangle className="w-4 h-4 shrink-0" />
                                                    <span>
                                                        Still waiting in queue. Make sure{' '}
                                                        <code className="font-mono bg-slate-200 dark:bg-slate-900 px-1 rounded">
                                                            php artisan queue:work
                                                        </code>{' '}
                                                        is running.
                                                    </span>
                                                </div>
                                            )}

                                            {activeSubmission.error_message && (
                                                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300 font-mono">
                                                    {activeSubmission.error_message}
                                                </div>
                                            )}

                                            <div className="space-y-2">
                                                {activeSubmission.results.map((res, idx) => (
                                                    <div
                                                        key={res.id}
                                                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs animate-fade-up"
                                                        style={{ animationDelay: `${Math.min(idx, 8) * 55}ms` }}
                                                    >
                                                        <div className="flex items-center justify-between gap-2 mb-1">
                                                            <div className="flex items-center gap-2 font-semibold">
                                                                {res.passed ? (
                                                                    <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                                                                ) : (
                                                                    <XCircle className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                                                                )}
                                                                <span className="text-slate-800 dark:text-slate-200">
                                                                    {res.is_custom
                                                                        ? 'Custom Input Run'
                                                                        : res.is_sample
                                                                        ? `Sample Case #${res.case_number}`
                                                                        : `Hidden Case #${res.case_number}`}
                                                                </span>
                                                                <span className="text-slate-500 dark:text-slate-400 font-normal">
                                                                    — {res.status_description ?? 'Pending'}
                                                                </span>
                                                            </div>
                                                            <span className="font-mono text-slate-500 dark:text-slate-400">
                                                                {res.time_sec !== null
                                                                    ? `${Math.round(res.time_sec * 1000)} ms`
                                                                    : ''}
                                                            </span>
                                                        </div>

                                                        {res.compile_output && (
                                                            <pre className="mt-2 rounded bg-rose-500/10 border border-rose-500/20 p-2 font-mono text-rose-700 dark:text-rose-300 whitespace-pre-wrap overflow-x-auto">
                                                                {res.compile_output}
                                                            </pre>
                                                        )}

                                                        {res.stderr && (
                                                            <pre className="mt-2 rounded bg-amber-500/10 border border-amber-500/20 p-2 font-mono text-amber-700 dark:text-amber-300 whitespace-pre-wrap overflow-x-auto">
                                                                {res.stderr}
                                                            </pre>
                                                        )}

                                                        {(res.is_sample || res.is_custom) && (
                                                            <div className="mt-2 grid grid-cols-1 md:grid-cols-3 gap-2 font-mono">
                                                                <div>
                                                                    <div className="text-[10px] text-slate-500 uppercase">
                                                                        Input
                                                                    </div>
                                                                    <pre className="mt-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 text-slate-800 dark:text-slate-300 whitespace-pre-wrap">
                                                                        {res.stdin || '(empty)'}
                                                                    </pre>
                                                                </div>
                                                                <div>
                                                                    <div className="text-[10px] text-slate-500 uppercase">
                                                                        Your Output
                                                                    </div>
                                                                    <pre className="mt-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                                                                        {res.stdout ?? '(empty)'}
                                                                    </pre>
                                                                </div>
                                                                {!res.is_custom && (
                                                                    <div>
                                                                        <div className="text-[10px] text-slate-500 uppercase">
                                                                            Expected
                                                                        </div>
                                                                        <pre className="mt-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap">
                                                                            {res.expected_output ?? ''}
                                                                        </pre>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </section>
            </div>

            {popupSubmission && (
                <ExecutionResultPopup
                    submission={popupSubmission}
                    onClose={() => setPopupSubmission(null)}
                    onInspectConsole={() => {
                        setPopupSubmission(null);
                        setConsoleTab('results');
                    }}
                    canSubmit={Boolean(selectedLanguage) && !isRunning}
                    onSubmitSolution={() => {
                        setPopupSubmission(null);
                        triggerExecution('submit');
                    }}
                />
            )}
        </AppLayout>
    );
}
