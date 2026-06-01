'use client';

import { useState } from 'react';
import { getAccessCode, saveAccessCode } from '@/lib/settings';

export function AccessCodeModal() {
    const [show, setShow] = useState(() => {
        if (typeof window === 'undefined') return false;
        return !getAccessCode();
    });
    const [code, setCode] = useState('');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (code.trim()) {
            saveAccessCode(code.trim());
            setShow(false);
        }
    };

    if (!show) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-md-surface-container rounded-2xl p-8 shadow-2xl border border-md-outline-variant w-full max-w-md mx-4">
                <h2 className="text-xl font-medium text-md-on-surface mb-2">Access Code Required</h2>
                <p className="text-sm text-md-on-surface-variant mb-6">
                    Please enter the access code to continue using this application.
                </p>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <input
                        type="password"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        placeholder="Enter access code"
                        autoFocus
                        className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-4 py-3 text-sm text-md-on-surface focus:outline-none focus:border-md-primary placeholder:text-md-on-surface-variant/50"
                    />
                    <button
                        type="submit"
                        disabled={!code.trim()}
                        className="w-full rounded-lg bg-md-primary px-4 py-3 text-sm font-medium text-md-on-primary transition-colors hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        Continue
                    </button>
                </form>
            </div>
        </div>
    );
}
