import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowRight, BookOpen, CheckCircle2, Circle, Clock, Flame, KeyRound, Lock, Search, Star, Trophy, Users } from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import { DifficultyBadge } from '@/Components/StatusBadge';

interface TaskListItem {
    id: number;
    title: string;
    slug: string;
    difficulty: 'easy' | 'medium' | 'hard';
    visibility: 'public' | 'private';
    is_task_of_the_day: boolean;
    task_of_the_day_at: string | null;
    classroom_id: number | null;
    classroom_name: string | null;
    teacher_name: string | null;
    due_at: string | null;
    test_cases_count: number;
    max_points: number;
    best_score: number | null;
    attempts_count: number;
    progress_status: 'solved' | 'attempted' | 'todo';
    solved_by: number;
    attempted_by: number;
    total_submissions: number;
    acceptance_rate: number | null;
    languages: { id: number; name: string }[];
}

interface TaskOfTheDayItem extends TaskListItem {
    excerpt: string;
}

interface Props {
    tasks: TaskListItem[];
    task_of_the_day: TaskOfTheDayItem | null;
    filters: {
        search: string;
        difficulty: string;
    };
}

export default function StudentTasksIndex({ tasks, task_of_the_day, filters }: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [difficulty, setDifficulty] = useState(filters.difficulty ?? '');

    const unlockForm = useForm({ code: '' });

    const applyFilters = (nextSearch: string, nextDifficulty: string) => {
        router.get(
            '/tasks',
            { search: nextSearch || undefined, difficulty: nextDifficulty || undefined },
            { preserveState: true, replace: true }
        );
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters(search, difficulty);
    };

    const handleUnlock = (e: React.FormEvent) => {
        e.preventDefault();
        unlockForm.post('/tasks/unlock', {
            preserveScroll: true,
        });
    };

    return (
        <AppLayout>
            <Head title="Problems" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Coding Problems</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                            Public tasks, class assignments, and private tasks you&apos;ve unlocked.
                        </p>
                    </div>

                    <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                        <div className="relative">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search problems..."
                                className="pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:border-sky-500 focus:outline-none w-52"
                            />
                        </div>
                        <select
                            value={difficulty}
                            onChange={(e) => {
                                setDifficulty(e.target.value);
                                applyFilters(search, e.target.value);
                            }}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm text-slate-800 dark:text-slate-200 focus:border-sky-500 focus:outline-none"
                        >
                            <option value="">All Levels</option>
                            <option value="easy">Easy</option>
                            <option value="medium">Medium</option>
                            <option value="hard">Hard</option>
                        </select>
                    </form>
                </div>

                {/* Task of the Day Spotlight */}
                {task_of_the_day && (
                    <section className="relative overflow-hidden rounded-2xl border border-amber-400/50 dark:border-amber-500/40 bg-gradient-to-br from-amber-50 via-white to-sky-50 dark:from-slate-900 dark:via-slate-900/95 dark:to-amber-950/35 p-6 shadow-sm animate-fade-up">
                        <div className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-amber-400/15 dark:bg-amber-500/10 blur-3xl" />
                        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                            <div className="space-y-3 max-w-2xl">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-xs">
                                        <Flame className="w-3.5 h-3.5" />
                                        Task of the Day
                                    </span>
                                    <DifficultyBadge difficulty={task_of_the_day.difficulty} />
                                    {task_of_the_day.classroom_name && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-700 dark:text-emerald-300">
                                            <BookOpen className="w-3 h-3" />
                                            {task_of_the_day.classroom_name}
                                        </span>
                                    )}
                                    {task_of_the_day.visibility === 'private' && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[11px] text-amber-700 dark:text-amber-300">
                                            <Lock className="w-3 h-3" />
                                            Private
                                        </span>
                                    )}
                                    {task_of_the_day.progress_status === 'solved' && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                            <CheckCircle2 className="w-3 h-3" />
                                            Solved
                                        </span>
                                    )}
                                </div>

                                <div>
                                    <Link
                                        href={`/tasks/${task_of_the_day.slug}`}
                                        className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-400 transition"
                                    >
                                        {task_of_the_day.title}
                                    </Link>
                                    {task_of_the_day.excerpt && (
                                        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                                            {task_of_the_day.excerpt}
                                        </p>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                    {task_of_the_day.teacher_name && <span>By {task_of_the_day.teacher_name}</span>}
                                    <span>· {task_of_the_day.test_cases_count} test cases</span>
                                    <span>· {task_of_the_day.max_points} pts</span>
                                    {task_of_the_day.due_at && (
                                        <span>· Due {new Date(task_of_the_day.due_at).toLocaleDateString()}</span>
                                    )}
                                </div>

                                {task_of_the_day.languages.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                        {task_of_the_day.languages.slice(0, 6).map((lang) => (
                                            <span
                                                key={lang.id}
                                                className="px-2 py-0.5 rounded bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                                            >
                                                {lang.name.split(' ')[0]}
                                            </span>
                                        ))}
                                        {task_of_the_day.languages.length > 6 && (
                                            <span className="px-1.5 py-0.5 text-[11px] text-slate-500">
                                                +{task_of_the_day.languages.length - 6}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-col gap-4 lg:min-w-[300px]">
                                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5">
                                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/80 dark:bg-slate-950/60 px-3 py-2.5">
                                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Solved By</div>
                                        <div className="mt-0.5 text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
                                            {task_of_the_day.solved_by}
                                        </div>
                                    </div>
                                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/80 dark:bg-slate-950/60 px-3 py-2.5">
                                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Attempted By</div>
                                        <div className="mt-0.5 text-lg font-bold font-mono text-slate-900 dark:text-white">
                                            {task_of_the_day.attempted_by}
                                        </div>
                                    </div>
                                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/80 dark:bg-slate-950/60 px-3 py-2.5">
                                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Submissions</div>
                                        <div className="mt-0.5 text-lg font-bold font-mono text-slate-900 dark:text-white">
                                            {task_of_the_day.total_submissions}
                                        </div>
                                    </div>
                                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/80 dark:bg-slate-950/60 px-3 py-2.5">
                                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Acceptance</div>
                                        <div className="mt-0.5 text-lg font-bold font-mono text-sky-600 dark:text-sky-400">
                                            {task_of_the_day.acceptance_rate !== null ? `${task_of_the_day.acceptance_rate}%` : '—'}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between gap-3">
                                    <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                                        {task_of_the_day.best_score !== null ? (
                                            <span className="inline-flex items-center gap-1">
                                                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                                                Best: {task_of_the_day.best_score} / {task_of_the_day.max_points}
                                            </span>
                                        ) : (
                                            <span className="text-slate-500">Your score: — / {task_of_the_day.max_points}</span>
                                        )}
                                    </div>
                                    <Link
                                        href={`/tasks/${task_of_the_day.slug}`}
                                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition"
                                    >
                                        {task_of_the_day.progress_status === 'solved'
                                            ? 'Review Solution'
                                            : task_of_the_day.progress_status === 'attempted'
                                            ? 'Continue Solving'
                                            : 'Solve Today\'s Task'}
                                        <ArrowRight className="w-3.5 h-3.5" />
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </section>
                )}

                {/* Unlock Private Task Card */}
                <form
                    onSubmit={handleUnlock}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                >
                    <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                            <KeyRound className="w-4 h-4" />
                        </div>
                        <div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">Have a private task code?</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                Enter the 6-digit code shared by your teacher to unlock a private task.
                            </div>
                        </div>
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
                                className="w-36 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 font-mono text-sm tracking-widest text-center text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                                required
                            />
                            <button
                                type="submit"
                                disabled={unlockForm.processing || unlockForm.data.code.length !== 6}
                                className="rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 px-4 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
                            >
                                {unlockForm.processing ? 'Unlocking...' : 'Unlock Task'}
                            </button>
                        </div>
                        {unlockForm.errors.code && (
                            <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">{unlockForm.errors.code}</p>
                        )}
                    </div>
                </form>

                {tasks.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-12 text-center">
                        <p className="text-slate-700 dark:text-slate-300 font-medium">No accessible problems found.</p>
                        <p className="text-xs text-slate-500 mt-1">
                            Join a class in <Link href="/classes" className="text-sky-600 dark:text-sky-400 hover:underline">Classes</Link> or unlock a private task using a 6-digit code above.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 shadow-xs">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                <tr>
                                    <th className="px-4 py-3 w-12">Status</th>
                                    <th className="px-4 py-3">Problem</th>
                                    <th className="px-4 py-3">Difficulty</th>
                                    <th className="px-4 py-3 hidden sm:table-cell">Stats</th>
                                    <th className="px-4 py-3 hidden md:table-cell">Languages</th>
                                    <th className="px-4 py-3 text-right">Score</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                {tasks.map((task) => (
                                    <tr key={task.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                                        <td className="px-4 py-3.5">
                                            {task.progress_status === 'solved' ? (
                                                <span title="Solved">
                                                    <CheckCircle2 className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
                                                </span>
                                            ) : task.progress_status === 'attempted' ? (
                                                <span title="Attempted">
                                                    <Clock className="w-5 h-5 text-amber-500 dark:text-amber-400" />
                                                </span>
                                            ) : (
                                                <span title="Not started">
                                                    <Circle className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Link
                                                    href={`/tasks/${task.slug}`}
                                                    className="font-semibold text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 transition"
                                                >
                                                    {task.title}
                                                </Link>
                                                {task.is_task_of_the_day && (
                                                    <span
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300"
                                                        title="Task of the Day"
                                                    >
                                                        <Star className="w-3 h-3 fill-current" />
                                                        TOTD
                                                    </span>
                                                )}
                                                {task.classroom_name && (
                                                    <Link
                                                        href={`/classes/${task.classroom_id}`}
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                                                    >
                                                        <BookOpen className="w-3 h-3" />
                                                        {task.classroom_name}
                                                    </Link>
                                                )}
                                                {task.visibility === 'private' && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-700 dark:text-amber-300">
                                                        <Lock className="w-3 h-3" />
                                                        Private
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                                                {task.teacher_name && <span>By {task.teacher_name}</span>}
                                                <span>{task.test_cases_count} test cases</span>
                                                {task.due_at && (
                                                    <span>Due {new Date(task.due_at).toLocaleDateString()}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <DifficultyBadge difficulty={task.difficulty} />
                                        </td>
                                        <td className="px-4 py-3.5 hidden sm:table-cell">
                                            <Link
                                                href={`/tasks/${task.slug}/stats`}
                                                className="block space-y-0.5 text-xs group"
                                                title="View full problem statistics"
                                            >
                                                <div className="flex items-center gap-2 font-mono">
                                                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold group-hover:underline">
                                                        <Users className="w-3 h-3" />
                                                        {task.solved_by} solved
                                                    </span>
                                                    {task.acceptance_rate !== null && (
                                                        <span className="text-slate-500 dark:text-slate-400">
                                                            {task.acceptance_rate}%
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[11px] text-slate-500 font-mono group-hover:text-sky-600 dark:group-hover:text-sky-400 transition">
                                                    {task.attempted_by} tried · {task.total_submissions} subs
                                                </div>
                                            </Link>
                                        </td>
                                        <td className="px-4 py-3.5 hidden md:table-cell">
                                            <div className="flex flex-wrap gap-1">
                                                {task.languages.slice(0, 3).map((lang) => (
                                                    <span
                                                        key={lang.id}
                                                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-700 dark:text-slate-300"
                                                    >
                                                        {lang.name.split(' ')[0]}
                                                    </span>
                                                ))}
                                                {task.languages.length > 3 && (
                                                    <span className="px-1.5 py-0.5 text-[11px] text-slate-500">
                                                        +{task.languages.length - 3}
                                                    </span>
                                                )}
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
            </div>
        </AppLayout>
    );
}
