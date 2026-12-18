import React from 'react';

export function DifficultyBadge({ difficulty }: { difficulty: string }) {
    const styles: Record<string, string> = {
        easy: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        medium: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
        hard: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    };

    return (
        <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${
                styles[difficulty] ?? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
            }`}
        >
            {difficulty}
        </span>
    );
}

export function VerdictBadge({ status, verdict }: { status: string; verdict: string | null }) {
    if (status === 'queued' || status === 'running') {
        return (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-500 dark:bg-sky-400 animate-pulse" />
                {status === 'queued' ? 'Queued' : 'Running'}
            </span>
        );
    }

    const label = verdict || status;
    let color = 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';

    if (label === 'Accepted' || label === 'Executed') {
        color = 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    } else if (label.startsWith('Partial')) {
        color = 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    }

    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${color}`}>
            {label}
        </span>
    );
}
