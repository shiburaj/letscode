import React from 'react';
import {
    Activity,
    CheckCircle2,
    Clock,
    Cpu,
    Gauge,
    Target,
    Trophy,
    Users,
} from 'lucide-react';
import { TaskDetailedStats } from '@/types';

interface Props {
    stats: TaskDetailedStats;
    compact?: boolean;
}

function verdictBarColor(verdict: string): string {
    switch (verdict) {
        case 'Accepted':
            return 'bg-emerald-500';
        case 'Wrong Answer':
            return 'bg-rose-500';
        case 'Time Limit Exceeded':
            return 'bg-amber-500';
        case 'Memory Limit Exceeded':
            return 'bg-orange-500';
        case 'Compilation Error':
            return 'bg-purple-500';
        case 'Runtime Error':
            return 'bg-red-500';
        case 'Pending':
            return 'bg-sky-500';
        default:
            return 'bg-slate-400';
    }
}

function verdictTextColor(verdict: string): string {
    switch (verdict) {
        case 'Accepted':
            return 'text-emerald-600 dark:text-emerald-400';
        case 'Wrong Answer':
            return 'text-rose-600 dark:text-rose-400';
        case 'Time Limit Exceeded':
            return 'text-amber-600 dark:text-amber-400';
        case 'Memory Limit Exceeded':
            return 'text-orange-600 dark:text-orange-400';
        case 'Compilation Error':
            return 'text-purple-600 dark:text-purple-400';
        case 'Runtime Error':
            return 'text-red-600 dark:text-red-400';
        default:
            return 'text-slate-600 dark:text-slate-300';
    }
}

function formatMemory(kb: number | null): string {
    if (kb === null) return '—';
    if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
    return `${kb} KB`;
}

export default function TaskStatsPanel({ stats, compact = false }: Props) {
    const { summary, performance, verdicts, languages, activity, viewer } = stats;
    const maxDailySubs = Math.max(1, ...activity.map((d) => d.submissions));

    const hasAnySubmissions = summary.total_submissions > 0;

    return (
        <div className={compact ? 'space-y-5' : 'space-y-6'}>
            {stats.is_competition_scoped && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                    Showing statistics scoped to this competition only.
                </div>
            )}

            {/* Summary KPIs */}
            <div className={compact ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 sm:grid-cols-4 gap-4'}>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        <span>Solved By</span>
                        <Users className="w-3.5 h-3.5 text-emerald-500" />
                    </div>
                    <div className="mt-1 text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        {summary.solved_by}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                        of {summary.attempted_by} tried
                        {summary.solve_rate !== null ? ` (${summary.solve_rate}%)` : ''}
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        <span>Acceptance</span>
                        <Target className="w-3.5 h-3.5 text-sky-500" />
                    </div>
                    <div className="mt-1 text-xl font-bold font-mono text-sky-600 dark:text-sky-400">
                        {summary.acceptance_rate !== null ? `${summary.acceptance_rate}%` : '—'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                        {summary.accepted_submissions} / {summary.total_submissions} subs
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        <span>Avg Attempts</span>
                        <Activity className="w-3.5 h-3.5 text-amber-500" />
                    </div>
                    <div className="mt-1 text-xl font-bold font-mono text-slate-900 dark:text-white">
                        {summary.avg_attempts_to_solve !== null ? summary.avg_attempts_to_solve : '—'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                        to first Accepted
                    </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-3.5">
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        <span>Avg Best Score</span>
                        <Trophy className="w-3.5 h-3.5 text-indigo-500" />
                    </div>
                    <div className="mt-1 text-xl font-bold font-mono text-slate-900 dark:text-white">
                        {summary.avg_best_score !== null ? summary.avg_best_score : '—'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                        out of {summary.max_points} pts
                    </div>
                </div>
            </div>

            {/* Personal Standing */}
            {viewer && (
                <div className="rounded-xl border border-sky-500/25 bg-sky-500/5 dark:bg-sky-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        {viewer.status === 'solved' ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                        ) : viewer.status === 'attempted' ? (
                            <Clock className="w-5 h-5 text-amber-500 shrink-0" />
                        ) : (
                            <Gauge className="w-5 h-5 text-sky-500 shrink-0" />
                        )}
                        <div>
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">
                                Your Progress:{' '}
                                <span className="capitalize">
                                    {viewer.status === 'todo' ? 'Not attempted yet' : viewer.status}
                                </span>
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono mt-0.5">
                                {viewer.attempts_count} attempt{viewer.attempts_count === 1 ? '' : 's'}
                                {viewer.best_score !== null
                                    ? ` · Best ${viewer.best_score}/${viewer.max_points} pts`
                                    : ''}
                                {viewer.fastest_time_ms !== null
                                    ? ` · Fastest ${viewer.fastest_time_ms} ms`
                                    : ''}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {!hasAnySubmissions ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        No submissions yet for this problem.
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                        Be the first to solve it and set the benchmark!
                    </p>
                </div>
            ) : (
                <>
                    {/* Performance Benchmarks */}
                    <div className={compact ? 'grid grid-cols-2 gap-2.5' : 'grid grid-cols-2 lg:grid-cols-4 gap-4'}>
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <Clock className="w-3.5 h-3.5 text-emerald-500" />
                                Fastest AC Time
                            </div>
                            <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">
                                {performance.fastest_time_ms !== null ? `${performance.fastest_time_ms} ms` : '—'}
                            </div>
                        </div>
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <Clock className="w-3.5 h-3.5 text-sky-500" />
                                Avg AC Time
                            </div>
                            <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">
                                {performance.avg_time_ms !== null ? `${performance.avg_time_ms} ms` : '—'}
                            </div>
                        </div>
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <Cpu className="w-3.5 h-3.5 text-emerald-500" />
                                Lowest AC Memory
                            </div>
                            <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">
                                {formatMemory(performance.min_memory_kb)}
                            </div>
                        </div>
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5">
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <Cpu className="w-3.5 h-3.5 text-sky-500" />
                                Avg AC Memory
                            </div>
                            <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">
                                {formatMemory(performance.avg_memory_kb)}
                            </div>
                        </div>
                    </div>

                    <div className={compact ? 'space-y-5' : 'grid grid-cols-1 lg:grid-cols-2 gap-6'}>
                        {/* Verdict Breakdown */}
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                Verdict Breakdown
                            </h3>
                            <div className="space-y-2.5">
                                {verdicts.map((row) => (
                                    <div key={row.verdict} className="space-y-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className={`font-medium ${verdictTextColor(row.verdict)}`}>
                                                {row.verdict}
                                            </span>
                                            <span className="font-mono text-slate-600 dark:text-slate-400">
                                                {row.count} ({row.percentage}%)
                                            </span>
                                        </div>
                                        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-500 ${verdictBarColor(row.verdict)}`}
                                                style={{ width: `${Math.max(row.count > 0 ? 3 : 0, row.percentage)}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Language Breakdown */}
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                Language Breakdown
                            </h3>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500">
                                        <tr>
                                            <th className="py-2 pr-3">Language</th>
                                            <th className="py-2 px-2 text-right">Solved</th>
                                            <th className="py-2 px-2 text-right">Subs</th>
                                            <th className="py-2 px-2 text-right">Acc %</th>
                                            {!compact && <th className="py-2 pl-2 text-right">Fastest</th>}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 font-mono">
                                        {languages.map((lang) => (
                                            <tr key={lang.language_id}>
                                                <td className="py-2 pr-3 font-sans font-medium text-slate-800 dark:text-slate-200">
                                                    {lang.language_name}
                                                </td>
                                                <td className="py-2 px-2 text-right text-emerald-600 dark:text-emerald-400">
                                                    {lang.solved_by}
                                                </td>
                                                <td className="py-2 px-2 text-right text-slate-600 dark:text-slate-300">
                                                    {lang.submissions_count}
                                                </td>
                                                <td className="py-2 px-2 text-right text-sky-600 dark:text-sky-400">
                                                    {lang.acceptance_rate}%
                                                </td>
                                                {!compact && (
                                                    <td className="py-2 pl-2 text-right text-slate-500">
                                                        {lang.fastest_time_ms !== null ? `${lang.fastest_time_ms} ms` : '—'}
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* 14-Day Activity Chart */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                Submission Activity (Last 14 Days)
                            </h3>
                            <div className="flex items-center gap-3 text-[11px] text-slate-500">
                                <span className="inline-flex items-center gap-1">
                                    <span className="h-2.5 w-2.5 rounded-sm bg-sky-500/40 dark:bg-sky-500/50" />
                                    Total
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                                    Accepted
                                </span>
                            </div>
                        </div>

                        <div className="grid grid-cols-14 gap-1 items-end h-28 pt-2">
                            {activity.map((day) => {
                                const totalPct = day.submissions > 0 ? Math.max(10, Math.round((day.submissions / maxDailySubs) * 100)) : 0;
                                const accPct = day.accepted > 0 ? Math.max(8, Math.round((day.accepted / maxDailySubs) * 100)) : 0;

                                return (
                                    <div
                                        key={day.date}
                                        className="flex flex-col items-center h-full justify-end group"
                                        title={`${day.label}: ${day.submissions} submissions, ${day.accepted} accepted`}
                                    >
                                        <div className="relative w-full h-full flex items-end justify-center">
                                            {day.submissions > 0 ? (
                                                <div
                                                    className="w-full max-w-[22px] rounded-t bg-sky-500/35 dark:bg-sky-500/45 relative overflow-hidden transition-all"
                                                    style={{ height: `${totalPct}%` }}
                                                >
                                                    {day.accepted > 0 && (
                                                        <div
                                                            className="w-full bg-emerald-500 rounded-t absolute bottom-0 left-0 right-0"
                                                            style={{ height: `${Math.min(100, Math.round((accPct / totalPct) * 100))}%` }}
                                                        />
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="w-full max-w-[22px] h-1 rounded bg-slate-200 dark:bg-slate-800" />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span>{activity[0]?.label}</span>
                            <span>{activity[Math.floor(activity.length / 2)]?.label}</span>
                            <span>{activity[activity.length - 1]?.label}</span>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
