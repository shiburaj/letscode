import { useEffect, useState } from 'react';

export function formatDuration(seconds: number | null | undefined): string {
    if (seconds === null || seconds === undefined || Number.isNaN(seconds)) {
        return '—';
    }
    const total = Math.max(0, Math.floor(seconds));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function formatRemaining(ms: number): string {
    if (ms <= 0) return '00:00:00';
    const totalSec = Math.floor(ms / 1000);
    const days = Math.floor(totalSec / 86400);
    const rem = totalSec % 86400;
    if (days > 0) {
        return `${days}d ${formatDuration(rem)}`;
    }
    return formatDuration(rem);
}

/**
 * Computes live countdown/elapsed clock synchronized with server_now.
 */
export function useServerClock(serverNowIso: string): number {
    const [offsetMs] = useState(() => new Date(serverNowIso).getTime() - Date.now());
    const [nowMs, setNowMs] = useState(() => new Date(serverNowIso).getTime());

    useEffect(() => {
        const id = window.setInterval(() => {
            setNowMs(Date.now() + offsetMs);
        }, 1000);
        return () => window.clearInterval(id);
    }, [offsetMs]);

    return nowMs;
}
