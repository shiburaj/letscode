import React, { useEffect, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
    ArrowLeft,
    CheckCircle2,
    Clock,
    Lock,
    Snowflake,
    Timer,
    Trophy,
    Users,
} from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import { DifficultyBadge } from '@/Components/StatusBadge';
import { formatDuration, formatRemaining, useServerClock } from '@/lib/time';

interface CompTaskItem {
    id: number;
    label: string;
    title: string;
    slug: string;
    difficulty: string;
    test_cases_count: number;
    max_points: number;
    is_solved: boolean;
    best_score: number;
    attempts_count: number;
    started_at: string | null;
    completed_at: string | null;
    time_taken_seconds: number | null;
    task_elapsed_seconds: number | null;
}

interface LeaderboardTaskCell {
    task_id: number;
    label: string;
    is_solved: boolean;
    score: number;
    max_score: number;
    attempts: number;
    wrong_attempts: number;
    time_taken_seconds: number | null;
    task_elapsed_seconds: number | null;
    penalty_seconds: number;
}

interface LeaderboardRow {
    rank: number;
    user_id: number;
    name: string;
    solved_count: number;
    total_score: number;
    total_time_seconds: number;
    total_task_elapsed_seconds: number;
    total_penalty_seconds: number;
    total_attempts: number;
    tasks: LeaderboardTaskCell[];
}

interface Props {
    competition: {
        id: number;
        title: string;
        slug: string;
        description: string | null;
        visibility: 'public' | 'private';
        scoring_mode: 'points' | 'icpc';
        penalty_minutes: number;
        freeze_leaderboard_minutes: number | null;
        is_frozen: boolean;
        status: 'upcoming' | 'live' | 'ended';
        starts_at: string;
        ends_at: string;
        teacher_name: string | null;
        classroom_name: string | null;
        participants_count: number;
        tasks_count: number;
        has_joined: boolean;
        is_organizer: boolean;
    };
    tasks: CompTaskItem[];
    leaderboard: LeaderboardRow[];
    leaderboard_tasks: { id: number; label: string; title: string; max_points: number }[];
    server_now: string;
}

export default function StudentCompetitionShow({
    competition,
    tasks,
    leaderboard: initialLeaderboard,
    leaderboard_tasks,
    server_now,
}: Props) {
    const nowMs = useServerClock(server_now);
    const [tab, setTab] = useState<'tasks' | 'leaderboard'>('tasks');
    const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>(initialLeaderboard);
    const [isFrozen, setIsFrozen] = useState(competition.is_frozen);

    const startsMs = new Date(competition.starts_at).getTime();
    const endsMs = new Date(competition.ends_at).getTime();
    const liveStatus: 'upcoming' | 'live' | 'ended' =
        nowMs < startsMs ? 'upcoming' : nowMs > endsMs ? 'ended' : 'live';

    useEffect(() => {
        if (liveStatus !== 'live' && tab !== 'leaderboard') return;

        const id = window.setInterval(async () => {
            try {
                const res = await fetch(`/competitions/${competition.slug}/leaderboard`, {
                    headers: { Accept: 'application/json' },
                });
                if (!res.ok) return;
                const data = await res.json();
                setLeaderboard(data.leaderboard ?? []);
                setIsFrozen(Boolean(data.is_frozen));
            } catch {
                // ignore transient network errors
            }
        }, 10000);

        return () => window.clearInterval(id);
    }, [competition.slug, liveStatus, tab]);

    const handleRegister = () => {
        router.post(`/competitions/${competition.slug}/join`, {}, { preserveScroll: true });
    };

    const canSeeTasks = competition.is_organizer || liveStatus !== 'upcoming';

    return (
        <AppLayout>
            <Head title={competition.title} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up">
                {/* Banner */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-white to-slate-100 dark:from-slate-900 dark:to-slate-950 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs">
                    <div className="flex items-start gap-3">
                        <Link
                            href="/competitions"
                            className="mt-1 p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase border ${
                                        liveStatus === 'live'
                                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                            : liveStatus === 'upcoming'
                                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                                    }`}
                                >
                                    {liveStatus === 'live' && (
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    )}
                                    {liveStatus}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-[11px] font-semibold uppercase text-slate-700 dark:text-slate-300">
                                    {competition.scoring_mode === 'icpc'
                                        ? `ICPC Mode (+${competition.penalty_minutes}m penalty)`
                                        : 'Points Mode'}
                                </span>
                            </div>

                            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{competition.title}</h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-3">
                                <span>By {competition.teacher_name ?? 'Organizer'}</span>
                                <span className="inline-flex items-center gap-1">
                                    <Users className="w-3.5 h-3.5" /> {competition.participants_count} participants
                                </span>
                                <span>{competition.tasks_count} task(s)</span>
                            </p>
                        </div>
                    </div>

                    {/* Countdown Timer */}
                    <div className="flex flex-col sm:items-end gap-2 shrink-0">
                        <div className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-5 py-3 text-center">
                            <div className="text-[10px] uppercase tracking-wider text-slate-500 flex items-center justify-center gap-1">
                                <Timer className="w-3 h-3" />
                                {liveStatus === 'upcoming'
                                    ? 'Starts In'
                                    : liveStatus === 'live'
                                    ? 'Time Remaining'
                                    : 'Contest Ended'}
                            </div>
                            <div
                                className={`font-mono text-2xl font-bold tracking-wider mt-0.5 ${
                                    liveStatus === 'live'
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : liveStatus === 'upcoming'
                                        ? 'text-sky-600 dark:text-sky-400'
                                        : 'text-slate-500'
                                }`}
                            >
                                {liveStatus === 'upcoming'
                                    ? formatRemaining(startsMs - nowMs)
                                    : liveStatus === 'live'
                                    ? formatRemaining(endsMs - nowMs)
                                    : '00:00:00'}
                            </div>
                        </div>

                        {!competition.has_joined && !competition.is_organizer && liveStatus !== 'ended' && (
                            <button
                                type="button"
                                onClick={handleRegister}
                                className="rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                            >
                                Register to Compete
                            </button>
                        )}
                    </div>
                </div>

                {competition.description && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 markdown-body text-sm">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{competition.description}</ReactMarkdown>
                    </div>
                )}

                {/* Tabs */}
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => setTab('tasks')}
                            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                tab === 'tasks'
                                    ? 'bg-sky-600 text-white'
                                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                            }`}
                        >
                            Problems ({competition.tasks_count})
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('leaderboard')}
                            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                tab === 'leaderboard'
                                    ? 'bg-sky-600 text-white'
                                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
                            }`}
                        >
                            <Trophy className="w-3.5 h-3.5" />
                            Leaderboard ({leaderboard.length})
                        </button>
                    </div>

                    {isFrozen && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                            <Snowflake className="w-3.5 h-3.5" />
                            Leaderboard Frozen
                        </span>
                    )}
                </div>

                {/* Tasks Tab */}
                {tab === 'tasks' && (
                    <div>
                        {!canSeeTasks ? (
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-12 text-center space-y-2">
                                <Lock className="w-8 h-8 mx-auto text-sky-500" />
                                <p className="text-slate-800 dark:text-slate-200 font-semibold">
                                    Problems unlock automatically when the competition starts.
                                </p>
                                <p className="text-xs text-slate-500 font-mono">
                                    Starts at {new Date(competition.starts_at).toLocaleString()}
                                </p>
                            </div>
                        ) : tasks.length === 0 ? (
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-12 text-center text-sm text-slate-500">
                                No tasks have been added to this competition yet.
                            </div>
                        ) : (
                            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-xs">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500">
                                        <tr>
                                            <th className="px-4 py-3 w-14">#</th>
                                            <th className="px-4 py-3">Problem</th>
                                            <th className="px-4 py-3">Difficulty</th>
                                            <th className="px-4 py-3 text-right">Score</th>
                                            <th className="px-4 py-3 text-right">Time Used</th>
                                            <th className="px-4 py-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                        {tasks.map((t) => (
                                            <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                <td className="px-4 py-3.5 font-mono font-bold text-sky-600 dark:text-sky-400">
                                                    {t.label}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <div className="flex items-center gap-2">
                                                        <Link
                                                            href={`/competitions/${competition.slug}/tasks/${t.slug}`}
                                                            className="font-semibold text-slate-900 dark:text-white hover:text-sky-600 dark:hover:text-sky-400"
                                                        >
                                                            {t.title}
                                                        </Link>
                                                        {t.is_solved && (
                                                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                                                        )}
                                                    </div>
                                                    <div className="text-xs text-slate-500">
                                                        {t.test_cases_count} cases · {t.attempts_count} attempt(s)
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <DifficultyBadge difficulty={t.difficulty} />
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-mono text-xs">
                                                    <span className={t.is_solved ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-600 dark:text-slate-300'}>
                                                        {t.best_score} / {t.max_points}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-mono text-xs">
                                                    {t.is_solved ? (
                                                        <div>
                                                            <div className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                                                {formatDuration(t.task_elapsed_seconds ?? t.time_taken_seconds)}
                                                            </div>
                                                            <div className="text-[10px] text-slate-400">
                                                                Contest: {formatDuration(t.time_taken_seconds)}
                                                            </div>
                                                        </div>
                                                    ) : t.started_at && liveStatus === 'live' ? (
                                                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                                                            <Clock className="w-3 h-3" />
                                                            {formatDuration((nowMs - new Date(t.started_at).getTime()) / 1000)}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400">—</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 text-right">
                                                    <Link
                                                        href={`/competitions/${competition.slug}/tasks/${t.slug}`}
                                                        className="inline-flex items-center px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-600 text-sky-700 dark:text-sky-300 hover:text-white border border-sky-500/30 text-xs font-semibold transition"
                                                    >
                                                        {liveStatus === 'ended' ? 'View' : t.is_solved ? 'Review' : 'Solve'}
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {/* Leaderboard Tab */}
                {tab === 'leaderboard' && (
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-xs">
                        {leaderboard.length === 0 ? (
                            <div className="p-10 text-center text-sm text-slate-500">
                                No participants or submissions yet.
                            </div>
                        ) : (
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500">
                                    <tr>
                                        <th className="px-4 py-3 w-14">Rank</th>
                                        <th className="px-4 py-3">Participant</th>
                                        <th className="px-4 py-3 text-right">
                                            {competition.scoring_mode === 'icpc' ? 'Solved' : 'Score'}
                                        </th>
                                        <th className="px-4 py-3 text-right">
                                            {competition.scoring_mode === 'icpc' ? 'Penalty Time' : 'Total Time'}
                                        </th>
                                        {leaderboard_tasks.map((t) => (
                                            <th key={t.id} className="px-3 py-3 text-center font-mono">
                                                {t.label}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                    {leaderboard.map((row) => (
                                        <tr key={row.user_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                            <td className="px-4 py-3 font-mono font-bold text-slate-700 dark:text-slate-200">
                                                #{row.rank}
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                                                {row.name}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                                {competition.scoring_mode === 'icpc'
                                                    ? `${row.solved_count}`
                                                    : `${row.total_score}`}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300">
                                                {formatDuration(
                                                    competition.scoring_mode === 'icpc'
                                                        ? row.total_penalty_seconds
                                                        : row.total_time_seconds
                                                )}
                                            </td>
                                            {row.tasks.map((cell) => (
                                                <td key={cell.task_id} className="px-3 py-3 text-center font-mono text-xs">
                                                    {cell.attempts === 0 ? (
                                                        <span className="text-slate-300 dark:text-slate-700">—</span>
                                                    ) : cell.is_solved ? (
                                                        <div className="inline-block rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                                                            <div className="font-bold">
                                                                {competition.scoring_mode === 'icpc'
                                                                    ? `+${cell.wrong_attempts > 0 ? cell.wrong_attempts : ''}`
                                                                    : cell.score}
                                                            </div>
                                                            <div className="text-[10px]">
                                                                {formatDuration(cell.time_taken_seconds)}
                                                            </div>
                                                        </div>
                                                    ) : (
                                                        <div className="inline-block rounded bg-rose-500/10 border border-rose-500/25 px-2 py-0.5 text-rose-600 dark:text-rose-400">
                                                            <div className="font-semibold">
                                                                {competition.scoring_mode === 'icpc'
                                                                    ? `-${cell.attempts}`
                                                                    : cell.score}
                                                            </div>
                                                        </div>
                                                    )}
                                                </td>
                                            ))}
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
