import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { Code2 } from 'lucide-react';

export default function Register() {
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
        role: 'student',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/register');
    };

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
            <Head title="Register" />
            <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl">
                <div className="flex items-center gap-3 mb-6">
                    <div className="h-10 w-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                        <Code2 className="w-5 h-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight">Create Account</h1>
                        <p className="text-xs text-slate-400">Join LetsCode as a student or teacher</p>
                    </div>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                        <input
                            type="text"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                            required
                        />
                        {errors.name && <p className="mt-1 text-xs text-rose-400">{errors.name}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
                        <input
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                            required
                        />
                        {errors.email && <p className="mt-1 text-xs text-rose-400">{errors.email}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Account Type</label>
                        <div className="grid grid-cols-2 gap-2">
                            {(['student', 'teacher'] as const).map((role) => (
                                <button
                                    key={role}
                                    type="button"
                                    onClick={() => setData('role', role)}
                                    className={`rounded-lg border px-3 py-2 text-xs font-semibold capitalize transition cursor-pointer ${
                                        data.role === role
                                            ? 'border-sky-500 bg-sky-500/15 text-sky-300'
                                            : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200'
                                    }`}
                                >
                                    {role}
                                </button>
                            ))}
                        </div>
                        {errors.role && <p className="mt-1 text-xs text-rose-400">{errors.role}</p>}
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

                    <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">Confirm Password</label>
                        <input
                            type="password"
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none"
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
                    >
                        {processing ? 'Creating account...' : 'Create Account'}
                    </button>
                </form>

                <p className="mt-6 text-center text-xs text-slate-400">
                    Already have an account?{' '}
                    <Link href="/login" className="text-sky-400 hover:text-sky-300 font-medium">
                        Sign In
                    </Link>
                </p>
            </div>
        </div>
    );
}
