import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { BookOpen, Calendar, Clock, KeyRound, Lock, Trophy, Users } from 'lucide-react';
import AppLayout from '@/Components/AppLayout';

interface CompetitionCard {
    id: number;
    title: string;
    slug: string;
    description: string | null;
    visibility: 'public' | 'private';
    scoring_mode: 'points' | 'icpc';
    status: 'upcoming' | 'live' | 'ended';
    starts_at: string;
    ends_at: string;
    teacher_name: string | null;
    classroom_name: string | null;
    tasks_count: number;
    participants_count: number;
    has_joined: boolean;
}

export default function StudentCompetitionsIndex({ competitions }: { competitions: CompetitionCard[] }) {
    const joinForm = useForm({ join_code: '' });

    const handleJoinByCode = (e: React.FormEvent) => {
        e.preventDefault();
        joinForm.post('/competitions/join');
    };

    const live = competitions.filter((c) => c.status === 'live');
    const upcoming = competitions.filter((c) => c.status === 'upcoming');
    const ended = competitions.filter((c) => c.status === 'ended');

    const renderSection = (title: string, items: CompetitionCard[], accent: string) => {
        if (items.length === 0) return null;
        return (
            <section className="space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${accent}`} />
                    {title} ({items.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {items.map((c) => (
                        <Link
                            key={c.id}
                            href={`/competitions/${c.slug}`}
                            className="group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-sky-500/60 hover:-translate-y-0.5 p-5 flex flex-col justify-between transition shadow-xs"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-2">
                                    <span
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase border ${
                                            c.status === 'live'
                                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                                : c.status === 'upcoming'
                                                ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                                        }`}
                                    >
                                        {c.status === 'live' && (
                                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        )}
                                        {c.status}
                                    </span>

                                    <div className="flex items-center gap-1">
                                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold uppercase text-slate-600 dark:text-slate-300">
                                            {c.scoring_mode === 'icpc' ? 'ICPC' : 'Points'}
                                        </span>
                                        {c.visibility === 'private' && (
                                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                                                <Lock className="w-2.5 h-2.5" /> Private
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition">
                                    {c.title}
                                </h3>

                                {c.classroom_name && (
                                    <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                                        <BookOpen className="w-3 h-3" /> {c.classroom_name}
                                    </div>
                                )}

                                <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                                    <div className="flex items-center gap-1.5">
                                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                                        <span>Starts: {new Date(c.starts_at).toLocaleString()}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Clock className="w-3.5 h-3.5 shrink-0" />
                                        <span>Ends: {new Date(c.ends_at).toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                <span>{c.tasks_count} task(s)</span>
                                <span className="inline-flex items-center gap-1">
                                    <Users className="w-3.5 h-3.5" /> {c.participants_count}
                                </span>
                                {c.has_joined && (
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">Joined</span>
                                )}
                            </div>
                        </Link>
                    ))}
                </div>
            </section>
        );
    };

    return (
        <AppLayout>
            <Head title="Competitions" />
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8 animate-fade-up">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500">
                            <Trophy className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                                Coding Competitions
                            </h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Compete in timed contests with automatic time tracking and live leaderboards.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Join Private Competition Card */}
                <form
                    onSubmit={handleJoinByCode}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs"
                >
                    <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                            <KeyRound className="w-4 h-4" />
                        </div>
                        <div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                Join a Private Competition
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                Enter the join code (e.g. <code>CMP-XXXXXX</code>) shared by your organizer.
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
                                placeholder="CMP-XXXXXX"
                                className="w-36 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 font-mono text-sm uppercase tracking-wider text-center text-slate-900 dark:text-white focus:border-amber-500 focus:outline-none"
                                required
                            />
                            <button
                                type="submit"
                                disabled={joinForm.processing || !joinForm.data.join_code.trim()}
                                className="rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
                            >
                                {joinForm.processing ? 'Joining...' : 'Join'}
                            </button>
                        </div>
                        {joinForm.errors.join_code && (
                            <p className="mt-1 text-xs text-rose-500">{joinForm.errors.join_code}</p>
                        )}
                    </div>
                </form>

                {competitions.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-12 text-center">
                        <p className="text-slate-700 dark:text-slate-300 font-medium">No competitions available yet.</p>
                        <p className="text-xs text-slate-500 mt-1">
                            Enter a private competition code above or check back later.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-8">
                        {renderSection('Live Now', live, 'bg-emerald-500 animate-pulse')}
                        {renderSection('Upcoming', upcoming, 'bg-sky-500')}
                        {renderSection('Past Competitions', ended, 'bg-slate-400')}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
