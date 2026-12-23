import React, { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import Editor from '@monaco-editor/react';
import {
    Check,
    CheckCircle2,
    Edit3,
    Eye,
    EyeOff,
    FileCode2,
    FileJson,
    FolderArchive,
    Loader2,
    Plus,
    Save,
    Sparkles,
    Terminal,
    Trash2,
    Upload,
    X,
    XCircle,
} from 'lucide-react';
import { JudgeLanguage, TeacherTestCase } from '@/types';

interface TestCaseManagerProps {
    taskSlug: string;
    testCases: TeacherTestCase[];
    availableLanguages: JudgeLanguage[];
    taskLanguages: {
        id: number;
        name: string;
        monaco_language: string;
        starter_code: string;
    }[];
    isDark: boolean;
}

interface GeneratorCaseDraft {
    id: number;
    stdin: string;
    is_sample: boolean;
    points: number;
}

interface GeneratorPreviewRow {
    index: number;
    stdin: string;
    expected_output: string;
    is_sample: boolean;
    points: number;
    status_description: string | null;
    time_sec: number | null;
    memory_kb: number | null;
    ok: boolean;
    error: string | null;
}

const SAMPLE_JSON = `[
  { "stdin": "2 3\\n", "expected_output": "5\\n", "is_sample": true, "points": 25 },
  { "stdin": "10 20\\n", "expected_output": "30\\n", "is_sample": false, "points": 25 }
]`;

const SAMPLE_CSV = `stdin,expected_output,is_sample,points
"2 3",5,true,25
"10 20",30,false,25`;

function getCsrfToken(): string {
    return document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '';
}

export default function TestCaseManager({
    taskSlug,
    testCases,
    availableLanguages,
    taskLanguages,
    isDark,
}: TestCaseManagerProps) {
    type TabKey = 'manual' | 'generate' | 'zip' | 'structured' | 'pairs';
    const [tab, setTab] = useState<TabKey>('manual');

    // Inline editing state
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editDraft, setEditDraft] = useState<{
        stdin: string;
        expected_output: string;
        is_sample: boolean;
        points: number;
    } | null>(null);

    // Tab 1: Manual Add
    const tcForm = useForm({
        stdin: '',
        expected_output: '',
        is_sample: false,
        points: 25,
    });

    // Tab 2: Reference Solution Auto-Generator
    const genLanguageOptions = useMemo(
        () => (taskLanguages.length > 0 ? taskLanguages : availableLanguages),
        [taskLanguages, availableLanguages]
    );
    const [genLangId, setGenLangId] = useState<number>(genLanguageOptions[0]?.id ?? 0);
    const [genCode, setGenCode] = useState<string>(() => {
        const first = genLanguageOptions[0];
        if (!first) return '';
        if ('starter_code' in first && first.starter_code) return first.starter_code;
        return availableLanguages.find((l) => l.id === first.id)?.default_template ?? '';
    });
    const [genCases, setGenCases] = useState<GeneratorCaseDraft[]>([
        { id: 1, stdin: '', is_sample: true, points: 25 },
        { id: 2, stdin: '', is_sample: false, points: 25 },
    ]);
    const [genBusy, setGenBusy] = useState(false);
    const [genError, setGenError] = useState<string | null>(null);
    const [genPreview, setGenPreview] = useState<GeneratorPreviewRow[] | null>(null);
    const [genSavedMsg, setGenSavedMsg] = useState<string | null>(null);

    // Tab 3: ZIP Upload
    const [zipFile, setZipFile] = useState<File | null>(null);
    const [zipPoints, setZipPoints] = useState(10);
    const [zipDefaultSample, setZipDefaultSample] = useState(false);
    const [zipAutoDetect, setZipAutoDetect] = useState(true);
    const [zipBusy, setZipBusy] = useState(false);

    // Tab 4: JSON / CSV Import
    const [structFormat, setStructFormat] = useState<'json' | 'csv'>('json');
    const [structPayload, setStructPayload] = useState('');
    const [structFile, setStructFile] = useState<File | null>(null);
    const [structPoints, setStructPoints] = useState(10);
    const [structSample, setStructSample] = useState(false);
    const [structBusy, setStructBusy] = useState(false);

    // Tab 5: .in / .out Pairs Upload
    const [pairFiles, setPairFiles] = useState<FileList | null>(null);
    const [pairPoints, setPairPoints] = useState(10);
    const [pairSample, setPairSample] = useState(false);
    const [pairBusy, setPairBusy] = useState(false);

    const startEditing = (tc: TeacherTestCase) => {
        setEditingId(tc.id);
        setEditDraft({
            stdin: tc.stdin,
            expected_output: tc.expected_output,
            is_sample: tc.is_sample,
            points: tc.points,
        });
    };

    const cancelEditing = () => {
        setEditingId(null);
        setEditDraft(null);
    };

    const saveEditing = (tcId: number) => {
        if (!editDraft) return;
        router.put(`/teacher/tasks/${taskSlug}/test-cases/${tcId}`, editDraft, {
            preserveScroll: true,
            onSuccess: () => cancelEditing(),
        });
    };

    const handleToggleSample = (tc: TeacherTestCase) => {
        router.put(
            `/teacher/tasks/${taskSlug}/test-cases/${tc.id}`,
            {
                stdin: tc.stdin,
                expected_output: tc.expected_output,
                is_sample: !tc.is_sample,
                points: tc.points,
            },
            { preserveScroll: true }
        );
    };

    const handleDeleteTestCase = (tc: TeacherTestCase) => {
        if (!window.confirm('Remove this test case?')) return;
        router.delete(`/teacher/tasks/${taskSlug}/test-cases/${tc.id}`, {
            preserveScroll: true,
        });
    };

    const handleAddManual = (e: React.FormEvent) => {
        e.preventDefault();
        tcForm.post(`/teacher/tasks/${taskSlug}/test-cases`, {
            preserveScroll: true,
            onSuccess: () => tcForm.reset('stdin', 'expected_output'),
        });
    };

    const handleAddGenRow = () => {
        setGenCases((prev) => [
            ...prev,
            { id: Date.now() + Math.random(), stdin: '', is_sample: false, points: 25 },
        ]);
    };

    const handleRemoveGenRow = (id: number) => {
        setGenCases((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
    };

    const runGenerator = async (save: boolean) => {
        if (!genLangId || !genCode.trim()) {
            setGenError('Please select a language and enter your reference solution.');
            return;
        }

        setGenBusy(true);
        setGenError(null);
        setGenSavedMsg(null);

        try {
            const res = await fetch(`/teacher/tasks/${taskSlug}/test-cases/generate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
                body: JSON.stringify({
                    judge_language_id: genLangId,
                    source_code: genCode,
                    cases: genCases.map((c) => ({
                        stdin: c.stdin,
                        is_sample: c.is_sample,
                        points: c.points,
                    })),
                    save,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                setGenError(data.message || 'Failed to generate outputs.');
                return;
            }

            setGenPreview(data.results || []);
            if (save) {
                if (data.ok) {
                    setGenSavedMsg(`Saved ${data.saved_count} generated test case(s)!`);
                    router.reload({ only: ['task'] });
                } else {
                    setGenError('One or more inputs failed to execute cleanly. Review errors below before saving.');
                }
            }
        } catch {
            setGenError('Network error while contacting Judge0 generator endpoint.');
        } finally {
            setGenBusy(false);
        }
    };

    const handleZipImport = (e: React.FormEvent) => {
        e.preventDefault();
        if (!zipFile) return;

        setZipBusy(true);
        const fd = new FormData();
        fd.append('archive', zipFile);
        fd.append('points', String(zipPoints));
        fd.append('is_sample', zipDefaultSample ? '1' : '0');
        fd.append('auto_detect_sample', zipAutoDetect ? '1' : '0');

        router.post(`/teacher/tasks/${taskSlug}/test-cases/import-zip`, fd, {
            preserveScroll: true,
            forceFormData: true,
            onFinish: () => {
                setZipBusy(false);
                setZipFile(null);
            },
        });
    };

    const handleStructuredImport = (e: React.FormEvent) => {
        e.preventDefault();
        if (!structFile && !structPayload.trim()) return;

        setStructBusy(true);
        const fd = new FormData();
        fd.append('format', structFormat);
        fd.append('points', String(structPoints));
        fd.append('is_sample', structSample ? '1' : '0');
        if (structFile) {
            fd.append('file', structFile);
        } else {
            fd.append('payload', structPayload);
        }

        router.post(`/teacher/tasks/${taskSlug}/test-cases/import-structured`, fd, {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                setStructPayload('');
                setStructFile(null);
            },
            onFinish: () => setStructBusy(false),
        });
    };

    const handlePairsImport = (e: React.FormEvent) => {
        e.preventDefault();
        if (!pairFiles || pairFiles.length === 0) return;

        setPairBusy(true);
        const fd = new FormData();
        Array.from(pairFiles).forEach((file) => fd.append('files[]', file));
        fd.append('points', String(pairPoints));
        fd.append('is_sample', pairSample ? '1' : '0');

        router.post(`/teacher/tasks/${taskSlug}/test-cases/import`, fd, {
            preserveScroll: true,
            forceFormData: true,
            onFinish: () => {
                setPairBusy(false);
                setPairFiles(null);
            },
        });
    };

    const activeGenLang = genLanguageOptions.find((l) => l.id === genLangId);

    const sampleCount = testCases.filter((tc) => tc.is_sample).length;
    const hiddenCount = testCases.length - sampleCount;
    const totalPoints = testCases.reduce((acc, tc) => acc + tc.points, 0);

    return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-6 space-y-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        Test Cases ({testCases.length})
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {sampleCount} sample (visible) · {hiddenCount} hidden (grading only).
                    </p>
                </div>
                <div className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-xs font-mono font-semibold text-amber-700 dark:text-amber-300">
                    Total Points: {totalPoints}
                </div>
            </div>

            {/* Existing Test Cases List (with Inline Edit) */}
            {testCases.length > 0 && (
                <div className="space-y-3">
                    {testCases.map((tc, index) => {
                        const isEditingRow = editingId === tc.id && editDraft !== null;
                        return (
                            <div
                                key={tc.id}
                                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5">
                                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                            Case #{index + 1}
                                        </span>
                                        {!isEditingRow ? (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleSample(tc)}
                                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer ${
                                                        tc.is_sample
                                                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                                                    }`}
                                                    title="Click to toggle sample/hidden"
                                                >
                                                    {tc.is_sample ? (
                                                        <>
                                                            <Eye className="w-3 h-3" /> Sample (Visible)
                                                        </>
                                                    ) : (
                                                        <>
                                                            <EyeOff className="w-3 h-3" /> Hidden
                                                        </>
                                                    )}
                                                </button>
                                                <span className="text-xs font-mono text-amber-600 dark:text-amber-300">
                                                    {tc.points} pts
                                                </span>
                                            </>
                                        ) : (
                                            <div className="flex flex-wrap items-center gap-3 text-xs">
                                                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={editDraft.is_sample}
                                                        onChange={(e) =>
                                                            setEditDraft({ ...editDraft, is_sample: e.target.checked })
                                                        }
                                                    />
                                                    Sample
                                                </label>
                                                <label className="inline-flex items-center gap-1">
                                                    <span className="text-slate-500">Pts:</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="1000"
                                                        value={editDraft.points}
                                                        onChange={(e) =>
                                                            setEditDraft({
                                                                ...editDraft,
                                                                points: Number(e.target.value),
                                                            })
                                                        }
                                                        className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-xs"
                                                    />
                                                </label>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-1">
                                        {isEditingRow ? (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => saveEditing(tc.id)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                                                >
                                                    <Check className="w-3 h-3" /> Save
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={cancelEditing}
                                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                                                >
                                                    <X className="w-3 h-3" /> Cancel
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => startEditing(tc)}
                                                    className="p-1 rounded text-slate-400 hover:text-sky-500 hover:bg-slate-200 dark:hover:bg-slate-900 transition cursor-pointer"
                                                    title="Edit test case"
                                                >
                                                    <Edit3 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteTestCase(tc)}
                                                    className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-slate-200 dark:hover:bg-slate-900 transition cursor-pointer"
                                                    title="Delete test case"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>

                                {isEditingRow ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div>
                                            <div className="text-[10px] uppercase text-slate-500 mb-1">Stdin</div>
                                            <textarea
                                                rows={3}
                                                value={editDraft.stdin}
                                                onChange={(e) =>
                                                    setEditDraft({ ...editDraft, stdin: e.target.value })
                                                }
                                                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 font-mono text-xs text-slate-900 dark:text-white"
                                            />
                                        </div>
                                        <div>
                                            <div className="text-[10px] uppercase text-slate-500 mb-1">
                                                Expected Output
                                            </div>
                                            <textarea
                                                rows={3}
                                                value={editDraft.expected_output}
                                                onChange={(e) =>
                                                    setEditDraft({ ...editDraft, expected_output: e.target.value })
                                                }
                                                className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 font-mono text-xs text-slate-900 dark:text-white"
                                                required
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
                                        <div>
                                            <div className="text-[10px] uppercase text-slate-500 mb-1">Stdin</div>
                                            <pre className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 text-slate-800 dark:text-slate-200 whitespace-pre-wrap max-h-32 overflow-y-auto">
                                                {tc.stdin || '(empty)'}
                                            </pre>
                                        </div>
                                        <div>
                                            <div className="text-[10px] uppercase text-slate-500 mb-1">
                                                Expected Output
                                            </div>
                                            <pre className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5 text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap max-h-32 overflow-y-auto">
                                                {tc.expected_output}
                                            </pre>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Method Selector Tabs */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 overflow-hidden">
                <div className="px-4 pt-3 border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 flex flex-wrap gap-1.5">
                    {(
                        [
                            ['manual', 'Manual Entry', Terminal],
                            ['generate', 'Auto-Generate (Judge0)', Sparkles],
                            ['zip', 'ZIP Archive', FolderArchive],
                            ['structured', 'JSON / CSV', FileJson],
                            ['pairs', '.in / .out Pairs', FileCode2],
                        ] as const
                    ).map(([key, label, Icon]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setTab(key)}
                            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t-lg text-xs font-semibold border-b-2 transition cursor-pointer ${
                                tab === key
                                    ? 'border-sky-500 bg-white dark:bg-slate-950 text-sky-700 dark:text-sky-300'
                                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <Icon className="w-3.5 h-3.5" />
                            {label}
                        </button>
                    ))}
                </div>

                <div className="p-5">
                    {/* TAB 1: MANUAL */}
                    {tab === 'manual' && (
                        <form onSubmit={handleAddManual} className="space-y-4">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Add a single test case by entering the exact <code>stdin</code> and <code>expected_output</code>.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        Stdin (leave blank if no input)
                                    </label>
                                    <textarea
                                        rows={4}
                                        value={tcForm.data.stdin}
                                        onChange={(e) => tcForm.setData('stdin', e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 font-mono text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                                        placeholder="e.g.&#10;4 9&#10;2 7 11 15"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        Expected Output
                                    </label>
                                    <textarea
                                        rows={4}
                                        value={tcForm.data.expected_output}
                                        onChange={(e) => tcForm.setData('expected_output', e.target.value)}
                                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 font-mono text-xs text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                                        placeholder="e.g.&#10;0 1"
                                        required
                                    />
                                    {tcForm.errors.expected_output && (
                                        <p className="mt-1 text-xs text-rose-500">{tcForm.errors.expected_output}</p>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex items-center gap-4">
                                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={tcForm.data.is_sample}
                                            onChange={(e) => tcForm.setData('is_sample', e.target.checked)}
                                            className="rounded border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sky-500"
                                        />
                                        Sample (visible to students)
                                    </label>

                                    <div className="flex items-center gap-2 text-xs">
                                        <span className="text-slate-600 dark:text-slate-400">Points:</span>
                                        <input
                                            type="number"
                                            min="0"
                                            max="1000"
                                            value={tcForm.data.points}
                                            onChange={(e) => tcForm.setData('points', Number(e.target.value))}
                                            className="w-20 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-white"
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={tcForm.processing}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
                                >
                                    <Plus className="w-3.5 h-3.5" />
                                    Add Test Case
                                </button>
                            </div>
                        </form>
                    )}

                    {/* TAB 2: AUTO-GENERATE WITH REFERENCE SOLUTION */}
                    {tab === 'generate' && (
                        <div className="space-y-4">
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                                Provide a working <strong>reference solution</strong> and only the <code>stdin</code> inputs. Judge0 will execute your solution and automatically generate every <code>expected_output</code>—no manual math or typos!
                            </p>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                    Reference Solution Language
                                </label>
                                <select
                                    value={genLangId}
                                    onChange={(e) => setGenLangId(Number(e.target.value))}
                                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                                >
                                    {genLanguageOptions.map((lang) => (
                                        <option key={lang.id} value={lang.id}>
                                            {lang.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="h-52 rounded-lg border border-slate-300 dark:border-slate-800 overflow-hidden">
                                <Editor
                                    height="100%"
                                    theme={isDark ? 'vs-dark' : 'light'}
                                    language={activeGenLang?.monaco_language ?? 'plaintext'}
                                    value={genCode}
                                    onChange={(val) => setGenCode(val ?? '')}
                                    options={{
                                        fontSize: 13,
                                        minimap: { enabled: false },
                                        scrollBeyondLastLine: false,
                                        automaticLayout: true,
                                    }}
                                />
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                        Input Cases ({genCases.length} / max 20 per run)
                                    </span>
                                    <button
                                        type="button"
                                        onClick={handleAddGenRow}
                                        disabled={genCases.length >= 20}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline disabled:opacity-50 cursor-pointer"
                                    >
                                        <Plus className="w-3.5 h-3.5" /> Add Input Row
                                    </button>
                                </div>

                                {genCases.map((row, idx) => (
                                    <div
                                        key={row.id}
                                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 flex flex-col sm:flex-row gap-3 items-start"
                                    >
                                        <span className="text-xs font-mono text-slate-500 pt-1.5 w-8 shrink-0">
                                            #{idx + 1}
                                        </span>
                                        <textarea
                                            rows={2}
                                            value={row.stdin}
                                            onChange={(e) =>
                                                setGenCases((prev) =>
                                                    prev.map((item) =>
                                                        item.id === row.id ? { ...item, stdin: e.target.value } : item
                                                    )
                                                )
                                            }
                                            placeholder="Enter stdin for this test case..."
                                            className="flex-1 w-full rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 font-mono text-xs text-slate-900 dark:text-white"
                                        />
                                        <div className="flex items-center gap-3 shrink-0 pt-1">
                                            <label className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={row.is_sample}
                                                    onChange={(e) =>
                                                        setGenCases((prev) =>
                                                            prev.map((item) =>
                                                                item.id === row.id
                                                                    ? { ...item, is_sample: e.target.checked }
                                                                    : item
                                                            )
                                                        )
                                                    }
                                                />
                                                Sample
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                max="1000"
                                                value={row.points}
                                                onChange={(e) =>
                                                    setGenCases((prev) =>
                                                        prev.map((item) =>
                                                            item.id === row.id
                                                                ? { ...item, points: Number(e.target.value) }
                                                                : item
                                                        )
                                                    )
                                                }
                                                className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs"
                                                title="Points"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveGenRow(row.id)}
                                                className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                                                title="Remove row"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {genError && (
                                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                                    {genError}
                                </div>
                            )}

                            {genSavedMsg && (
                                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                                    {genSavedMsg}
                                </div>
                            )}

                            <div className="flex flex-wrap items-center justify-end gap-2">
                                <button
                                    type="button"
                                    disabled={genBusy}
                                    onClick={() => runGenerator(false)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
                                >
                                    {genBusy ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                        <Sparkles className="w-3.5 h-3.5 text-sky-500" />
                                    )}
                                    Preview Outputs
                                </button>
                                <button
                                    type="button"
                                    disabled={genBusy}
                                    onClick={() => runGenerator(true)}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                                >
                                    {genBusy ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                        <Save className="w-3.5 h-3.5" />
                                    )}
                                    Generate &amp; Save All
                                </button>
                            </div>

                            {genPreview && (
                                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                        Generated Output Preview
                                    </div>
                                    {genPreview.map((row) => (
                                        <div
                                            key={row.index}
                                            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-xs space-y-2"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2 font-semibold">
                                                    {row.ok ? (
                                                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                                    ) : (
                                                        <XCircle className="w-4 h-4 text-rose-500" />
                                                    )}
                                                    <span>Case #{row.index}</span>
                                                    <span className="text-slate-500 font-normal">
                                                        — {row.status_description}
                                                    </span>
                                                </div>
                                                <span className="font-mono text-slate-500">
                                                    {row.time_sec !== null
                                                        ? `${Math.round(row.time_sec * 1000)} ms`
                                                        : ''}{' '}
                                                    · {row.points} pts
                                                </span>
                                            </div>
                                            {row.error && (
                                                <pre className="rounded bg-rose-500/10 p-2 font-mono text-rose-700 dark:text-rose-300 whitespace-pre-wrap">
                                                    {row.error}
                                                </pre>
                                            )}
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono">
                                                <div>
                                                    <div className="text-[10px] text-slate-500 uppercase">Stdin</div>
                                                    <pre className="rounded bg-slate-50 dark:bg-slate-950 p-2 whitespace-pre-wrap">
                                                        {row.stdin || '(empty)'}
                                                    </pre>
                                                </div>
                                                <div>
                                                    <div className="text-[10px] text-slate-500 uppercase">
                                                        Generated Output
                                                    </div>
                                                    <pre className="rounded bg-slate-50 dark:bg-slate-950 p-2 text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap">
                                                        {row.expected_output || '(empty)'}
                                                    </pre>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* TAB 3: ZIP ARCHIVE UPLOAD */}
                    {tab === 'zip' && (
                        <form onSubmit={handleZipImport} className="space-y-4">
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                                Upload a single <code>.zip</code> archive containing matching <code>.in</code> and <code>.out</code> (or <code>.ans</code>) files (e.g., <code>samples/01.in</code> + <code>samples/01.out</code>, <code>hidden/02.in</code> + <code>hidden/02.out</code>).
                            </p>

                            <div className="flex flex-wrap items-center gap-4">
                                <input
                                    type="file"
                                    accept=".zip,application/zip"
                                    onChange={(e) => setZipFile(e.target.files?.[0] ?? null)}
                                    className="text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:rounded file:border-0 file:bg-sky-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-sky-500 cursor-pointer"
                                    required
                                />
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
                                    <label className="inline-flex items-center gap-1.5">
                                        <span>Points per case:</span>
                                        <input
                                            type="number"
                                            min="0"
                                            max="1000"
                                            value={zipPoints}
                                            onChange={(e) => setZipPoints(Number(e.target.value))}
                                            className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                                        />
                                    </label>
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={zipAutoDetect}
                                            onChange={(e) => setZipAutoDetect(e.target.checked)}
                                        />
                                        Auto-detect <code>sample/</code> &amp; <code>hidden/</code> folders
                                    </label>
                                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={zipDefaultSample}
                                            onChange={(e) => setZipDefaultSample(e.target.checked)}
                                        />
                                        Default to Sample
                                    </label>
                                </div>

                                <button
                                    type="submit"
                                    disabled={zipBusy || !zipFile}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                                >
                                    <Upload className="w-3.5 h-3.5" />
                                    {zipBusy ? 'Importing ZIP...' : 'Import ZIP'}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* TAB 4: JSON / CSV IMPORT */}
                    {tab === 'structured' && (
                        <form onSubmit={handleStructuredImport} className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden">
                                    {(['json', 'csv'] as const).map((fmt) => (
                                        <button
                                            key={fmt}
                                            type="button"
                                            onClick={() => setStructFormat(fmt)}
                                            className={`px-3 py-1.5 text-xs font-semibold uppercase cursor-pointer ${
                                                structFormat === fmt
                                                    ? 'bg-sky-600 text-white'
                                                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                                            }`}
                                        >
                                            {fmt}
                                        </button>
                                    ))}
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setStructPayload(structFormat === 'json' ? SAMPLE_JSON : SAMPLE_CSV)}
                                    className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                                >
                                    Insert {structFormat.toUpperCase()} Example
                                </button>
                            </div>

                            <textarea
                                rows={7}
                                value={structPayload}
                                onChange={(e) => setStructPayload(e.target.value)}
                                placeholder={structFormat === 'json' ? SAMPLE_JSON : SAMPLE_CSV}
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 font-mono text-xs text-slate-900 dark:text-white"
                            />

                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-700 dark:text-slate-300">
                                    <span>Or upload file:</span>
                                    <input
                                        type="file"
                                        accept={structFormat === 'json' ? '.json,.txt' : '.csv,.txt'}
                                        onChange={(e) => setStructFile(e.target.files?.[0] ?? null)}
                                        className="text-xs file:mr-2 file:rounded file:border-0 file:bg-slate-200 dark:file:bg-slate-800 file:px-2.5 file:py-1 file:text-xs file:font-semibold"
                                    />
                                    <label className="inline-flex items-center gap-1">
                                        <span>Default pts:</span>
                                        <input
                                            type="number"
                                            min="0"
                                            max="1000"
                                            value={structPoints}
                                            onChange={(e) => setStructPoints(Number(e.target.value))}
                                            className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                                        />
                                    </label>
                                    <label className="inline-flex items-center gap-1 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={structSample}
                                            onChange={(e) => setStructSample(e.target.checked)}
                                        />
                                        Default Sample
                                    </label>
                                </div>

                                <button
                                    type="submit"
                                    disabled={structBusy || (!structFile && !structPayload.trim())}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                                >
                                    <Upload className="w-3.5 h-3.5" />
                                    {structBusy ? 'Importing...' : `Import ${structFormat.toUpperCase()}`}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* TAB 5: .IN / .OUT PAIRS */}
                    {tab === 'pairs' && (
                        <form onSubmit={handlePairsImport} className="space-y-4">
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                                Select multiple matching pairs like <code>01.in</code> + <code>01.out</code> (or <code>.ans</code>) from your computer.
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap items-center gap-3">
                                    <input
                                        type="file"
                                        multiple
                                        accept=".in,.out,.ans,.txt"
                                        onChange={(e) => setPairFiles(e.target.files)}
                                        className="text-xs text-slate-600 dark:text-slate-300 file:mr-3 file:rounded file:border-0 file:bg-slate-200 dark:file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 dark:file:text-slate-200 hover:file:bg-slate-300 dark:hover:file:bg-slate-700"
                                    />
                                    <input
                                        type="number"
                                        min="0"
                                        value={pairPoints}
                                        onChange={(e) => setPairPoints(Number(e.target.value))}
                                        className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                                        title="Points per case"
                                    />
                                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={pairSample}
                                            onChange={(e) => setPairSample(e.target.checked)}
                                        />
                                        Sample
                                    </label>
                                </div>

                                <button
                                    type="submit"
                                    disabled={pairBusy || !pairFiles?.length}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                                >
                                    <Upload className="w-3.5 h-3.5" />
                                    {pairBusy ? 'Importing...' : 'Import Pairs'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}
