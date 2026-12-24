import React, { useEffect } from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    Clock,
    Cpu,
    Send,
    Sparkles,
    Terminal,
    Trophy,
    X,
    XCircle,
} from 'lucide-react';
import { SubmissionItem } from '@/types';

interface Props {
    submission: SubmissionItem;
    onClose: () => void;
    onInspectConsole: () => void;
    onSubmitSolution?: () => void;
    canSubmit?: boolean;
}

const CONFETTI_PIECES = [
    { tx: '-110px', ty: '-85px', rot: '-210deg', color: 'bg-emerald-400', size: 'h-2.5 w-2.5', delay: '0ms' },
    { tx: '-75px', ty: '-120px', rot: '180deg', color: 'bg-sky-400', size: 'h-2 w-3.5', delay: '40ms' },
    { tx: '-35px', ty: '-135px', rot: '-160deg', color: 'bg-amber-400', size: 'h-2.5 w-2.5', delay: '20ms' },
    { tx: '25px', ty: '-130px', rot: '220deg', color: 'bg-emerald-300', size: 'h-2 w-3', delay: '50ms' },
    { tx: '70px', ty: '-115px', rot: '-250deg', color: 'bg-indigo-400', size: 'h-2.5 w-2.5', delay: '10ms' },
    { tx: '115px', ty: '-80px', rot: '190deg', color: 'bg-amber-300', size: 'h-2 w-3.5', delay: '60ms' },
    { tx: '-125px', ty: '-30px', rot: '140deg', color: 'bg-teal-400', size: 'h-2 w-2.5', delay: '30ms' },
    { tx: '125px', ty: '-25px', rot: '-180deg', color: 'bg-sky-300', size: 'h-2.5 w-2', delay: '45ms' },
    { tx: '-90px', ty: '25px', rot: '240deg', color: 'bg-lime-400', size: 'h-2 w-2', delay: '70ms' },
    { tx: '95px', ty: '20px', rot: '-210deg', color: 'bg-orange-400', size: 'h-2 w-2.5', delay: '55ms' },
    { tx: '-50px', ty: '-95px', rot: '300deg', color: 'bg-emerald-500', size: 'h-1.5 w-3', delay: '80ms' },
    { tx: '50px', ty: '-90px', rot: '-290deg', color: 'bg-yellow-400', size: 'h-1.5 w-3', delay: '25ms' },
];

function formatMemory(kb: number | null): string {
    if (kb === null) return '—';
    if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
    return `${kb} KB`;
}

export default function ExecutionResultPopup({
    submission,
    onClose,
    onInspectConsole,
    onSubmitSolution,
    canSubmit = false,
}: Props) {
    useEffect(() => {
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [onClose]);

    const isCustomRun = submission.results.length > 0 && submission.results.every((r) => r.is_custom);
    const isSystemError = submission.status === 'system_error';
    const isSubmit = submission.mode === 'submit';

    const allPassed =
        !isSystemError &&
        submission.total_count > 0 &&
        submission.passed_count === submission.total_count;
    const isPartial =
        !isSystemError &&
        !allPassed &&
        submission.passed_count > 0 &&
        submission.total_count > 0;
    const isCustomSuccess = isCustomRun && !isSystemError && !submission.results[0]?.compile_output && !submission.results[0]?.stderr;

    const isSuccess = isCustomRun ? isCustomSuccess : allPassed;
    const isWarning = isPartial;
    const isFailure = !isSuccess && !isWarning;

    const firstFailure = submission.results.find((r) => !r.passed);
    const customResult = isCustomRun ? submission.results[0] : null;

    let headline = '';
    let subline = '';

    if (isSystemError) {
        headline = 'Execution Error';
        subline = submission.error_message || 'The judge encountered a system error while running your code.';
    } else if (isCustomRun) {
        headline = isCustomSuccess ? 'Custom Input Executed!' : 'Custom Run Encountered an Issue';
        subline = isCustomSuccess
            ? 'Your code ran cleanly on your custom stdin.'
            : customResult?.status_description || 'Check the compiler or runtime output below.';
    } else if (isSubmit) {
        if (allPassed) {
            headline = 'Accepted — Problem Solved!';
            subline = `Awesome work! All ${submission.total_count} test cases passed for ${submission.score} / ${submission.max_score} pts.`;
        } else if (isPartial) {
            headline = `Partial Credit — ${submission.verdict || 'Some Cases Failed'}`;
            subline = `Passed ${submission.passed_count} of ${submission.total_count} test cases (${submission.score} / ${submission.max_score} pts).`;
        } else {
            headline = submission.verdict || 'Wrong Answer';
            subline = `0 of ${submission.total_count} test cases passed. Review the details and try again.`;
        }
    } else {
        if (allPassed) {
            headline = 'All Sample Cases Passed!';
            subline = `Great job! Your code passed all ${submission.total_count} sample case${submission.total_count === 1 ? '' : 's'}. Ready to submit for hidden tests?`;
        } else if (isPartial) {
            headline = `${submission.passed_count} of ${submission.total_count} Samples Passed`;
            subline = `Almost there — ${submission.total_count - submission.passed_count} sample case${submission.total_count - submission.passed_count === 1 ? '' : 's'} still need fixing.`;
        } else {
            headline = submission.verdict || 'Sample Run Failed';
            subline = `Your code didn't pass the sample case${submission.total_count === 1 ? '' : 's'}. Check the output below.`;
        }
    }

    const accentBorder = isSuccess
        ? 'border-emerald-500/40 dark:border-emerald-500/50'
        : isWarning
        ? 'border-amber-500/40 dark:border-amber-500/50'
        : 'border-rose-500/40 dark:border-rose-500/50';

    const headerBg = isSuccess
        ? 'from-emerald-500/15 via-teal-500/10 to-transparent'
        : isWarning
        ? 'from-amber-500/15 via-orange-500/10 to-transparent'
        : 'from-rose-500/15 via-red-500/10 to-transparent';

    const iconWrapClass = isSuccess
        ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
        : isWarning
        ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/30'
        : 'bg-rose-500 text-white shadow-lg shadow-rose-500/30';

    const passPct =
        submission.total_count > 0
            ? Math.round((submission.passed_count / submission.total_count) * 100)
            : 0;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="execution-popup-title"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                className={`relative w-full max-w-lg overflow-hidden rounded-2xl border ${accentBorder} bg-white dark:bg-slate-900 shadow-2xl animate-pop-in ${
                    isFailure ? 'animate-shake-x' : ''
                }`}
            >
                {/* Close button */}
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute right-3.5 top-3.5 z-10 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white transition cursor-pointer"
                    aria-label="Close popup"
                >
                    <X className="w-4 h-4" />
                </button>

                {/* Header with celebratory burst / animated verdict icon */}
                <div className={`relative bg-gradient-to-b ${headerBg} px-6 pt-7 pb-5 text-center`}>
                    <div className="relative mx-auto mb-3 flex h-16 w-16 items-center justify-center">
                        {/* Expanding pulse ring */}
                        <span
                            className={`absolute inset-0 rounded-full animate-ring-expand ${
                                isSuccess
                                    ? 'bg-emerald-500/35'
                                    : isWarning
                                    ? 'bg-amber-500/35'
                                    : 'bg-rose-500/35'
                            }`}
                        />

                        {/* Confetti burst for passed samples / accepted */}
                        {isSuccess && !isCustomRun && (
                            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                {CONFETTI_PIECES.map((piece, idx) => (
                                    <span
                                        key={idx}
                                        className={`absolute rounded-sm ${piece.color} ${piece.size} animate-confetti-burst`}
                                        style={
                                            {
                                                '--tx': piece.tx,
                                                '--ty': piece.ty,
                                                '--rot': piece.rot,
                                                animationDelay: piece.delay,
                                            } as React.CSSProperties
                                        }
                                    />
                                ))}
                            </div>
                        )}

                        <div className={`relative flex h-14 w-14 items-center justify-center rounded-full ${iconWrapClass} animate-badge-pop`}>
                            {isSuccess ? (
                                isSubmit ? (
                                    <Trophy className="w-7 h-7" />
                                ) : (
                                    <CheckCircle2 className="w-8 h-8" />
                                )
                            ) : isWarning ? (
                                <AlertTriangle className="w-7 h-7" />
                            ) : (
                                <XCircle className="w-8 h-8" />
                            )}
                        </div>
                    </div>

                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-900/5 dark:bg-white/10 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                        {isSuccess && !isCustomRun && <Sparkles className="w-3 h-3 text-amber-500" />}
                        {isCustomRun ? 'Custom Run' : isSubmit ? 'Submission Verdict' : 'Sample Run Result'}
                    </div>

                    <h2
                        id="execution-popup-title"
                        className="text-xl font-bold tracking-tight text-slate-900 dark:text-white"
                    >
                        {headline}
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
                        {subline}
                    </p>
                </div>

                {/* Body */}
                <div className="px-6 pb-6 space-y-4">
                    {/* Animated pass progress bar (non-custom runs) */}
                    {!isCustomRun && !isSystemError && submission.total_count > 0 && (
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs font-mono">
                                <span className="text-slate-500 dark:text-slate-400">
                                    Test cases passed
                                </span>
                                <span className="font-bold text-slate-900 dark:text-white">
                                    {submission.passed_count} / {submission.total_count} ({passPct}%)
                                </span>
                            </div>
                            <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all duration-700 ease-out ${
                                        allPassed
                                            ? 'bg-emerald-500'
                                            : isPartial
                                            ? 'bg-amber-500'
                                            : 'bg-rose-500'
                                    }`}
                                    style={{ width: `${Math.max(passPct, submission.passed_count > 0 ? 5 : 0)}%` }}
                                />
                            </div>
                        </div>
                    )}

                    {/* Performance Metric Chips */}
                    <div className="grid grid-cols-3 gap-2.5">
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-slate-500">
                                <Clock className="w-3 h-3" /> Runtime
                            </div>
                            <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white">
                                {submission.max_time_ms !== null ? `${submission.max_time_ms} ms` : '—'}
                            </div>
                        </div>
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 px-3 py-2 text-center">
                            <div className="flex items-center justify-center gap-1 text-[10px] uppercase tracking-wider text-slate-500">
                                <Cpu className="w-3 h-3" /> Memory
                            </div>
                            <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white">
                                {formatMemory(submission.max_memory_kb)}
                            </div>
                        </div>
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 px-3 py-2 text-center">
                            <div className="text-[10px] uppercase tracking-wider text-slate-500">
                                {isSubmit ? 'Score' : 'Cases'}
                            </div>
                            <div className="mt-0.5 font-mono text-sm font-bold text-slate-900 dark:text-white">
                                {isSubmit
                                    ? `${submission.score}/${submission.max_score}`
                                    : isCustomRun
                                    ? 'Custom'
                                    : `${submission.passed_count}/${submission.total_count}`}
                            </div>
                        </div>
                    </div>

                    {/* Quick Preview: Per-sample pills for Run Samples */}
                    {!isCustomRun && !isSubmit && submission.results.length > 0 && (
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                            {submission.results.map((res, idx) => (
                                <span
                                    key={res.id}
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold animate-fade-up ${
                                        res.passed
                                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                            : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                    }`}
                                    style={{ animationDelay: `${idx * 65}ms` }}
                                >
                                    {res.passed ? (
                                        <CheckCircle2 className="w-3 h-3" />
                                    ) : (
                                        <XCircle className="w-3 h-3" />
                                    )}
                                    Sample #{res.case_number}
                                </span>
                            ))}
                        </div>
                    )}

                    {/* Custom output snippet */}
                    {customResult && (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-mono space-y-2 max-h-44 overflow-y-auto">
                            {customResult.compile_output && (
                                <div>
                                    <div className="text-[10px] uppercase text-rose-500 mb-0.5">Compiler Error</div>
                                    <pre className="text-rose-700 dark:text-rose-300 whitespace-pre-wrap">{customResult.compile_output}</pre>
                                </div>
                            )}
                            {customResult.stderr && (
                                <div>
                                    <div className="text-[10px] uppercase text-amber-500 mb-0.5">Stderr</div>
                                    <pre className="text-amber-700 dark:text-amber-300 whitespace-pre-wrap">{customResult.stderr}</pre>
                                </div>
                            )}
                            <div>
                                <div className="text-[10px] uppercase text-slate-500 mb-0.5">Stdout</div>
                                <pre className="text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                                    {customResult.stdout ?? '(empty)'}
                                </pre>
                            </div>
                        </div>
                    )}

                    {/* First failing sample/error snippet (never reveals hidden test cases) */}
                    {!isCustomRun && firstFailure && (
                        <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 dark:bg-rose-500/10 p-3 text-xs space-y-2 max-h-48 overflow-y-auto">
                            <div className="flex items-center justify-between font-semibold text-rose-700 dark:text-rose-300">
                                <span>
                                    {firstFailure.is_sample
                                        ? `First Failed: Sample #${firstFailure.case_number}`
                                        : `First Failed: Hidden Case #${firstFailure.case_number}`}
                                </span>
                                <span className="font-normal text-[11px]">
                                    {firstFailure.status_description ?? 'Failed'}
                                </span>
                            </div>

                            {firstFailure.compile_output && (
                                <pre className="rounded bg-white/80 dark:bg-slate-950 p-2 font-mono text-[11px] text-rose-700 dark:text-rose-300 whitespace-pre-wrap overflow-x-auto">
                                    {firstFailure.compile_output.slice(0, 600)}
                                </pre>
                            )}

                            {firstFailure.stderr && !firstFailure.compile_output && (
                                <pre className="rounded bg-white/80 dark:bg-slate-950 p-2 font-mono text-[11px] text-amber-700 dark:text-amber-300 whitespace-pre-wrap overflow-x-auto">
                                    {firstFailure.stderr.slice(0, 600)}
                                </pre>
                            )}

                            {firstFailure.is_sample && !firstFailure.compile_output && !firstFailure.stderr && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                                    <div>
                                        <div className="text-[10px] uppercase text-slate-500 mb-0.5">Your Output</div>
                                        <pre className="rounded bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2 text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                                            {firstFailure.stdout ?? '(empty)'}
                                        </pre>
                                    </div>
                                    <div>
                                        <div className="text-[10px] uppercase text-slate-500 mb-0.5">Expected</div>
                                        <pre className="rounded bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2 text-emerald-700 dark:text-emerald-300 whitespace-pre-wrap">
                                            {firstFailure.expected_output ?? ''}
                                        </pre>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <button
                            type="button"
                            onClick={onInspectConsole}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition cursor-pointer"
                        >
                            <Terminal className="w-3.5 h-3.5" />
                            Inspect in Console
                        </button>

                        {!isSubmit && !isCustomRun && allPassed && canSubmit && onSubmitSolution ? (
                            <button
                                type="button"
                                onClick={onSubmitSolution}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition cursor-pointer"
                            >
                                <Send className="w-3.5 h-3.5" />
                                Submit Solution
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={onClose}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-4 py-2 text-xs font-semibold text-white shadow-sm transition cursor-pointer"
                            >
                                {isSuccess ? 'Keep Going' : 'Keep Editing'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
