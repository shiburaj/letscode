import React from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { Award, BookOpen, GraduationCap, LogOut, Shield, Terminal, Trophy, Users } from 'lucide-react';
import BrandLogo from '@/Components/BrandLogo';
import ThemeToggle from '@/Components/ThemeToggle';
import { PageProps } from '@/types';

interface AppLayoutProps {
    children: React.ReactNode;
    fullHeight?: boolean;
}

export default function AppLayout({ children, fullHeight = false }: AppLayoutProps) {
    const { auth, flash } = usePage<PageProps>().props;
    const user = auth.user;
    const isAdmin = user?.role === 'admin';
    const isTeacher = user?.role === 'teacher' || isAdmin;

    const handleLogout = () => {
        router.post('/logout');
    };

    return (
        <div
            className={`min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200 ${
                fullHeight ? 'h-screen overflow-hidden' : ''
            }`}
        >
            <header className="h-14 shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur px-4 sm:px-6 flex items-center justify-between transition-colors">
                <div className="flex items-center gap-5">
                    <Link
                        href={isAdmin ? '/admin' : isTeacher ? '/teacher/tasks' : '/tasks'}
                        className="flex items-center"
                    >
                        <BrandLogo size="sm" />
                    </Link>

                    {user && (
                        <nav className="flex items-center gap-1 text-sm overflow-x-auto">
                            <Link
                                href="/tasks"
                                className="px-3 py-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 whitespace-nowrap"
                            >
                                <Terminal className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                Problems
                            </Link>
                            <Link
                                href="/classes"
                                className="px-3 py-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 whitespace-nowrap"
                            >
                                <BookOpen className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                                Classes
                            </Link>
                            <Link
                                href="/competitions"
                                className="px-3 py-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 whitespace-nowrap"
                            >
                                <Trophy className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
                                Competitions
                            </Link>
                            <Link
                                href="/leaderboard"
                                className="px-3 py-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 whitespace-nowrap"
                            >
                                <Award className="w-3.5 h-3.5 text-orange-500 dark:text-orange-400" />
                                Top Performers
                            </Link>
                            {isTeacher && (
                                <>
                                    <Link
                                        href="/teacher/tasks"
                                        className="px-3 py-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 whitespace-nowrap"
                                    >
                                        <GraduationCap className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                                        Teacher Tasks
                                    </Link>
                                    <Link
                                        href="/teacher/classes"
                                        className="px-3 py-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 whitespace-nowrap"
                                    >
                                        <Users className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                                        Teacher Classes
                                    </Link>
                                    <Link
                                        href="/teacher/competitions"
                                        className="px-3 py-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1.5 whitespace-nowrap"
                                    >
                                        <Trophy className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                                        Contests
                                    </Link>
                                </>
                            )}
                            {isAdmin && (
                                <Link
                                    href="/admin"
                                    className="px-3 py-1.5 rounded-md text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition flex items-center gap-1.5 font-medium whitespace-nowrap"
                                >
                                    <Shield className="w-3.5 h-3.5" />
                                    Admin
                                </Link>
                            )}
                        </nav>
                    )}
                </div>

                <div className="flex items-center gap-2.5">
                    <ThemeToggle />

                    {user && (
                        <>
                            <div className="hidden sm:flex items-center gap-2 text-xs pl-1">
                                <span className="text-slate-700 dark:text-slate-300 font-medium">{user.name}</span>
                                <span
                                    className={`px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold text-[10px] border ${
                                        isAdmin
                                            ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
                                            : isTeacher
                                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                    }`}
                                >
                                    {user.role}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                            >
                                <LogOut className="w-3.5 h-3.5" />
                                <span className="hidden md:inline">Sign out</span>
                            </button>
                        </>
                    )}
                </div>
            </header>

            {user && user.role === 'student' && user.teacher_request_status === 'pending' && (
                <div className="px-4 sm:px-6 pt-3 shrink-0 animate-fade-up">
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-200">
                        Your request for a <strong>Teacher</strong> account is pending administrator approval. You currently have full Student access.
                    </div>
                </div>
            )}

            {(flash.success || flash.error) && (
                <div className="px-4 sm:px-6 pt-3 shrink-0 animate-fade-up">
                    {flash.success && (
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
                            {flash.success}
                        </div>
                    )}
                    {flash.error && (
                        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-700 dark:text-rose-300">
                            {flash.error}
                        </div>
                    )}
                </div>
            )}

            <main className={fullHeight ? 'flex-1 min-h-0 flex flex-col' : 'flex-1'}>
                {children}
            </main>
        </div>
    );
}
