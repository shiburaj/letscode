import React from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    BarChart3,
    BookOpen,
    Clock,
    Code2,
    Cpu,
    Lock,
    Star,
} from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import { DifficultyBadge } from '@/Components/StatusBadge';
import TaskStatsPanel from '@/Components/TaskStatsPanel';
import { TaskDetailedStats } from '@/types';

interface TaskStatsMeta {
    id: number;
    title: string;
    slug: string;
    difficulty: 'easy' | 'medium' | 'hard';
    visibility: 'public' | 'private';
    is_published: boolean;
    is_task_of_the_day: boolean;
    classroom_id: number | null;
    classroom_name: string | null;
    teacher_name: string | null;
    time_limit_sec: number;
    memory_limit_kb: number;
    due_at: string | null;
    total_test_cases: number;
    max_points: number;
    languages: { id: number; name: string }[];
}

interface Props {
    task: TaskStatsMeta;
    stats: TaskDetailedStats;
}

export default function StudentTaskStatsPage({ task, stats }: Props) {
    return (
        <AppLayout>
            <Head title={`Stats: ${task.title}`} />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up">
                {/* Header */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-white to-slate-100 dark:from-slate-900 dark:to-slate-950 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
                    <div className="flex items-start gap-3">
                        <Link
                            href={`/tasks/${task.slug}`}
                            className="mt-1 p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-900 transition"
                            title="Back to problem"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </Link>
                        <div>
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                                    <BarChart3 className="w-3.5 h-3.5" />
                                    Problem Statistics
                                </span>
                                <DifficultyBadge difficulty={task.difficulty} />
                                {task.is_task_of_the_day && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                                        <Star className="w-3 h-3 fill-current" /> Task of the Day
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
                            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{task.title}</h1>
                            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                                {task.teacher_name && <span>By {task.teacher_name}</span>}
                                <span className="inline-flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5" /> {task.time_limit_sec}s limit
                                </span>
                                <span className="inline-flex items-center gap-1">
                                    <Cpu className="w-3.5 h-3.5" /> {Math.round(task.memory_limit_kb / 1024)} MB
                                </span>
                                <span>
                                    {task.total_test_cases} test cases ({task.max_points} pts)
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 self-start md:self-center">
                        <Link
                            href="/tasks"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
                        >
                            All Problems
                        </Link>
                        <Link
                            href={`/tasks/${task.slug}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shadow-sm transition"
                        >
                            <Code2 className="w-3.5 h-3.5" />
                            Solve Problem
                        </Link>
                    </div>
                </div>

                {/* Detailed Stats Panel */}
                <TaskStatsPanel stats={stats} />
            </div>
        </AppLayout>
    );
}
