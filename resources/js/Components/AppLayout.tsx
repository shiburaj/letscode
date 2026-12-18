import React from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { BookOpen, Code2, GraduationCap, LogOut, Terminal, Users } from 'lucide-react';
import { PageProps } from '@/types';

interface AppLayoutProps {
    children: React.ReactNode;
    fullHeight?: boolean;
}

export default function AppLayout({ children, fullHeight = false }: AppLayoutProps) {
    const { auth, flash } = usePage<PageProps>().props;
    const user = auth.user;
    const isTeacher = user?.role === 'teacher' || user?.role === 'admin';

    const handleLogout = () => {
        router.post('/logout');
    };

    return (
        <div className={`min-h-screen flex flex-col bg-slate-950 text-slate-100 ${fullHeight ? 'h-screen overflow-hidden' : ''}`}>
            <header className="h-14 shrink-0 border-b border-slate-800 bg-slate-900/90 backdrop-blur px-4 sm:px-6 flex items-center justify-between">
                <div className="flex items-center gap-6">
                    <Link href={isTeacher ? '/teacher/tasks' : '/tasks'} className="flex items-center gap-2 font-semibold text-slate-100 hover:text-sky-400 transition">
                        <div className="h-8 w-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                            <Code2 className="w-4 h-4" />
                        </div>
                        <span className="tracking-tight text-base">LetsCode</span>
                    </Link>

                    {user && (
                        <nav className="flex items-center gap-1 text-sm">
                            <Link
                                href="/tasks"
                                className="px-3 py-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition flex items-center gap-1.5"
                            >
                                <Terminal className="w-3.5 h-3.5 text-slate-400" />
                                Problems
                            </Link>
                            <Link
                                href="/classes"
                                className="px-3 py-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition flex items-center gap-1.5"
                            >
                                <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                                Classes
                            </Link>
                            {isTeacher && (
                                <>
                                    <Link
                                        href="/teacher/tasks"
                                        className="px-3 py-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition flex items-center gap-1.5"
                                    >
                                        <GraduationCap className="w-3.5 h-3.5 text-sky-400" />
                                        Teacher Tasks
                                    </Link>
                                    <Link
                                        href="/teacher/classes"
                                        className="px-3 py-1.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition flex items-center gap-1.5"
                                    >
                                        <Users className="w-3.5 h-3.5 text-amber-400" />
                                        Teacher Classes
                                    </Link>
                                </>
                            )}
                        </nav>
                    )}
                </div>

                {user && (
                    <div className="flex items-center gap-3">
                        <div className="hidden sm:flex items-center gap-2 text-xs">
                            <span className="text-slate-300 font-medium">{user.name}</span>
                            <span
                                className={`px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold text-[10px] ${
                                    isTeacher
                                        ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                                        : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                }`}
                            >
                                {user.role}
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-800 transition cursor-pointer"
                        >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Sign out</span>
                        </button>
                    </div>
                )}
            </header>

            {(flash.success || flash.error) && (
                <div className="px-4 sm:px-6 pt-3 shrink-0">
                    {flash.success && (
                        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300">
                            {flash.success}
                        </div>
                    )}
                    {flash.error && (
                        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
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
