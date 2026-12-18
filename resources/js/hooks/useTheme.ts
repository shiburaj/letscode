import { useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark';

function getCurrentTheme(): ThemeMode {
    if (typeof document === 'undefined') return 'dark';
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function useTheme() {
    const [theme, setTheme] = useState<ThemeMode>(getCurrentTheme);

    useEffect(() => {
        const handler = (e: Event) => {
            const custom = e as CustomEvent<ThemeMode>;
            if (custom.detail) {
                setTheme(custom.detail);
            } else {
                setTheme(getCurrentTheme());
            }
        };

        window.addEventListener('letscode-theme-change', handler);
        return () => window.removeEventListener('letscode-theme-change', handler);
    }, []);

    const toggleTheme = () => {
        const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
        document.documentElement.classList.toggle('dark', next === 'dark');
        try {
            localStorage.setItem('letscode-theme', next);
        } catch {
            // ignore storage errors
        }
        setTheme(next);
        window.dispatchEvent(new CustomEvent('letscode-theme-change', { detail: next }));
    };

    return { theme, isDark: theme === 'dark', toggleTheme };
}
