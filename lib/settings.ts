// Unified settings store — reads & writes to localStorage
import type { LlmSettings } from './model';

// ── LLM ──────────────────────────────────────────────────────────────────────

export const DEFAULT_LLM_SETTINGS: LlmSettings = {
    baseURL: 'http://localhost:11434/',
    apiKey: 'ollama',
    model: 'ministral-3:8b',
};

const LLM_BASE_URL_KEY = 'llm-base-url';
const LLM_API_KEY_KEY = 'llm-api-key';
const LLM_MODEL_KEY = 'llm-model';

export function getLlmSettings(): LlmSettings {
    if (typeof window === 'undefined') {
        return DEFAULT_LLM_SETTINGS;
    }

    const baseURL = localStorage.getItem(LLM_BASE_URL_KEY)?.trim() || DEFAULT_LLM_SETTINGS.baseURL;
    const apiKey = localStorage.getItem(LLM_API_KEY_KEY)?.trim() || DEFAULT_LLM_SETTINGS.apiKey;
    const model = localStorage.getItem(LLM_MODEL_KEY)?.trim() || DEFAULT_LLM_SETTINGS.model;

    return { baseURL, apiKey, model };
}

export function saveLlmSettings(settings: LlmSettings): LlmSettings {
    const normalized: LlmSettings = {
        baseURL: settings.baseURL.trim() || DEFAULT_LLM_SETTINGS.baseURL,
        apiKey: settings.apiKey.trim() || DEFAULT_LLM_SETTINGS.apiKey,
        model: settings.model.trim() || DEFAULT_LLM_SETTINGS.model,
    };

    if (typeof window !== 'undefined') {
        localStorage.setItem(LLM_BASE_URL_KEY, normalized.baseURL);
        localStorage.setItem(LLM_API_KEY_KEY, normalized.apiKey);
        localStorage.setItem(LLM_MODEL_KEY, normalized.model);
    }

    return normalized;
}

// ── Jina AI ──────────────────────────────────────────────────────────────────

const JINA_API_KEY_KEY = 'jina-api-key';
export const DEFAULT_JINA_API_KEY = 'jina_5ea98ffaaf7045ebb53005dc5b019499shJomXA9C8AnnTS3v4SnwceKPvUU';

export function getJinaApiKey(): string {
    if (typeof window === 'undefined') return DEFAULT_JINA_API_KEY;
    return localStorage.getItem(JINA_API_KEY_KEY)?.trim() || DEFAULT_JINA_API_KEY;
}

export function saveJinaApiKey(key: string): string {
    const normalized = key.trim() || DEFAULT_JINA_API_KEY;
    if (typeof window !== 'undefined') {
        localStorage.setItem(JINA_API_KEY_KEY, normalized);
    }
    return normalized;
}

// ── General ───────────────────────────────────────────────────────────────────

const DEBUG_KEY = 'debug-mode';

export function getDebugMode(): boolean {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(DEBUG_KEY) === 'true';
}

export function setDebugMode(value: boolean): void {
    if (typeof window !== 'undefined') {
        localStorage.setItem(DEBUG_KEY, String(value));
    }
}
