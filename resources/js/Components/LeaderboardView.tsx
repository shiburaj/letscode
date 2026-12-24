import React from 'react';
import { Crown, Medal, Trophy, Award } from 'lucide-react';
import { LeaderboardPerformer, LeaderboardSummary } from '@/types';

interface Props {
    performers: LeaderboardPerformer[];
    summary: LeaderboardSummary;
    myStanding: LeaderboardPerformer | null;
    currentUserId?: number | null;
    period: 'all' | 'month' | 'week';
    onPeriodChange: (period: 'all' | 'month' | 'week') => void;
    emptyMessage?: string;
}

const PERIOD_OPTIONS: { key: 'all' | 'month' | 'week'; label: string }[] = [
    { key: 'all', label: 'All Time' },
    { key: 'month', label: 'Last 30 Days' },
    { key: 'week', label: 'Last 7 Days' },
];

function getInitials(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('') || '?';
}

export default function LeaderboardView({
    performers,
    summary,
    myStanding,
    currentUserId = null,
    period,
    onPeriodChange,
    emptyMessage = 'No student submissions found for this period yet.',
}: Props) {
    const rankedOnly = performers.filter((p) => p.rank !== null);
    const topThree = rankedOnly.slice(0, 3);

    // Display order on podium: #2, #1, #3 on desktop
    const podiumSlots =
        topThree.length === 3
            ? [
                  { performer: topThree[1], place: 2 as const },
                  { performer: topThree[0], place: 1 as const },
                  { performer: topThree[2], place: 3 as const },
              ]
            : topThree.map((p, idx) => ({ performer: p, place: (idx + 1) as 1 | 2 | 3 }));

    return (
        <div className="space-y-6">
            {/* Period switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 gap-1 shadow-xs">
                    {PERIOD_OPTIONS.map((opt) => (
                        <button
                            key={opt.key}
                            type="button"
                            onClick={() => onPeriodChange(opt.key)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                period === opt.key
                                    ? 'bg-sky-600 text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>

                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    {summary.total_tasks} task{summary.total_tasks === 1 ? '' : 's'} · {summary.max_possible_points} max pts
                </div>
            </div>

            {/* Viewer's standing card */}
            {myStanding && (
                <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 dark:bg-sky-500/10 p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-sky-600 text-white flex items-center justify-center text-xs font-bold font-mono">
                            {myStanding.rank ? `#${myStanding.rank}` : '—'}
                        </div>
                        <div>
                            <div className="text-sm font-bold text-slate-900 dark:text-white">
                                Your Standing{myStanding.rank ? ` — Rank #${myStanding.rank}` : ' — Unranked'}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                                {myStanding.tasks_solved} / {summary.total_tasks} solved · {myStanding.total_points} pts ·{' '}
                                {myStanding.acceptance_rate !== null ? `${myStanding.acceptance_rate}% acceptance` : 'No submissions yet'}
                            </div>
                        </div>
                    </div>
                    {myStanding.rank === 1 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-500/40 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
                            <Crown className="w-3.5 h-3.5" /> Leading!
                        </span>
                    )}
                </div>
            )}

            {/* Top 3 Podium */}
            {topThree.length > 0 && (
                <div
                    className={`grid grid-cols-1 gap-4 items-end ${
                        podiumSlots.length === 3
                            ? 'md:grid-cols-3'
                            : podiumSlots.length === 2
                            ? 'md:grid-cols-2 max-w-2xl mx-auto'
                            : 'max-w-sm mx-auto'
                    }`}
                >
                    {podiumSlots.map(({ performer, place }, idx) => {
                        const isFirst = place === 1;
                        const isSecond = place === 2;
                        const isMe = currentUserId === performer.user_id;

                        const cardStyle = isFirst
                            ? 'border-amber-400/60 dark:border-amber-500/50 bg-gradient-to-b from-amber-50 via-white to-amber-50/40 dark:from-amber-950/35 dark:via-slate-900 dark:to-slate-900 md:-translate-y-2 shadow-md'
                            : isSecond
                            ? 'border-slate-300 dark:border-slate-600 bg-gradient-to-b from-slate-100 via-white to-white dark:from-slate-800/60 dark:via-slate-900 dark:to-slate-900 shadow-xs'
                            : 'border-orange-300/70 dark:border-orange-500/40 bg-gradient-to-b from-orange-50 via-white to-white dark:from-orange-950/25 dark:via-slate-900 dark:to-slate-900 shadow-xs';

                        const avatarStyle = isFirst
                            ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/30 ring-4 ring-amber-400/25'
                            : isSecond
                            ? 'bg-gradient-to-br from-slate-400 to-slate-600 text-white ring-4 ring-slate-400/20'
                            : 'bg-gradient-to-br from-orange-400 to-amber-700 text-white ring-4 ring-orange-400/20';

                        return (
                            <div
                                key={performer.user_id}
                                className={`relative rounded-2xl border p-5 text-center transition hover:-translate-y-1 animate-fade-up ${cardStyle}`}
                                style={{ animationDelay: `${idx * 80}ms` }}
                            >
                                {isFirst && (
                                    <div className="mx-auto mb-1 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                        <Crown className="w-3 h-3" /> Top Performer
                                    </div>
                                )}

                                <div
                                    className={`mx-auto mt-2 flex ${isFirst ? 'h-16 w-16 text-lg' : 'h-14 w-14 text-base'} items-center justify-center rounded-full font-bold ${avatarStyle}`}
                                >
                                    {getInitials(performer.name)}
                                </div>

                                <div className="mt-3 flex items-center justify-center gap-1.5">
                                    {isFirst ? (
                                        <Trophy className="w-4 h-4 text-amber-500" />
                                    ) : isSecond ? (
                                        <Medal className="w-4 h-4 text-slate-400" />
                                    ) : (
                                        <Award className="w-4 h-4 text-orange-500" />
                                    )}
                                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        Rank #{place}
                                    </span>
                                </div>

                                <div className="mt-1 text-base font-bold text-slate-900 dark:text-white truncate">
                                    {performer.name}
                                    {isMe && (
                                        <span className="ml-1.5 text-[10px] font-semibold uppercase text-sky-600 dark:text-sky-400">
                                            (You)
                                        </span>
                                    )}
                                </div>

                                <div className="mt-3 grid grid-cols-3 gap-2 pt-3 border-t border-slate-200/80 dark:border-slate-800 text-xs font-mono">
                                    <div>
                                        <div className="text-emerald-600 dark:text-emerald-400 font-bold text-sm">
                                            {performer.tasks_solved}
                                        </div>
                                        <div className="text-[10px] font-sans text-slate-500">Solved</div>
                                    </div>
                                    <div>
                                        <div className="text-sky-600 dark:text-sky-400 font-bold text-sm">
                                            {performer.total_points}
                                        </div>
                                        <div className="text-[10px] font-sans text-slate-500">Points</div>
                                    </div>
                                    <div>
                                        <div className="text-slate-800 dark:text-slate-200 font-bold text-sm">
                                            {performer.acceptance_rate !== null ? `${performer.acceptance_rate}%` : '—'}
                                        </div>
                                        <div className="text-[10px] font-sans text-slate-500">Acc</div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Rankings Table */}
            {performers.length === 0 ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-12 text-center">
                    <Trophy className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{emptyMessage}</p>
                </div>
            ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-xs">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                <tr>
                                    <th className="px-4 py-3 w-16">Rank</th>
                                    <th className="px-4 py-3">Performer</th>
                                    <th className="px-4 py-3 text-right">Solved</th>
                                    <th className="px-4 py-3 text-right">Points</th>
                                    <th className="px-4 py-3 text-right hidden sm:table-cell">Acceptance</th>
                                    <th className="px-4 py-3 text-right hidden md:table-cell">Submissions</th>
                                    <th className="px-4 py-3 text-right hidden lg:table-cell">Last Active</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                {performers.map((p) => {
                                    const isMe = currentUserId === p.user_id;
                                    return (
                                        <tr
                                            key={p.user_id}
                                            className={`transition ${
                                                isMe
                                                    ? 'bg-sky-50/80 dark:bg-sky-500/10'
                                                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                            }`}
                                        >
                                            <td className="px-4 py-3 font-mono font-bold text-xs">
                                                {p.rank === 1 ? (
                                                    <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-300">
                                                        1
                                                    </span>
                                                ) : p.rank === 2 ? (
                                                    <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                                        2
                                                    </span>
                                                ) : p.rank === 3 ? (
                                                    <span className="inline-flex items-center justify-center h-6 w-6 rounded-full bg-orange-500/20 text-orange-600 dark:text-orange-300">
                                                        3
                                                    </span>
                                                ) : p.rank !== null ? (
                                                    <span className="pl-1.5 text-slate-600 dark:text-slate-400">
                                                        #{p.rank}
                                                    </span>
                                                ) : (
                                                    <span className="pl-1.5 text-slate-400">—</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2.5">
                                                    <span className="h-8 w-8 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center text-xs font-bold shrink-0">
                                                        {getInitials(p.name)}
                                                    </span>
                                                    <div>
                                                        <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                                                            {p.name}
                                                            {isMe && (
                                                                <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold uppercase">
                                                                    You
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-[11px] text-slate-500 font-mono">
                                                            {p.tasks_attempted} task{p.tasks_attempted === 1 ? '' : 's'} attempted
                                                            {p.avg_time_ms !== null ? ` · avg ${p.avg_time_ms} ms` : ''}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                                {p.tasks_solved}
                                                {summary.total_tasks > 0 && (
                                                    <span className="text-slate-400 font-normal">
                                                        /{summary.total_tasks}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono text-xs font-bold text-sky-600 dark:text-sky-400">
                                                {p.total_points}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300 hidden sm:table-cell">
                                                {p.acceptance_rate !== null ? `${p.acceptance_rate}%` : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 hidden md:table-cell">
                                                {p.total_submissions}
                                            </td>
                                            <td className="px-4 py-3 text-right text-xs text-slate-500 hidden lg:table-cell">
                                                {p.last_active_at
                                                    ? new Date(p.last_active_at).toLocaleDateString()
                                                    : '—'}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
