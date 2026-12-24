import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Download, Snowflake, Timer, Trophy } from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import { formatDuration, formatRemaining, useServerClock } from '@/lib/time';

interface LeaderboardRow {
    rank: number;
    user_id: number;
    name: string;
    email: string;
    solved_count: number;
    total_score: number;
    total_time_seconds: number;
    total_task_elapsed_seconds: number;
    total_penalty_seconds: number;
    total_attempts: number;
    tasks: {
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
    }[];
}

interface Props {
    competition: {
        id: number;
        title: string;
        slug: string;
        scoring_mode: 'points' | 'icpc';
        penalty_minutes: number;
        status: 'upcoming' | 'live' | 'ended';
        is_frozen: boolean;
        starts_at: string;
        ends_at: string;
        participants_count: number;
    };
    tasks: {
        id: number;
        label: string;
        title: string;
        slug: string;
        max_points: number;
    }[];
    leaderboard: LeaderboardRow[];
    server_now: string;
}

export default function TeacherCompetitionLeaderboard({ competition, tasks, leaderboard, server_now }: Props) {
    const nowMs = useServerClock(server_now);
    const endsMs = new Date(competition.ends_at).getTime();
    const startsMs = new Date(competition.starts_at).getTime();

    return (
        <AppLayout>
            <Head title={`Leaderboard: ${competition.title}`} />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/teacher/competitions"
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                                <Trophy className="w-5 h-5 text-amber-500" />
                                {competition.title} — Standings
                            </h1>
                            <p className="text-xs text-slate-500 flex flex-wrap items-center gap-3 mt-0.5">
                                <span>{leaderboard.length} participant(s)</span>
                                <span className="uppercase font-semibold">{competition.scoring_mode} mode</span>
                                {competition.is_frozen && (
                                    <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-semibold">
                                        <Snowflake className="w-3.5 h-3.5" /> Public view frozen (organizer view live)
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono text-xs flex items-center gap-1.5">
                            <Timer className="w-3.5 h-3.5 text-emerald-500" />
                            {nowMs < startsMs
                                ? `Starts in ${formatRemaining(startsMs - nowMs)}`
                                : nowMs <= endsMs
                                ? `${formatRemaining(endsMs - nowMs)} left`
                                : 'Ended'}
                        </div>

                        <a
                            href={`/teacher/competitions/${competition.slug}/export`}
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100"
                        >
                            <Download className="w-4 h-4 text-sky-500" />
                            Export CSV
                        </a>
                    </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-xs">
                    {leaderboard.length === 0 ? (
                        <div className="p-12 text-center text-sm text-slate-500">
                            No participant activity recorded yet.
                        </div>
                    ) : (
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">Rank</th>
                                    <th className="px-4 py-3">Participant</th>
                                    <th className="px-4 py-3 text-right">Solved</th>
                                    <th className="px-4 py-3 text-right">Score</th>
                                    <th className="px-4 py-3 text-right">Contest Time</th>
                                    <th className="px-4 py-3 text-right">Task Time</th>
                                    {tasks.map((t) => (
                                        <th key={t.id} className="px-3 py-3 text-center font-mono">
                                            <div>{t.label}</div>
                                            <div className="text-[10px] font-normal text-slate-400">({t.max_points} pts)</div>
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
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-slate-900 dark:text-white">{row.name}</div>
                                            <div className="text-xs text-slate-500">{row.email}</div>
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                                            {row.solved_count}/{tasks.length}
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                            {row.total_score}
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300">
                                            {formatDuration(
                                                competition.scoring_mode === 'icpc'
                                                    ? row.total_penalty_seconds
                                                    : row.total_time_seconds
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono text-xs text-sky-600 dark:text-sky-400">
                                            {formatDuration(row.total_task_elapsed_seconds)}
                                        </td>
                                        {row.tasks.map((cell) => (
                                            <td key={cell.task_id} className="px-3 py-3 text-center font-mono text-xs">
                                                {cell.attempts === 0 ? (
                                                    <span className="text-slate-300 dark:text-slate-700">—</span>
                                                ) : cell.is_solved ? (
                                                    <div className="inline-block rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-1 text-emerald-700 dark:text-emerald-300">
                                                        <div className="font-bold">
                                                            {cell.score} ({cell.attempts} try)
                                                        </div>
                                                        <div className="text-[10px]">
                                                            Task: {formatDuration(cell.task_elapsed_seconds)}
                                                        </div>
                                                        <div className="text-[10px] opacity-75">
                                                            Contest: {formatDuration(cell.time_taken_seconds)}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="inline-block rounded bg-rose-500/10 border border-rose-500/25 px-2 py-1 text-rose-600 dark:text-rose-400">
                                                        {cell.score} ({cell.attempts} try)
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
            </div>
        </AppLayout>
    );
}
