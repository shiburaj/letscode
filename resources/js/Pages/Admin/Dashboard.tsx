import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Activity,
    BookOpen,
    Check,
    CheckCircle2,
    Clock,
    Code2,
    Copy,
    Cpu,
    Globe,
    KeyRound,
    Link2,
    Lock,
    Plus,
    RefreshCw,
    Shield,
    Star,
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
    teacher_request_status: 'pending' | 'approved' | 'rejected' | null;
    tasks_count: number;
    teaching_classrooms_count: number;
    enrolled_classrooms_count: number;
    submissions_count: number;
}

interface TeacherRequestItem {
    id: number;
    name: string;
    email: string;
    note: string | null;
    requested_at: string | null;
}

interface InviteTokenItem {
    id: number;
    token: string;
    label: string | null;
    creator_name: string | null;
    max_uses: number | null;
    uses_count: number;
    expires_at: string | null;
    is_active: boolean;
    status: 'active' | 'revoked' | 'expired' | 'exhausted';
    created_at: string | null;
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
    is_task_of_the_day: boolean;
    visibility: 'public' | 'private';
    access_code: string | null;
    teacher_name: string | null;
    classroom_name: string | null;
    test_cases_count: number;
    submit_count: number;
    attempted_by: number;
    solved_by: number;
    acceptance_rate: number | null;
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
        pending_teacher_requests: number;
        active_invite_tokens: number;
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
    teacher_requests: TeacherRequestItem[];
    invite_tokens: InviteTokenItem[];
    classrooms: AdminClassroomItem[];
    tasks: AdminTaskItem[];
    languages: AdminLanguageItem[];
}

export default function AdminDashboard({
    stats,
    judge0,
    users,
    teacher_requests,
    invite_tokens,
    classrooms,
    tasks,
    languages,
}: Props) {
    const { auth } = usePage<PageProps>().props;
    const [tab, setTab] = useState<'overview' | 'requests' | 'invites' | 'users' | 'classes' | 'tasks' | 'languages'>('overview');
    const [roleFilter, setRoleFilter] = useState<string>('');
    const [userSearch, setUserSearch] = useState('');
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const createUserForm = useForm({
        name: '',
        email: '',
        password: '',
        role: 'teacher',
    });

    const inviteForm = useForm({
        label: '',
        max_uses: '',
        expires_at: '',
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

    const handleToggleTotd = (slug: string) => {
        router.post(`/teacher/tasks/${slug}/task-of-the-day`, {}, { preserveScroll: true });
    };

    const handleApproveRequest = (req: TeacherRequestItem) => {
        router.post(`/admin/teacher-requests/${req.id}/approve`, {}, { preserveScroll: true });
    };

    const handleRejectRequest = (req: TeacherRequestItem) => {
        if (!window.confirm(`Reject teacher request from "${req.name}"?`)) return;
        router.post(`/admin/teacher-requests/${req.id}/reject`, {}, { preserveScroll: true });
    };

    const handleCreateInvite = (e: React.FormEvent) => {
        e.preventDefault();
        inviteForm.post('/admin/invite-tokens', {
            preserveScroll: true,
            onSuccess: () => inviteForm.reset(),
        });
    };

    const handleToggleInvite = (id: number) => {
        router.post(`/admin/invite-tokens/${id}/toggle`, {}, { preserveScroll: true });
    };

    const handleDeleteInvite = (item: InviteTokenItem) => {
        if (!window.confirm(`Delete invite token "${item.token}"?`)) return;
        router.delete(`/admin/invite-tokens/${item.id}`, { preserveScroll: true });
    };

    const copyText = (key: string, value: string) => {
        navigator.clipboard?.writeText(value);
        setCopiedKey(key);
        window.setTimeout(() => setCopiedKey(null), 1800);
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
                            ['requests', `Requests (${teacher_requests.length})`],
                            ['invites', `Invite Tokens (${invite_tokens.length})`],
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
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 ${
                                tab === key
                                    ? 'bg-sky-600 text-white shadow-sm'
                                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            {label}
                            {key === 'requests' && teacher_requests.length > 0 && (
                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                                    tab === 'requests' ? 'bg-white text-sky-700' : 'bg-amber-500 text-white'
                                }`}>
                                    {teacher_requests.length}
                                </span>
                            )}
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

                        {stats.pending_teacher_requests > 0 && (
                            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3 text-sm text-amber-800 dark:text-amber-200">
                                    <Clock className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
                                    <span>
                                        <strong>{stats.pending_teacher_requests}</strong> pending teacher{' '}
                                        {stats.pending_teacher_requests === 1 ? 'request awaits' : 'requests await'} review.
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setTab('requests')}
                                    className="rounded-lg bg-amber-600 hover:bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                                >
                                    Review Requests →
                                </button>
                            </div>
                        )}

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

                {/* Teacher Requests Tab */}
                {tab === 'requests' && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70">
                        {teacher_requests.length === 0 ? (
                            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                                No pending teacher requests right now.
                            </div>
                        ) : (
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500">
                                    <tr>
                                        <th className="px-4 py-3">Applicant</th>
                                        <th className="px-4 py-3">Note</th>
                                        <th className="px-4 py-3">Requested</th>
                                        <th className="px-4 py-3 text-right">Decision</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                    {teacher_requests.map((req) => (
                                        <tr key={req.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                            <td className="px-4 py-3">
                                                <div className="font-semibold text-slate-900 dark:text-white">{req.name}</div>
                                                <div className="text-xs text-slate-500">{req.email}</div>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-sm">
                                                {req.note || <span className="text-slate-400 italic">No note provided</span>}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                                                {req.requested_at ? new Date(req.requested_at).toLocaleString() : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleApproveRequest(req)}
                                                        className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                                                    >
                                                        Approve
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRejectRequest(req)}
                                                        className="rounded-lg border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                                                    >
                                                        Reject
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                )}

                {/* Invite Tokens Tab */}
                {tab === 'invites' && (
                    <div className="space-y-6">
                        <form
                            onSubmit={handleCreateInvite}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-4"
                        >
                            <div className="flex items-center gap-2">
                                <KeyRound className="w-4 h-4 text-amber-500" />
                                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                                    Create Multi-Use Teacher Invite Token
                                </h2>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                <div>
                                    <label className="block text-[11px] text-slate-500 mb-1">Label (optional)</label>
                                    <input
                                        type="text"
                                        placeholder="e.g., CS Faculty 2026"
                                        value={inviteForm.data.label}
                                        onChange={(e) => inviteForm.setData('label', e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] text-slate-500 mb-1">
                                        Max Uses (blank = unlimited)
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        placeholder="Unlimited"
                                        value={inviteForm.data.max_uses}
                                        onChange={(e) => inviteForm.setData('max_uses', e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                                    />
                                    {inviteForm.errors.max_uses && (
                                        <p className="mt-1 text-[11px] text-rose-500">{inviteForm.errors.max_uses}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-[11px] text-slate-500 mb-1">
                                        Expires At (optional)
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={inviteForm.data.expires_at}
                                        onChange={(e) => inviteForm.setData('expires_at', e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                                    />
                                    {inviteForm.errors.expires_at && (
                                        <p className="mt-1 text-[11px] text-rose-500">{inviteForm.errors.expires_at}</p>
                                    )}
                                </div>
                                <div className="flex items-end">
                                    <button
                                        type="submit"
                                        disabled={inviteForm.processing}
                                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                                    >
                                        <Plus className="w-3.5 h-3.5" /> Generate Token
                                    </button>
                                </div>
                            </div>
                        </form>

                        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70">
                            {invite_tokens.length === 0 ? (
                                <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                                    No teacher invite tokens yet. Generate one above to share with faculty.
                                </div>
                            ) : (
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs uppercase text-slate-500">
                                        <tr>
                                            <th className="px-4 py-3">Token &amp; Label</th>
                                            <th className="px-4 py-3">Usage</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-4 py-3">Expires</th>
                                            <th className="px-4 py-3 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                        {invite_tokens.map((item) => {
                                            const shareUrl = `${window.location.origin}/register?invite=${encodeURIComponent(item.token)}`;
                                            return (
                                                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
                                                                {item.token}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                onClick={() => copyText(`tok-${item.id}`, item.token)}
                                                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                                                                title="Copy token"
                                                            >
                                                                {copiedKey === `tok-${item.id}` ? (
                                                                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                                                                ) : (
                                                                    <Copy className="w-3.5 h-3.5" />
                                                                )}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => copyText(`url-${item.id}`, shareUrl)}
                                                                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                                                                title="Copy shareable registration link"
                                                            >
                                                                {copiedKey === `url-${item.id}` ? (
                                                                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                                                                ) : (
                                                                    <Link2 className="w-3.5 h-3.5" />
                                                                )}
                                                            </button>
                                                        </div>
                                                        {item.label && (
                                                            <div className="text-xs text-slate-500 mt-0.5">{item.label}</div>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300">
                                                        {item.uses_count} / {item.max_uses ?? '∞'}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span
                                                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize border ${
                                                                item.status === 'active'
                                                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                                                    : item.status === 'revoked'
                                                                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                                                                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                                            }`}
                                                        >
                                                            {item.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-xs text-slate-500">
                                                        {item.expires_at
                                                            ? new Date(item.expires_at).toLocaleString()
                                                            : 'Never'}
                                                    </td>
                                                    <td className="px-4 py-3 text-right whitespace-nowrap">
                                                        <div className="inline-flex items-center gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleInvite(item.id)}
                                                                className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                                            >
                                                                {item.is_active ? 'Revoke' : 'Reactivate'}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteInvite(item)}
                                                                className="p-1.5 rounded text-slate-400 hover:text-rose-500 cursor-pointer"
                                                                title="Delete token"
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            )}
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
                                                <div className="flex items-center gap-2">
                                                    <span className="font-semibold text-slate-900 dark:text-slate-100">{u.name}</span>
                                                    {u.role === 'student' && u.teacher_request_status === 'pending' && (
                                                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                                                            Pending Teacher
                                                        </span>
                                                    )}
                                                </div>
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
                                    <th className="px-4 py-3">Stats</th>
                                    <th className="px-4 py-3 text-right">Manage</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                                {tasks.map((t) => (
                                    <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <div className="font-semibold text-slate-900 dark:text-white">{t.title}</div>
                                                {t.is_task_of_the_day && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                                                        <Star className="w-3 h-3 fill-current" /> TOTD
                                                    </span>
                                                )}
                                            </div>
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
                                        <td className="px-4 py-3 font-mono text-xs text-slate-500">
                                            <div className="flex items-center gap-2">
                                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                                    {t.solved_by} solved
                                                </span>
                                                {t.acceptance_rate !== null && (
                                                    <span>{t.acceptance_rate}%</span>
                                                )}
                                            </div>
                                            <div className="text-[11px]">
                                                {t.attempted_by} tried · {t.submit_count} subs · {t.test_cases_count} cases
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleTotd(t.slug)}
                                                    className={`p-1.5 rounded-md transition cursor-pointer ${
                                                        t.is_task_of_the_day
                                                            ? 'text-amber-500 bg-amber-500/15 hover:bg-amber-500/25'
                                                            : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                                                    }`}
                                                    title={
                                                        t.is_task_of_the_day
                                                            ? 'Remove as Task of the Day'
                                                            : 'Set as Task of the Day'
                                                    }
                                                >
                                                    <Star className={`w-4 h-4 ${t.is_task_of_the_day ? 'fill-current' : ''}`} />
                                                </button>
                                                <Link
                                                    href={`/teacher/tasks/${t.slug}/edit`}
                                                    className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                                                >
                                                    Edit →
                                                </Link>
                                            </div>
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
