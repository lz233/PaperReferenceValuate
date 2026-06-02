'use client';

import { useState } from 'react';
import { Button } from '@/components/button';
import { getLlmSettings, saveLlmSettings, getDebugMode, setDebugMode, getJinaApiKey, saveJinaApiKey, getExaApiKey, saveExaApiKey, getVerifyConcurrency, setVerifyConcurrency, getServiceProvider, setServiceProvider, SERVICE_PROVIDERS, getShowFoundComments, setShowFoundComments, getAccessCode, saveAccessCode } from '@/lib/settings';
import { useTranslation } from '@/lib/i18n';
import type { LlmSettings } from '@/lib/model';
import type { ServiceProvider } from '@/lib/settings';
import { ExternalLink, Github } from 'lucide-react';

export default function SettingsPage() {
  const { t, locale, setLocale } = useTranslation();
  const [settings, setSettings] = useState<LlmSettings>(() => getLlmSettings());
  const [debug, setDebug] = useState(() => getDebugMode());
  const [concurrency, setConcurrency] = useState(() => getVerifyConcurrency());
  const [provider, setProvider] = useState<ServiceProvider>(() => getServiceProvider());
  const [showFoundComments, setShowFoundCommentsState] = useState(() => getShowFoundComments());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [jinaKey, setJinaKey] = useState(() => getJinaApiKey());
  const [jinaMessage, setJinaMessage] = useState('');
  const [exaKey, setExaKey] = useState(() => getExaApiKey());
  const [exaMessage, setExaMessage] = useState('');
  const [accessCode, setAccessCodeState] = useState(() => getAccessCode());

  const handleDebugToggle = () => {
    const next = !debug;
    setDebug(next);
    setDebugMode(next);
  };

  const handleConcurrencyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = parseInt(e.target.value, 10);
    if (isNaN(val) || val < 1) val = 1;
    if (val > 20) val = 20;
    setConcurrency(val);
    setVerifyConcurrency(val);
  };

  const handleProviderChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value as ServiceProvider;
    setProvider(val);
    setServiceProvider(val);
  };

  const handleChange = (field: keyof LlmSettings, value: string) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    setSaving(true);
    const saved = saveLlmSettings(settings);
    setSettings(saved);
    setMessage(t('common.saved'));
    setSaving(false);
  };

  const handleReset = () => {
    const reset = saveLlmSettings({ baseURL: '', apiKey: '', extractModel: '', analyzeModel: '' });
    setSettings(reset);
    setMessage(t('settings.resetToServerDefault'));
  };

  return (
    <div>
      <h1 className="text-4xl font-normal mb-8">{t('settings.title')}</h1>

      <div className="bg-md-surface-container rounded-lg p-6 space-y-5 border border-md-outline-variant max-w-2xl mb-4">
        <h2 className="text-xl font-medium">{t('settings.general')}</h2>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">{t('settings.accessCode')}</p>
            <p className="text-xs text-md-on-surface-variant">{t('settings.accessCodeDesc')}</p>
          </div>
          <input
            type="password"
            value={accessCode}
            onChange={(e) => { setAccessCodeState(e.target.value); saveAccessCode(e.target.value); }}
            placeholder={t('settings.accessCodePlaceholder')}
            className="w-48 rounded-lg border border-md-outline-variant bg-md-surface px-3 py-1.5 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
          />
        </div>

        <hr className="border-md-outline-variant/30" />

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">{t('settings.language')}</p>
            <p className="text-xs text-md-on-surface-variant">{t('settings.languageDesc')}</p>
          </div>
          <select
            value={locale}
            onChange={(e) => setLocale(e.target.value as 'en' | 'zh')}
            className="rounded-lg border border-md-outline-variant bg-md-surface px-3 py-1.5 text-sm text-md-on-surface focus:outline-none focus:border-md-primary cursor-pointer"
          >
            <option value="en">English</option>
            <option value="zh">中文</option>
          </select>
        </div>

        <hr className="border-md-outline-variant/30" />

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">{t('settings.serviceProvider')}</p>
            <p className="text-xs text-md-on-surface-variant">{t('settings.serviceProviderDesc')}</p>
          </div>
          <select
            value={provider}
            onChange={handleProviderChange}
            className="rounded-lg border border-md-outline-variant bg-md-surface px-3 py-1.5 text-sm text-md-on-surface focus:outline-none focus:border-md-primary cursor-pointer"
          >
            {SERVICE_PROVIDERS.map((sp) => (
              <option key={sp.value} value={sp.value}>{sp.label}</option>
            ))}
          </select>
        </div>

        <hr className="border-md-outline-variant/30" />

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">{t('settings.concurrency')}</p>
            <p className="text-xs text-md-on-surface-variant">{t('settings.concurrencyDesc')}</p>
          </div>
          <input
            type="number"
            min="1"
            max="20"
            value={concurrency}
            onChange={handleConcurrencyChange}
            className="w-20 rounded-lg border border-md-outline-variant bg-md-surface px-3 py-1.5 text-sm text-center text-md-on-surface focus:outline-none focus:border-md-primary"
          />
        </div>

        <hr className="border-md-outline-variant/30" />

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">{t('settings.showFoundComments')}</p>
            <p className="text-xs text-md-on-surface-variant">{t('settings.showFoundCommentsDesc')}</p>
          </div>
          <button
            role="switch"
            aria-checked={showFoundComments}
            onClick={() => {
              const next = !showFoundComments;
              setShowFoundCommentsState(next);
              setShowFoundComments(next);
            }}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none ${
              showFoundComments ? 'bg-md-primary' : 'bg-md-outline-variant'
            }`}
          >
            <span
              className={`pointer-events-none block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                showFoundComments ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <hr className="border-md-outline-variant/30" />

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">{t('settings.debug')}</p>
            <p className="text-xs text-md-on-surface-variant">{t('settings.debugDesc')}</p>
          </div>
          <button
            role="switch"
            aria-checked={debug}
            onClick={handleDebugToggle}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none ${
              debug ? 'bg-md-primary' : 'bg-md-outline-variant'
            }`}
          >
            <span
              className={`pointer-events-none block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                debug ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      <div className="bg-md-surface-container rounded-lg p-6 space-y-5 border border-md-outline-variant max-w-2xl">
        <h2 className="text-xl font-medium">{t('settings.llm')}</h2>
        <p className="text-sm text-md-on-surface-variant">
          {t('settings.llmDesc')}{' '}
          <a
            href="https://ollama.com/signin"
            target="_blank"
            rel="noopener noreferrer"
            className="text-md-primary hover:underline inline-flex items-center gap-1"
          >
            Ollama <ExternalLink className="w-3 h-3" />
          </a>
          .
        </p>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm text-md-on-surface-variant">{t('settings.llmEndpoint')}</label>
            <input
              type="text"
              value={settings.baseURL}
              onChange={(e) => handleChange('baseURL', e.target.value)}
              placeholder={t('settings.serverDefault')}
              className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-md-on-surface-variant">{t('settings.llmApiKey')}</label>
            <input
              type="text"
              value={settings.apiKey}
              onChange={(e) => handleChange('apiKey', e.target.value)}
              placeholder={t('settings.serverDefault')}
              className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-md-on-surface-variant">{t('settings.llmExtractModel')}</label>
            <input
              type="text"
              value={settings.extractModel}
              onChange={(e) => handleChange('extractModel', e.target.value)}
              placeholder={t('settings.serverDefault')}
              className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-md-on-surface-variant">{t('settings.llmAnalyzeModel')}</label>
            <input
              type="text"
              value={settings.analyzeModel}
              onChange={(e) => handleChange('analyzeModel', e.target.value)}
              placeholder={t('settings.serverDefault')}
              className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? t('settings.saving') : t('common.save')}
          </Button>
          <Button variant="secondary" onClick={handleReset}>
            {t('settings.resetServerDefaults')}
          </Button>
          {message && <span className="text-sm text-md-tertiary">{message}</span>}
        </div>
      </div>

      <div className="bg-md-surface-container rounded-lg p-6 space-y-5 border border-md-outline-variant max-w-2xl mt-4">
        <h2 className="text-xl font-medium">{t('settings.jina')}</h2>
        <p className="text-sm text-md-on-surface-variant">
          {t('settings.jinaDesc')}{' '}
          <a
            href="https://jina.ai/api-dashboard?login=true"
            target="_blank"
            rel="noopener noreferrer"
            className="text-md-primary hover:underline inline-flex items-center gap-1"
          >
            Jina AI <ExternalLink className="w-3 h-3" />
          </a>
          .
        </p>

        <div className="space-y-1.5">
          <label className="text-sm text-md-on-surface-variant">{t('settings.llmApiKey')}</label>
          <input
            type="text"
            value={jinaKey}
            onChange={(e) => { setJinaKey(e.target.value); setJinaMessage(''); }}
            placeholder={t('settings.serverDefault')}
            className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
          />
        </div>

        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={() => { const saved = saveJinaApiKey(jinaKey); setJinaKey(saved); setJinaMessage(t('common.saved')); }}>
            {t('common.save')}
          </Button>
          <Button variant="secondary" onClick={() => { const reset = saveJinaApiKey(''); setJinaKey(reset); setJinaMessage(t('settings.resetToServerDefault')); }}>
            {t('settings.resetServerDefaults')}
          </Button>
          {jinaMessage && <span className="text-sm text-md-tertiary">{jinaMessage}</span>}
        </div>
      </div>

      <div className="bg-md-surface-container rounded-lg p-6 space-y-5 border border-md-outline-variant max-w-2xl mt-4">
        <h2 className="text-xl font-medium">{t('settings.exa')}</h2>
        <p className="text-sm text-md-on-surface-variant">
          {t('settings.exaDesc')}{' '}
          <a
            href="https://dashboard.exa.ai/api-keys"
            target="_blank"
            rel="noopener noreferrer"
            className="text-md-primary hover:underline inline-flex items-center gap-1"
          >
            Exa AI <ExternalLink className="w-3 h-3" />
          </a>
          .
        </p>

        <div className="space-y-1.5">
          <label className="text-sm text-md-on-surface-variant">{t('settings.llmApiKey')}</label>
          <input
            type="text"
            value={exaKey}
            onChange={(e) => { setExaKey(e.target.value); setExaMessage(''); }}
            placeholder={t('settings.serverDefault')}
            className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
          />
        </div>

        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={() => { const saved = saveExaApiKey(exaKey); setExaKey(saved); setExaMessage(t('common.saved')); }}>
            {t('common.save')}
          </Button>
          <Button variant="secondary" onClick={() => { const reset = saveExaApiKey(''); setExaKey(reset); setExaMessage(t('settings.resetToServerDefault')); }}>
            {t('settings.resetServerDefaults')}
          </Button>
          {exaMessage && <span className="text-sm text-md-tertiary">{exaMessage}</span>}
        </div>
      </div>

      <div className="bg-md-surface-container rounded-lg p-6 space-y-3 border border-md-outline-variant max-w-2xl mt-4">
        <h2 className="text-xl font-medium">{t('settings.about')}</h2>
        <p className="text-sm text-md-on-surface-variant">
          {t('settings.aboutDesc')}
        </p>
        <a
          href="https://github.com/lz233/PaperReferenceValuate"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm text-md-primary hover:underline"
        >
          <Github className="w-4 h-4" /> {t('settings.githubRepo')} <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
