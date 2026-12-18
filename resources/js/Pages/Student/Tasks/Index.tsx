import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, Circle, Clock, Search, Trophy } from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import { DifficultyBadge } from '@/Components/StatusBadge';

interface TaskListItem {
    id: number;
    title: string;
    slug: string;
    difficulty: 'easy' | 'medium' | 'hard';
    teacher_name: string | null;
    due_at: string | null;
    test_cases_count: number;
    max_points: number;
    best_score: number | null;
    attempts_count: number;
    progress_status: 'solved' | 'attempted' | 'todo';
    languages: { id: number; name: string }[];
}

interface Props {
    tasks: TaskListItem[];
    filters: {
        search: string;
        difficulty: string;
    };
}

export default function StudentTasksIndex({ tasks, filters }: Props) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [difficulty, setDifficulty] = useState(filters.difficulty ?? '');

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

    return (
        <AppLayout>
            <Head title="Problems" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-white">Coding Problems</h1>
                        <p className="text-sm text-slate-400 mt-0.5">
                            Solve tasks, run against sample cases, and submit for automated Judge0 grading.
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
                                className="pl-9 pr-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-sm text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none w-52"
                            />
                        </div>
                        <select
                            value={difficulty}
                            onChange={(e) => {
                                setDifficulty(e.target.value);
                                applyFilters(search, e.target.value);
                            }}
                            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-200 focus:border-sky-500 focus:outline-none"
                        >
                            <option value="">All Levels</option>
                            <option value="easy">Easy</option>
                            <option value="medium">Medium</option>
                            <option value="hard">Hard</option>
                        </select>
                    </form>
                </div>

                {tasks.length === 0 ? (
                    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-12 text-center">
                        <p className="text-slate-300 font-medium">No published problems found.</p>
                        <p className="text-xs text-slate-500 mt-1">
                            Teachers can create and publish problems from the Teacher Studio.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-800 bg-slate-900 text-xs uppercase tracking-wider text-slate-400">
                                <tr>
                                    <th className="px-4 py-3 w-12">Status</th>
                                    <th className="px-4 py-3">Problem</th>
                                    <th className="px-4 py-3">Difficulty</th>
                                    <th className="px-4 py-3 hidden md:table-cell">Languages</th>
                                    <th className="px-4 py-3 text-right">Score</th>
                                    <th className="px-4 py-3 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/80">
                                {tasks.map((task) => (
                                    <tr key={task.id} className="hover:bg-slate-800/40 transition">
                                        <td className="px-4 py-3.5">
                                            {task.progress_status === 'solved' ? (
                                                <span title="Solved">
                                                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                                                </span>
                                            ) : task.progress_status === 'attempted' ? (
                                                <span title="Attempted">
                                                    <Clock className="w-5 h-5 text-amber-400" />
                                                </span>
                                            ) : (
                                                <span title="Not started">
                                                    <Circle className="w-5 h-5 text-slate-600" />
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <Link
                                                href={`/tasks/${task.slug}`}
                                                className="font-semibold text-slate-100 hover:text-sky-400 transition block"
                                            >
                                                {task.title}
                                            </Link>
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
                                        <td className="px-4 py-3.5 hidden md:table-cell">
                                            <div className="flex flex-wrap gap-1">
                                                {task.languages.slice(0, 3).map((lang) => (
                                                    <span
                                                        key={lang.id}
                                                        className="px-2 py-0.5 rounded bg-slate-800 text-[11px] text-slate-300"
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
                                                <span className="inline-flex items-center gap-1 text-slate-200">
                                                    <Trophy className="w-3.5 h-3.5 text-amber-400" />
                                                    {task.best_score} / {task.max_points}
                                                </span>
                                            ) : (
                                                <span className="text-slate-500">— / {task.max_points}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3.5 text-right">
                                            <Link
                                                href={`/tasks/${task.slug}`}
                                                className="inline-flex items-center px-3 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600 text-sky-300 hover:text-white border border-sky-500/30 text-xs font-semibold transition"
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
