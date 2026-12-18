import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { BookOpen, PlusCircle, Users } from 'lucide-react';
import AppLayout from '@/Components/AppLayout';

interface JoinedClassroom {
    id: number;
    name: string;
    section: string | null;
    description: string | null;
    teacher_name: string | null;
    students_count: number;
    tasks_count: number;
    joined_at: string | null;
}

export default function StudentClassesIndex({ classrooms }: { classrooms: JoinedClassroom[] }) {
    const joinForm = useForm({ join_code: '' });

    const handleJoin = (e: React.FormEvent) => {
        e.preventDefault();
        joinForm.post('/classes/join');
    };

    return (
        <AppLayout>
            <Head title="Classes" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">My Classes</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                            Join a teacher&apos;s class with a class code to view all assigned tasks.
                        </p>
                    </div>
                </div>

                {/* Join Class Card */}
                <form
                    onSubmit={handleJoin}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
                >
                    <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                            <PlusCircle className="w-4 h-4" />
                        </div>
                        <div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">Join a Class</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                Enter the class code provided by your teacher.
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col sm:items-end">
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                maxLength={12}
                                value={joinForm.data.join_code}
                                onChange={(e) => joinForm.setData('join_code', e.target.value.toUpperCase())}
                                placeholder="CLASS CODE"
                                className="w-40 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 font-mono text-sm uppercase tracking-widest text-center text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                                required
                            />
                            <button
                                type="submit"
                                disabled={joinForm.processing || !joinForm.data.join_code.trim()}
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
                            >
                                {joinForm.processing ? 'Joining...' : 'Join Class'}
                            </button>
                        </div>
                        {joinForm.errors.join_code && (
                            <p className="mt-1 text-xs text-rose-500 dark:text-rose-400">{joinForm.errors.join_code}</p>
                        )}
                    </div>
                </form>

                {classrooms.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-12 text-center">
                        <p className="text-slate-700 dark:text-slate-300 font-medium">You haven&apos;t joined any classes yet.</p>
                        <p className="text-xs text-slate-500 mt-1">
                            Ask your teacher for a class code and enter it above.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {classrooms.map((c) => (
                            <Link
                                key={c.id}
                                href={`/classes/${c.id}`}
                                className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-sky-500/60 hover:-translate-y-0.5 p-5 flex flex-col justify-between transition shadow-xs"
                            >
                                <div>
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="h-9 w-9 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400">
                                            <BookOpen className="w-4 h-4" />
                                        </div>
                                        {c.section && (
                                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
                                                {c.section}
                                            </span>
                                        )}
                                    </div>
                                    <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition">
                                        {c.name}
                                    </h2>
                                    {c.teacher_name && (
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{c.teacher_name}</p>
                                    )}
                                    {c.description && (
                                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{c.description}</p>
                                    )}
                                </div>

                                <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                    <span>{c.tasks_count} task(s)</span>
                                    <span className="inline-flex items-center gap-1">
                                        <Users className="w-3.5 h-3.5" /> {c.students_count}
                                    </span>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
