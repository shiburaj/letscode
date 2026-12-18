import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { Code2 } from 'lucide-react';

export default function Login() {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: true,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/login');
    };

    const fillDemo = (email: string) => {
        setData({ email, password: 'password', remember: true });
    };

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
            <Head title="Sign In" />
            <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl">
                <div className="flex items-center gap-3 mb-6">
                    <div className="h-10 w-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                        <Code2 className="w-5 h-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">LetsCode</h1>
                        <p className="text-xs text-slate-400">Automated coding assessment platform</p>
                    </div>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
                        <input
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                            required
                            autoFocus
                        />
                        {errors.email && <p className="mt-1 text-xs text-rose-400">{errors.email}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                        <input
                            type="password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                            required
                        />
                        {errors.password && <p className="mt-1 text-xs text-rose-400">{errors.password}</p>}
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
                    >
                        {processing ? 'Signing in...' : 'Sign In'}
                    </button>
                </form>

                <div className="mt-6 pt-5 border-t border-slate-800">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400 mb-2">Demo Accounts (password: password)</p>
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={() => fillDemo('teacher@letscode.test')}
                            className="rounded-lg border border-slate-700 bg-slate-950 hover:border-sky-500/50 px-3 py-2 text-xs text-slate-300 hover:text-white transition cursor-pointer"
                        >
                            Fill Teacher
                        </button>
                        <button
                            type="button"
                            onClick={() => fillDemo('student@letscode.test')}
                            className="rounded-lg border border-slate-700 bg-slate-950 hover:border-emerald-500/50 px-3 py-2 text-xs text-slate-300 hover:text-white transition cursor-pointer"
                        >
                            Fill Student
                        </button>
                    </div>
                </div>

                <p className="mt-6 text-center text-xs text-slate-400">
                    Need an account?{' '}
                    <Link href="/register" className="text-sky-400 hover:text-sky-300 font-medium">
                        Register
                    </Link>
                </p>
            </div>
        </div>
    );
}
