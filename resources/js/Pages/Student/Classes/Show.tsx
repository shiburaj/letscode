import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, Award, CheckCircle2, Circle, Clock, KeyRound, Lock, LogOut, Star, Trophy, Users } from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import LeaderboardView from '@/Components/LeaderboardView';
import { DifficultyBadge } from '@/Components/StatusBadge';
import { LeaderboardData, PageProps } from '@/types';

interface ClassTaskItem {
    id: number;
    title: string;
    slug: string;
    difficulty: 'easy' | 'medium' | 'hard';
    is_task_of_the_day: boolean;
    visibility: 'public' | 'private';
    due_at: string | null;
    test_cases_count: number;
    max_points: number;
    best_score: number | null;
    progress_status: 'solved' | 'attempted' | 'todo';
    solved_by: number;
    attempted_by: number;
    total_submissions: number;
    acceptance_rate: number | null;
    languages: { id: number; name: string }[];
}

interface Props {
    classroom: {
        id: number;
        name: string;
        section: string | null;
        description: string | null;
        teacher_name: string | null;
        students_count: number;
    };
    tasks: ClassTaskItem[];
    leaderboard: LeaderboardData;
}

export default function StudentClassShow({ classroom, tasks, leaderboard }: Props) {
    const { auth } = usePage<PageProps>().props;
    const [activeTab, setActiveTab] = useState<'tasks' | 'leaderboard'>('tasks');
    const unlockForm = useForm({ code: '' });

    const handlePeriodChange = (nextPeriod: 'all' | 'month' | 'week') => {
        router.get(
            `/classes/${classroom.id}`,
            { period: nextPeriod === 'all' ? undefined : nextPeriod },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const handleLeave = () => {
        if (!window.confirm(`Leave "${classroom.name}"?`)) return;
        router.delete(`/classes/${classroom.id}/leave`);
    };

    const handleUnlock = (e: React.FormEvent) => {
        e.preventDefault();
        unlockForm.post('/tasks/unlock');
    };

    return (
        <AppLayout>
            <Head title={classroom.name} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-white to-slate-100 dark:from-slate-900 dark:to-slate-950 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                    <div className="flex items-start gap-3">
                        <Link
                            href="/classes"
                            className="mt-1 p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-900 transition"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{classroom.name}</h1>
                                {classroom.section && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-xs text-sky-700 dark:text-sky-300">
                                        {classroom.section}
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                Teacher: {classroom.teacher_name ?? 'Unknown'} · {classroom.students_count} student(s)
                            </p>
                            {classroom.description && (
                                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{classroom.description}</p>
                            )}
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleLeave}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-rose-500/50 hover:text-rose-600 dark:hover:text-rose-300 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 transition cursor-pointer self-start sm:self-center"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        Leave Class
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <button
                        type="button"
                        onClick={() => setActiveTab('tasks')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            activeTab === 'tasks'
                                ? 'bg-sky-600 text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                    >
                        Class Tasks ({tasks.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('leaderboard')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                            activeTab === 'leaderboard'
                                ? 'bg-amber-500 text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                    >
                        <Award className="w-3.5 h-3.5" />
                        Top Performers
                    </button>
                </div>

                {activeTab === 'leaderboard' ? (
                    <LeaderboardView
                        performers={leaderboard.performers}
                        summary={leaderboard.summary}
                        myStanding={leaderboard.my_standing}
                        currentUserId={auth.user?.id ?? null}
                        period={leaderboard.period}
                        onPeriodChange={handlePeriodChange}
                        emptyMessage="No class submissions yet for this period."
                    />
                ) : (
                <>
                {/* Unlock private task */}
                <form
                    onSubmit={handleUnlock}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                    <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                        <KeyRound className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                        <span>Have a 6-digit code for a private exam or task?</span>
                    </div>
                    <div className="flex flex-col sm:items-end">
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                value={unlockForm.data.code}
                                onChange={(e) =>
                                    unlockForm.setData('code', e.target.value.replace(/\D/g, '').slice(0, 6))
                                }
                                placeholder="6-digit code"
                                className="w-32 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1 font-mono text-xs tracking-widest text-center text-slate-900 dark:text-white"
                            />
                            <button
                                type="submit"
                                disabled={unlockForm.processing || unlockForm.data.code.length !== 6}
                                className="rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                            >
                                Unlock
                            </button>
                        </div>
                        {unlockForm.errors.code && (
                            <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">{unlockForm.errors.code}</p>
                        )}
                    </div>
                </form>

                {tasks.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-12 text-center">
                        <p className="text-slate-600 dark:text-slate-300 font-medium">No published tasks in this class yet.</p>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                <tr>
                                    <th className="px-4 py-3 w-12">Status</th>
                                    <th className="px-4 py-3">Task</th>
                                    <th className="px-4 py-3">Difficulty</th>
                                    <th className="px-4 py-3 hidden sm:table-cell">Stats</th>
                                    <th className="px-4 py-3 text-right">Score</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                {tasks.map((task) => (
                                    <tr key={task.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                                        <td className="px-4 py-3.5">
                                            {task.progress_status === 'solved' ? (
                                                <CheckCircle2 className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
                                            ) : task.progress_status === 'attempted' ? (
                                                <Clock className="w-5 h-5 text-amber-500 dark:text-amber-400" />
                                            ) : (
                                                <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <div className="flex items-center gap-2">
                                                <Link
                                                    href={`/tasks/${task.slug}`}
                                                    className="font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 transition"
                                                >
                                                    {task.title}
                                                </Link>
                                                {task.is_task_of_the_day && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                                                        <Star className="w-3 h-3 fill-current" /> TOTD
                                                    </span>
                                                )}
                                                {task.visibility === 'private' && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-700 dark:text-amber-300">
                                                        <Lock className="w-3 h-3" /> Private
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-xs text-slate-500 mt-0.5">
                                                {task.test_cases_count} test cases
                                                {task.due_at ? ` · Due ${new Date(task.due_at).toLocaleDateString()}` : ''}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <DifficultyBadge difficulty={task.difficulty} />
                                        </td>
                                        <td className="px-4 py-3.5 hidden sm:table-cell">
                                            <div className="space-y-0.5 text-xs font-mono">
                                                <div className="flex items-center gap-2">
                                                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                                                        <Users className="w-3 h-3" />
                                                        {task.solved_by} solved
                                                    </span>
                                                    {task.acceptance_rate !== null && (
                                                        <span className="text-slate-500 dark:text-slate-400">
                                                            {task.acceptance_rate}%
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[11px] text-slate-500">
                                                    {task.attempted_by} tried · {task.total_submissions} subs
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5 text-right font-mono text-xs">
                                            {task.best_score !== null ? (
                                                <span className="inline-flex items-center gap-1 text-slate-800 dark:text-slate-200">
                                                    <Trophy className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                                                    {task.best_score} / {task.max_points}
                                                </span>
                                            ) : (
                                                <span className="text-slate-400 dark:text-slate-500">— / {task.max_points}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5 text-right">
                                            <Link
                                                href={`/tasks/${task.slug}`}
                                                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-600 text-sky-700 dark:text-sky-300 hover:text-white border border-sky-500/30 text-xs font-semibold transition"
                                            >
                                                Solve
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                </>
                )}
            </div>
        </AppLayout>
    );
}
