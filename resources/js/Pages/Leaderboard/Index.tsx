import React from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { Activity, Award, CheckCircle2, Trophy, Users } from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import LeaderboardView from '@/Components/LeaderboardView';
import { LeaderboardPerformer, LeaderboardSummary, PageProps } from '@/types';

interface Props {
    period: 'all' | 'month' | 'week';
    performers: LeaderboardPerformer[];
    summary: LeaderboardSummary;
    my_standing: LeaderboardPerformer | null;
}

export default function LeaderboardIndex({ period, performers, summary, my_standing }: Props) {
    const { auth } = usePage<PageProps>().props;

    const handlePeriodChange = (nextPeriod: 'all' | 'month' | 'week') => {
        router.get(
            '/leaderboard',
            { period: nextPeriod === 'all' ? undefined : nextPeriod },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const overallAcceptance =
        summary.total_submissions > 0
            ? Math.round((summary.total_accepted / summary.total_submissions) * 100)
            : 0;

    return (
        <AppLayout>
            <Head title="Top Performers" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up">
                {/* Header */}
                <div className="rounded-2xl border border-amber-400/40 dark:border-amber-500/30 bg-gradient-to-br from-amber-50 via-white to-sky-50 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/30 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                    <div className="flex items-center gap-3.5">
                        <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-md shadow-amber-500/25">
                            <Trophy className="w-6 h-6" />
                        </div>
                        <div>
                            <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                                <Award className="w-3.5 h-3.5" />
                                Site Leaderboard
                            </div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                                Top Performers
                            </h1>
                            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                Ranked by problems solved, total points earned, and acceptance rate across published tasks.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Summary KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span>Active Solvers</span>
                            <Users className="w-4 h-4 text-sky-500" />
                        </div>
                        <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 dark:text-white">
                            {summary.active_students}
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span>Total Solves</span>
                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        </div>
                        <div className="mt-1.5 text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                            {summary.total_solves}
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span>Submissions</span>
                            <Activity className="w-4 h-4 text-indigo-500" />
                        </div>
                        <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 dark:text-white">
                            {summary.total_submissions}
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4">
                        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span>Overall Acceptance</span>
                            <Trophy className="w-4 h-4 text-amber-500" />
                        </div>
                        <div className="mt-1.5 text-2xl font-bold font-mono text-sky-600 dark:text-sky-400">
                            {summary.total_submissions > 0 ? `${overallAcceptance}%` : '—'}
                        </div>
                    </div>
                </div>

                {/* Leaderboard Podium + Table */}
                <LeaderboardView
                    performers={performers}
                    summary={summary}
                    myStanding={my_standing}
                    currentUserId={auth.user?.id ?? null}
                    period={period}
                    onPeriodChange={handlePeriodChange}
                />
            </div>
        </AppLayout>
    );
}
