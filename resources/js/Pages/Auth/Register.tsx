import React from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { KeyRound, ShieldAlert } from 'lucide-react';
import BrandLogo from '@/Components/BrandLogo';
import ThemeToggle from '@/Components/ThemeToggle';

interface RegisterProps {
    initialInviteToken?: string | null;
}

export default function Register({ initialInviteToken = null }: RegisterProps) {
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
        role: initialInviteToken ? 'teacher' : 'student',
        invite_token: initialInviteToken ?? '',
        teacher_request_note: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/register');
    };

    const isTeacherSelected = data.role === 'teacher';
    const hasInviteToken = data.invite_token.trim().length > 0;

    return (
        <div className="relative min-h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 transition-colors">
            <Head title="Register" />

            <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-indigo-400/20 dark:bg-indigo-500/15 blur-3xl animate-float-slow" />
            <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-sky-400/20 dark:bg-sky-500/15 blur-3xl animate-float-slow" />

            <div className="absolute top-4 right-4 z-10">
                <ThemeToggle />
            </div>

            <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl p-8 shadow-2xl animate-fade-up">
                <div className="mb-6">
                    <BrandLogo size="lg" animated />
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                        Create your student account or request teacher access
                    </p>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Full Name</label>
                        <input
                            type="text"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
                            required
                        />
                        {errors.name && <p className="mt-1 text-xs text-rose-500">{errors.name}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email</label>
                        <input
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
                            required
                        />
                        {errors.email && <p className="mt-1 text-xs text-rose-500">{errors.email}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Account Type</label>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => setData('role', 'student')}
                                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                                    data.role === 'student'
                                        ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                        : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400'
                                }`}
                            >
                                Student
                            </button>
                            <button
                                type="button"
                                onClick={() => setData('role', 'teacher')}
                                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                                    isTeacherSelected
                                        ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                        : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400'
                                }`}
                            >
                                Teacher (Invite / Approval)
                            </button>
                        </div>
                        {errors.role && <p className="mt-1 text-xs text-rose-500">{errors.role}</p>}
                    </div>

                    {isTeacherSelected && (
                        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5 space-y-3 animate-fade-up">
                            <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
                                {hasInviteToken ? (
                                    <KeyRound className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                                )}
                                <p>
                                    {hasInviteToken
                                        ? 'Your invite token will be validated on sign-up for immediate Teacher access.'
                                        : 'Teacher accounts require an invite token or admin approval. Without a token, your account starts as a Student pending review.'}
                                </p>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                    Teacher Invite Token <span className="text-slate-400">(optional)</span>
                                </label>
                                <input
                                    type="text"
                                    value={data.invite_token}
                                    onChange={(e) => setData('invite_token', e.target.value.toUpperCase())}
                                    placeholder="TCH-XXXXXXXXXXXX"
                                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs uppercase tracking-wider text-slate-900 dark:text-slate-100 focus:border-amber-500 focus:outline-none"
                                />
                                {errors.invite_token && (
                                    <p className="mt-1 text-xs text-rose-500">{errors.invite_token}</p>
                                )}
                            </div>

                            {!hasInviteToken && (
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        Note for Admin <span className="text-slate-400">(optional)</span>
                                    </label>
                                    <textarea
                                        rows={2}
                                        maxLength={500}
                                        value={data.teacher_request_note}
                                        onChange={(e) => setData('teacher_request_note', e.target.value)}
                                        placeholder="e.g., CS Department, teaching Data Structures"
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-amber-500 focus:outline-none"
                                    />
                                    {errors.teacher_request_note && (
                                        <p className="mt-1 text-xs text-rose-500">{errors.teacher_request_note}</p>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Password</label>
                        <input
                            type="password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
                            required
                        />
                        {errors.password && <p className="mt-1 text-xs text-rose-500">{errors.password}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Confirm Password</label>
                        <input
                            type="password"
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-sky-500 focus:outline-none"
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full rounded-lg bg-gradient-to-r from-sky-600 via-indigo-600 to-emerald-600 animate-gradient-pan hover:brightness-110 disabled:opacity-50 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 transition cursor-pointer"
                    >
                        {processing
                            ? 'Creating account...'
                            : isTeacherSelected && !hasInviteToken
                            ? 'Create Account & Request Teacher Access'
                            : 'Create Account'}
                    </button>
                </form>

                <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    Already have an account?{' '}
                    <Link href="/login" className="text-sky-600 dark:text-sky-400 hover:underline font-medium">
                        Sign In
                    </Link>
                </p>
            </div>
        </div>
    );
}
