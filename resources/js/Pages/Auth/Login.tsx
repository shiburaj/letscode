import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { Sparkles } from 'lucide-react';
import BrandLogo from '@/Components/BrandLogo';
import ThemeToggle from '@/Components/ThemeToggle';

interface DemoAccount {
    label: string;
    email: string;
    password: string;
    variant: 'sky' | 'emerald';
}

interface LoginProps {
    showDemoAccounts?: boolean;
    demoAccounts?: DemoAccount[];
}

export default function Login({ showDemoAccounts = false, demoAccounts = [] }: LoginProps) {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: true,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/login');
    };

    const fillDemo = (email: string, password: string) => {
        setData({ email, password, remember: true });
    };

    return (
        <div className="relative min-h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 transition-colors">
            <Head title="Sign In" />

            {/* Ambient Animated Glow */}
            <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-sky-400/20 dark:bg-sky-500/15 blur-3xl animate-float-slow" />
            <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-emerald-400/20 dark:bg-emerald-500/15 blur-3xl animate-float-slow" />

            <div className="absolute top-4 right-4 z-10">
                <ThemeToggle />
            </div>

            <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl p-8 shadow-2xl animate-fade-up">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <BrandLogo size="lg" animated />
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 flex items-center gap-1">
                            <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                            Write, run &amp; auto-grade code with Judge0
                        </p>
                    </div>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email</label>
                        <input
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-sky-500 focus:outline-none transition"
                            required
                            autoFocus
                        />
                        {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Password</label>
                        <input
                            type="password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-sky-500 focus:outline-none transition"
                            required
                        />
                        {errors.password && <p className="mt-1 text-xs text-rose-500">{errors.password}</p>}
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full rounded-lg bg-gradient-to-r from-sky-600 via-indigo-600 to-emerald-600 animate-gradient-pan hover:brightness-110 disabled:opacity-50 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 transition cursor-pointer"
                    >
                        {processing ? 'Signing in...' : 'Sign In'}
                    </button>
                </form>

                {showDemoAccounts && demoAccounts.length > 0 && (
                    <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                        <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                            Demo Accounts (password: password)
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                            {demoAccounts.map((account) => (
                                <button
                                    key={account.email}
                                    type="button"
                                    onClick={() => fillDemo(account.email, account.password)}
                                    className={`rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 ${
                                        account.variant === 'emerald'
                                            ? 'hover:border-emerald-500'
                                            : 'hover:border-sky-500'
                                    } px-3 py-2 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition cursor-pointer`}
                                >
                                    {account.label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Need an account?{' '}
                    <Link href="/register" className="text-sky-600 dark:text-sky-400 hover:underline font-medium">
                        Register
                    </Link>
                </p>
            </div>
        </div>
    );
}
