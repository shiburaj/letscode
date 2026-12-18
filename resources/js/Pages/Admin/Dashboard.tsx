import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Activity,
    BookOpen,
    CheckCircle2,
    Code2,
    Cpu,
    Globe,
    Lock,
    Plus,
    RefreshCw,
    Shield,
    Trash2,
    Users,
    XCircle,
} from 'lucide-react';
import AppLayout from '@/Components/AppLayout';
import { DifficultyBadge } from '@/Components/StatusBadge';
import { PageProps } from '@/types';

interface AdminUserItem {
    id: number;
    name: string;
    email: string;
    role: 'student' | 'teacher' | 'admin';
    tasks_count: number;
    teaching_classrooms_count: number;
    enrolled_classrooms_count: number;
    submissions_count: number;
}

interface AdminClassroomItem {
    id: number;
    name: string;
    section: string | null;
    join_code: string;
    teacher_name: string | null;
    students_count: number;
    tasks_count: number;
}

interface AdminTaskItem {
    id: number;
    title: string;
    slug: string;
    difficulty: string;
    is_published: boolean;
    visibility: 'public' | 'private';
    access_code: string | null;
    teacher_name: string | null;
    classroom_name: string | null;
    test_cases_count: number;
    submit_count: number;
}

interface AdminLanguageItem {
    id: number;
    judge0_id: number;
    name: string;
    monaco_language: string | null;
    is_active: boolean;
}

interface Props {
    stats: {
        total_users: number;
        students: number;
        teachers: number;
        admins: number;
        classrooms: number;
        tasks: number;
        published_tasks: number;
        submissions: number;
        accepted_submissions: number;
    };
    judge0: {
        online: boolean;
        version: string | null;
        error: string | null;
    };
    users: AdminUserItem[];
    classrooms: AdminClassroomItem[];
    tasks: AdminTaskItem[];
    languages: AdminLanguageItem[];
}

export default function AdminDashboard({ stats, judge0, users, classrooms, tasks, languages }: Props) {
    const { auth } = usePage<PageProps>().props;
    const [tab, setTab] = useState<'overview' | 'users' | 'classes' | 'tasks' | 'languages'>('overview');
    const [roleFilter, setRoleFilter] = useState<string>('');
    const [userSearch, setUserSearch] = useState('');

    const createUserForm = useForm({
        name: '',
        email: '',
        password: '',
        role: 'teacher',
    });

    const handleCreateUser = (e: React.FormEvent) => {
        e.preventDefault();
        createUserForm.post('/admin/users', {
            preserveScroll: true,
            onSuccess: () => createUserForm.reset('name', 'email', 'password'),
        });
    };

    const handleRoleChange = (user: AdminUserItem, nextRole: string) => {
        router.put(
            `/admin/users/${user.id}`,
            { name: user.name, email: user.email, role: nextRole },
            { preserveScroll: true }
        );
    };

    const handleDeleteUser = (user: AdminUserItem) => {
        if (!window.confirm(`Delete user "${user.name}" (${user.email})?`)) return;
        router.delete(`/admin/users/${user.id}`, { preserveScroll: true });
    };

    const handleSyncLanguages = () => {
        router.post('/admin/languages/sync', {}, { preserveScroll: true });
    };

    const handleToggleLanguage = (langId: number) => {
        router.post(`/admin/languages/${langId}/toggle`, {}, { preserveScroll: true });
    };

    const filteredUsers = users.filter((u) => {
        if (roleFilter && u.role !== roleFilter) return false;
        if (userSearch) {
            const q = userSearch.toLowerCase();
            return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
        }
        return true;
    });

    const acceptRate =
        stats.submissions > 0 ? Math.round((stats.accepted_submissions / stats.submissions) * 100) : 0;

    return (
        <AppLayout>
            <Head title="Admin Control Center" />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-500 dark:text-indigo-400">
                            <Shield className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                                System Admin Control Center
                            </h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Manage users, classes, tasks, and Judge0 execution languages across LetsCode.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handleSyncLanguages}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition cursor-pointer"
                        >
                            <RefreshCw className="w-3.5 h-3.5 text-sky-500" />
                            Sync Judge0 Languages
                        </button>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
                    {(
                        [
                            ['overview', 'Overview'],
                            ['users', `Users (${users.length})`],
                            ['classes', `All Classes (${classrooms.length})`],
                            ['tasks', `All Tasks (${tasks.length})`],
                            ['languages', `Languages (${languages.length})`],
                        ] as const
                    ).map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setTab(key)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                tab === key
                                    ? 'bg-sky-600 text-white shadow-sm'
                                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {/* Overview Tab */}
                {tab === 'overview' && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 hover:-translate-y-0.5 transition">
                                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                    <span>Total Users</span>
                                    <Users className="w-4 h-4 text-sky-500" />
                                </div>
                                <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                                    {stats.total_users}
                                </div>
                                <div className="mt-1 text-xs text-slate-500">
                                    {stats.students} students · {stats.teachers} teachers · {stats.admins} admins
                                </div>
                            </div>

                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 hover:-translate-y-0.5 transition">
                                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                    <span>Classes</span>
                                    <BookOpen className="w-4 h-4 text-amber-500" />
                                </div>
                                <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                                    {stats.classrooms}
                                </div>
                                <div className="mt-1 text-xs text-slate-500">Active classroom groups</div>
                            </div>

                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 hover:-translate-y-0.5 transition">
                                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                    <span>Coding Tasks</span>
                                    <Code2 className="w-4 h-4 text-emerald-500" />
                                </div>
                                <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                                    {stats.tasks}
                                </div>
                                <div className="mt-1 text-xs text-slate-500">
                                    {stats.published_tasks} published
                                </div>
                            </div>

                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 hover:-translate-y-0.5 transition">
                                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                    <span>Submissions</span>
                                    <Activity className="w-4 h-4 text-indigo-500" />
                                </div>
                                <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                                    {stats.submissions}
                                </div>
                                <div className="mt-1 text-xs text-slate-500">
                                    {acceptRate}% accepted ({stats.accepted_submissions})
                                </div>
                            </div>
                        </div>

                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <Cpu className="w-6 h-6 text-sky-500" />
                                <div>
                                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                        Judge0 Execution Engine
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400">
                                        {judge0.online
                                            ? `Connected · Judge0 v${judge0.version}`
                                            : `Offline (${judge0.error ?? 'unreachable'})`}
                                    </div>
                                </div>
                            </div>
                            <span
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                                    judge0.online
                                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30'
                                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30'
                                }`}
                            >
                                {judge0.online ? (
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : (
                                    <XCircle className="w-3.5 h-3.5" />
                                )}
                                {judge0.online ? 'Online' : 'Offline'}
                            </span>
                        </div>
                    </div>
                )}

                {/* Users Tab */}
                {tab === 'users' && (
                    <div className="space-y-6">
                        <form
                            onSubmit={handleCreateUser}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4"
                        >
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Add User</h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                                <input
                                    type="text"
                                    placeholder="Full Name"
                                    value={createUserForm.data.name}
                                    onChange={(e) => createUserForm.setData('name', e.target.value)}
                                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                                    required
                                />
                                <input
                                    type="email"
                                    placeholder="Email"
                                    value={createUserForm.data.email}
                                    onChange={(e) => createUserForm.setData('email', e.target.value)}
                                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                                    required
                                />
                                <input
                                    type="password"
                                    placeholder="Password (min 8)"
                                    value={createUserForm.data.password}
                                    onChange={(e) => createUserForm.setData('password', e.target.value)}
                                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                                    required
                                />
                                <select
                                    value={createUserForm.data.role}
                                    onChange={(e) => createUserForm.setData('role', e.target.value)}
                                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                                >
                                    <option value="student">Student</option>
                                    <option value="teacher">Teacher</option>
                                    <option value="admin">Admin</option>
                                </select>
                                <button
                                    type="submit"
                                    disabled={createUserForm.processing}
                                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Create User
                                </button>
                            </div>
                        </form>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <input
                                type="text"
                                placeholder="Filter users by name or email..."
                                value={userSearch}
                                onChange={(e) => setUserSearch(e.target.value)}
                                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white w-64"
                            />
                            <select
                                value={roleFilter}
                                onChange={(e) => setRoleFilter(e.target.value)}
                                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                            >
                                <option value="">All Roles</option>
                                <option value="student">Students</option>
                                <option value="teacher">Teachers</option>
                                <option value="admin">Admins</option>
                            </select>
                        </div>

                        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500">
                                    <tr>
                                        <th className="px-4 py-3">User</th>
                                        <th className="px-4 py-3">Role</th>
                                        <th className="px-4 py-3 text-right">Activity</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                    {filteredUsers.map((u) => (
                                        <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                            <td className="px-4 py-3">
                                                <div className="font-semibold text-slate-900 dark:text-slate-100">{u.name}</div>
                                                <div className="text-xs text-slate-500">{u.email}</div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <select
                                                    value={u.role}
                                                    disabled={auth.user?.id === u.id}
                                                    onChange={(e) => handleRoleChange(u, e.target.value)}
                                                    className="rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs text-slate-800 dark:text-slate-200 disabled:opacity-60"
                                                >
                                                    <option value="student">student</option>
                                                    <option value="teacher">teacher</option>
                                                    <option value="admin">admin</option>
                                                </select>
                                            </td>
                                            <td className="px-4 py-3 text-right text-xs text-slate-500 font-mono">
                                                {u.submissions_count} subs · {u.tasks_count} tasks
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                {auth.user?.id !== u.id && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteUser(u)}
                                                        className="p-1.5 rounded text-slate-400 hover:text-rose-500 cursor-pointer"
                                                        title="Delete user"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* All Classes Tab */}
                {tab === 'classes' && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">Class</th>
                                    <th className="px-4 py-3">Teacher</th>
                                    <th className="px-4 py-3">Join Code</th>
                                    <th className="px-4 py-3 text-right">Students / Tasks</th>
                                    <th className="px-4 py-3 text-right">Manage</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                {classrooms.map((c) => (
                                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                                            {c.name} {c.section && <span className="text-xs text-slate-500">({c.section})</span>}
                                        </td>
                                        <td className="px-4 py-3 text-xs text-slate-500">{c.teacher_name}</td>
                                        <td className="px-4 py-3 font-mono text-xs text-sky-600 dark:text-sky-300">{c.join_code}</td>
                                        <td className="px-4 py-3 text-right text-xs font-mono text-slate-500">
                                            {c.students_count} students · {c.tasks_count} tasks
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <Link
                                                href={`/teacher/classes/${c.id}`}
                                                className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                                            >
                                                Open →
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* All Tasks Tab */}
                {tab === 'tasks' && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70">
                        <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">Task</th>
                                    <th className="px-4 py-3">Teacher / Class</th>
                                    <th className="px-4 py-3">Access</th>
                                    <th className="px-4 py-3 text-right">Stats</th>
                                    <th className="px-4 py-3 text-right">Manage</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                {tasks.map((t) => (
                                    <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                        <td className="px-4 py-3">
                                            <div className="font-semibold text-slate-900 dark:text-white">{t.title}</div>
                                            <div className="mt-0.5 flex items-center gap-2">
                                                <DifficultyBadge difficulty={t.difficulty} />
                                                <span className="text-[11px] text-slate-500">
                                                    {t.is_published ? 'Published' : 'Draft'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-xs text-slate-500">
                                            <div>{t.teacher_name}</div>
                                            {t.classroom_name && <div className="text-sky-600 dark:text-sky-400">{t.classroom_name}</div>}
                                        </td>
                                        <td className="px-4 py-3 text-xs">
                                            {t.visibility === 'private' ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300 font-mono">
                                                    <Lock className="w-3 h-3" /> {t.access_code}
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-300">
                                                    <Globe className="w-3.5 h-3.5" /> Public
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-500">
                                            {t.test_cases_count} cases · {t.submit_count} subs
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <Link
                                                href={`/teacher/tasks/${t.slug}/edit`}
                                                className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                                            >
                                                Edit →
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Languages Tab */}
                {tab === 'languages' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {languages.map((lang) => (
                            <div
                                key={lang.id}
                                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex items-center justify-between gap-3"
                            >
                                <div>
                                    <div className="text-sm font-semibold text-slate-900 dark:text-white">{lang.name}</div>
                                    <div className="text-xs text-slate-500 font-mono">
                                        Judge0 #{lang.judge0_id} · {lang.monaco_language ?? 'plaintext'}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleToggleLanguage(lang.id)}
                                    className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition ${
                                        lang.is_active
                                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700'
                                    }`}
                                >
                                    {lang.is_active ? 'Active' : 'Disabled'}
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
