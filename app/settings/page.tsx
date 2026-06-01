'use client';

import { useState } from 'react';
import { Button } from '@/components/button';
import { getLlmSettings, saveLlmSettings, getDebugMode, setDebugMode, getJinaApiKey, saveJinaApiKey, getExaApiKey, saveExaApiKey, getVerifyConcurrency, setVerifyConcurrency, getServiceProvider, setServiceProvider, SERVICE_PROVIDERS, getShowFoundComments, setShowFoundComments, getAccessCode, saveAccessCode } from '@/lib/settings';
import type { LlmSettings } from '@/lib/model';
import type { ServiceProvider } from '@/lib/settings';
import { ExternalLink, Github } from 'lucide-react';

export default function SettingsPage() {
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
    setMessage('Saved');
    setSaving(false);
  };

  const handleReset = () => {
    const reset = saveLlmSettings({ baseURL: '', apiKey: '', extractModel: '', analyzeModel: '' });
    setSettings(reset);
    setMessage('Reset to server defaults');
  };

  return (
    <div>
      <h1 className="text-4xl font-normal mb-8">Settings</h1>

      <div className="bg-md-surface-container rounded-lg p-6 space-y-5 border border-md-outline-variant max-w-2xl mb-4">
        <h2 className="text-xl font-medium">General</h2>

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Access Code</p>
            <p className="text-xs text-md-on-surface-variant">Enter the access code provided by the administrator.</p>
          </div>
          <input
            type="password"
            value={accessCode}
            onChange={(e) => { setAccessCodeState(e.target.value); saveAccessCode(e.target.value); }}
            placeholder="Enter access code"
            className="w-48 rounded-lg border border-md-outline-variant bg-md-surface px-3 py-1.5 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
          />
        </div>

        <hr className="border-md-outline-variant/30" />

        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Service Provider</p>
            <p className="text-xs text-md-on-surface-variant">Web search and page fetching service used for reference verification.</p>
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
            <p className="text-sm font-medium">Verification Concurrency</p>
            <p className="text-xs text-md-on-surface-variant">Number of references to verify simultaneously via web requests or DOI lookup.</p>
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
            <p className="text-sm font-medium">Show Comments for Found References</p>
            <p className="text-xs text-md-on-surface-variant">Display verification comments even when a reference is confirmed to exist online.</p>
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
            <p className="text-sm font-medium">Debug</p>
            <p className="text-xs text-md-on-surface-variant">Print extra information to the browser console.</p>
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
        <h2 className="text-xl font-medium">LLM Configuration</h2>
        <p className="text-sm text-md-on-surface-variant">
          Override the default LLM endpoint and model. Leave empty to use server defaults. Get your API key from{' '}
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
            <label className="text-sm text-md-on-surface-variant">Endpoint URL</label>
            <input
              type="text"
              value={settings.baseURL}
              onChange={(e) => handleChange('baseURL', e.target.value)}
              placeholder="Server default"
              className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-md-on-surface-variant">API Key</label>
            <input
              type="text"
              value={settings.apiKey}
              onChange={(e) => handleChange('apiKey', e.target.value)}
              placeholder="Server default"
              className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-md-on-surface-variant">Extraction Model (Used for parsing PDF structure)</label>
            <input
              type="text"
              value={settings.extractModel}
              onChange={(e) => handleChange('extractModel', e.target.value)}
              placeholder="Server default"
              className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-md-on-surface-variant">Analysis Model (Used for reference existence verification)</label>
            <input
              type="text"
              value={settings.analyzeModel}
              onChange={(e) => handleChange('analyzeModel', e.target.value)}
              placeholder="Server default"
              className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
          <Button variant="secondary" onClick={handleReset}>
            Reset Defaults
          </Button>
          {message && <span className="text-sm text-md-tertiary">{message}</span>}
        </div>
      </div>

      <div className="bg-md-surface-container rounded-lg p-6 space-y-5 border border-md-outline-variant max-w-2xl mt-4">
        <h2 className="text-xl font-medium">Jina AI</h2>
        <p className="text-sm text-md-on-surface-variant">
          Override the Jina Reader API key. Leave empty to use server default. Get your API key from{' '}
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
          <label className="text-sm text-md-on-surface-variant">API Key</label>
          <input
            type="text"
            value={jinaKey}
            onChange={(e) => { setJinaKey(e.target.value); setJinaMessage(''); }}
            placeholder="Server default"
            className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
          />
        </div>

        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={() => { const saved = saveJinaApiKey(jinaKey); setJinaKey(saved); setJinaMessage('Saved'); }}>
            Save
          </Button>
          <Button variant="secondary" onClick={() => { const reset = saveJinaApiKey(''); setJinaKey(reset); setJinaMessage('Reset to server default'); }}>
            Reset
          </Button>
          {jinaMessage && <span className="text-sm text-md-tertiary">{jinaMessage}</span>}
        </div>
      </div>

      <div className="bg-md-surface-container rounded-lg p-6 space-y-5 border border-md-outline-variant max-w-2xl mt-4">
        <h2 className="text-xl font-medium">Exa AI</h2>
        <p className="text-sm text-md-on-surface-variant">
          Override the Exa API key. Leave empty to use server default. Get your API key from{' '}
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
          <label className="text-sm text-md-on-surface-variant">API Key</label>
          <input
            type="text"
            value={exaKey}
            onChange={(e) => { setExaKey(e.target.value); setExaMessage(''); }}
            placeholder="Server default"
            className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
          />
        </div>

        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={() => { const saved = saveExaApiKey(exaKey); setExaKey(saved); setExaMessage('Saved'); }}>
            Save
          </Button>
          <Button variant="secondary" onClick={() => { const reset = saveExaApiKey(''); setExaKey(reset); setExaMessage('Reset to server default'); }}>
            Reset
          </Button>
          {exaMessage && <span className="text-sm text-md-tertiary">{exaMessage}</span>}
        </div>
      </div>

      <div className="bg-md-surface-container rounded-lg p-6 space-y-3 border border-md-outline-variant max-w-2xl mt-4">
        <h2 className="text-xl font-medium">About</h2>
        <p className="text-sm text-md-on-surface-variant">
          Paper Reference Valuate is an open-source project for evaluating the validity of academic paper references.
        </p>
        <a
          href="https://github.com/lz233/PaperReferenceValuate"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm text-md-primary hover:underline"
        >
          <Github className="w-4 h-4" /> GitHub Repository <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
