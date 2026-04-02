'use client';

import { useState } from 'react';
import { Button } from '@/components/button';
import { DEFAULT_LLM_SETTINGS, getLlmSettings, saveLlmSettings, getDebugMode, setDebugMode, getJinaApiKey, saveJinaApiKey, DEFAULT_JINA_API_KEY } from '@/lib/settings';
import type { LlmSettings } from '@/lib/model';

export default function SettingsPage() {
  const [settings, setSettings] = useState<LlmSettings>(() => getLlmSettings());
  const [debug, setDebug] = useState(() => getDebugMode());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [jinaKey, setJinaKey] = useState(() => getJinaApiKey());
  const [jinaMessage, setJinaMessage] = useState('');

  const handleDebugToggle = () => {
    const next = !debug;
    setDebug(next);
    setDebugMode(next);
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
    const reset = saveLlmSettings(DEFAULT_LLM_SETTINGS);
    setSettings(reset);
    setMessage('Reset to defaults');
  };

  return (
    <div className="max-w-6xl">
      <h1 className="text-4xl font-normal mb-8">Settings</h1>

      <div className="bg-md-surface-container rounded-lg p-6 space-y-5 border border-md-outline-variant max-w-2xl mb-4">
        <h2 className="text-xl font-medium">General</h2>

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
          Configure endpoint URL, API key, and default model.
        </p>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm text-md-on-surface-variant">Endpoint URL</label>
            <input
              type="text"
              value={settings.baseURL}
              onChange={(e) => handleChange('baseURL', e.target.value)}
              placeholder={DEFAULT_LLM_SETTINGS.baseURL}
              className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-md-on-surface-variant">API Key</label>
            <input
              type="text"
              value={settings.apiKey}
              onChange={(e) => handleChange('apiKey', e.target.value)}
              placeholder={DEFAULT_LLM_SETTINGS.apiKey}
              className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm text-md-on-surface-variant">Default Model</label>
            <input
              type="text"
              value={settings.model}
              onChange={(e) => handleChange('model', e.target.value)}
              placeholder={DEFAULT_LLM_SETTINGS.model}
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
          API key for Jina Reader (web page fetching).
        </p>

        <div className="space-y-1.5">
          <label className="text-sm text-md-on-surface-variant">API Key</label>
          <input
            type="text"
            value={jinaKey}
            onChange={(e) => { setJinaKey(e.target.value); setJinaMessage(''); }}
            placeholder={DEFAULT_JINA_API_KEY}
            className="w-full rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
          />
        </div>

        <div className="flex items-center gap-3">
          <Button variant="primary" onClick={() => { const saved = saveJinaApiKey(jinaKey); setJinaKey(saved); setJinaMessage('Saved'); }}>
            Save
          </Button>
          <Button variant="secondary" onClick={() => { const reset = saveJinaApiKey(DEFAULT_JINA_API_KEY); setJinaKey(reset); setJinaMessage('Reset to default'); }}>
            Reset Default
          </Button>
          {jinaMessage && <span className="text-sm text-md-tertiary">{jinaMessage}</span>}
        </div>
      </div>
    </div>
  );
}
