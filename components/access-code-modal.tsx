'use client';

import { useState } from 'react';
import { getAccessCode, saveAccessCode } from '@/lib/settings';
import { useTranslation } from '@/lib/i18n';

export function AccessCodeModal() {
    const { t, locale, setLocale } = useTranslation();
    const [show, setShow] = useState(() => {
        if (typeof window === 'undefined') return false;
        return !getAccessCode();
    });
    const [code, setCode] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = code.trim();
        if (!trimmed) return;

        setLoading(true);
        setError('');

        try {
            const res = await fetch('/api/auth/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: trimmed }),
            });
            const data = await res.json();

            if (data.valid) {
                saveAccessCode(trimmed);
                setShow(false);
            } else {
                setError(t('modal.error.incorrect'));
            }
        } catch {
            setError(t('modal.error.network'));
        } finally {
            setLoading(false);
        }
    };

    if (!show) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-md-surface-container rounded-2xl p-8 shadow-2xl border border-md-outline-variant w-full max-w-md mx-4 relative">
                <select
                    value={locale}
                    onChange={(e) => setLocale(e.target.value as 'en' | 'zh')}
                    className="absolute top-4 right-4 rounded-lg border border-md-outline-variant bg-md-surface px-2 py-1 text-xs text-md-on-surface focus:outline-none focus:border-md-primary cursor-pointer"
                >
                    <option value="en">English</option>
                    <option value="zh">中文</option>
                </select>
                <h2 className="text-xl font-medium text-md-on-surface mb-2">{t('modal.title')}</h2>
                <p className="text-sm text-md-on-surface-variant mb-6">
                    {t('modal.description')}
                </p>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <input
                        type="password"
                        value={code}
                        onChange={(e) => { setCode(e.target.value); setError(''); }}
                        placeholder={t('modal.placeholder')}
                        autoFocus
                        className={`w-full rounded-lg border bg-md-surface px-4 py-3 text-sm text-md-on-surface focus:outline-none placeholder:text-md-on-surface-variant/50 ${
                            error ? 'border-md-error focus:border-md-error' : 'border-md-outline-variant focus:border-md-primary'
                        }`}
                    />
                    {error && (
                        <p className="text-sm text-md-error">{error}</p>
                    )}
                    <button
                        type="submit"
                        disabled={!code.trim() || loading}
                        className="w-full rounded-lg bg-md-primary px-4 py-3 text-sm font-medium text-md-on-primary transition-colors hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        {loading ? t('modal.verifying') : t('modal.continue')}
                    </button>
                </form>
            </div>
        </div>
    );
}
