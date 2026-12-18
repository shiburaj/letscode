import React from 'react';

interface BrandLogoProps {
    size?: 'sm' | 'md' | 'lg';
    showText?: boolean;
    animated?: boolean;
}

export default function BrandLogo({ size = 'md', showText = true, animated = false }: BrandLogoProps) {
    const dims = {
        sm: 'w-7 h-7',
        md: 'w-9 h-9',
        lg: 'w-12 h-12',
    }[size];

    const textClass = {
        sm: 'text-sm',
        md: 'text-base',
        lg: 'text-xl',
    }[size];

    return (
        <span className="inline-flex items-center gap-2.5 group select-none">
            <span
                className={`relative inline-flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3 ${
                    animated ? 'animate-float-slow' : ''
                }`}
            >
                <span className="absolute inset-0 rounded-xl bg-sky-500/30 blur-md opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 64 64"
                    fill="none"
                    className={`${dims} relative drop-shadow-sm`}
                    aria-hidden="true"
                >
                    <defs>
                        <linearGradient id="lc-logo-grad" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
                            <stop offset="0%" stopColor="#0ea5e9" />
                            <stop offset="52%" stopColor="#6366f1" />
                            <stop offset="100%" stopColor="#10b981" />
                        </linearGradient>
                    </defs>
                    <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#lc-logo-grad)" />
                    <rect x="4.75" y="4.75" width="54.5" height="54.5" rx="15.25" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="1.5" />
                    <path d="M24 22L14 32L24 42" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M40 22L50 32L40 42" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M35.5 18.5L28.5 45.5" stroke="#a7f3d0" strokeWidth="4.2" strokeLinecap="round" />
                </svg>
            </span>

            {showText && (
                <span className={`font-bold tracking-tight text-slate-900 dark:text-white ${textClass}`}>
                    Lets<span className="bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 bg-clip-text text-transparent">Code</span>
                </span>
            )}
        </span>
    );
}
