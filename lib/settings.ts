// Unified settings store — reads & writes to localStorage
import type { LlmSettings } from './model';

// ── LLM ──────────────────────────────────────────────────────────────────────

const LLM_BASE_URL_KEY = 'llm-base-url';
const LLM_API_KEY_KEY = 'llm-api-key';
const LLM_EXTRACT_MODEL_KEY = 'llm-extract-model';
const LLM_ANALYZE_MODEL_KEY = 'llm-analyze-model';

export function getLlmSettings(): LlmSettings {
    if (typeof window === 'undefined') {
        return { baseURL: '', apiKey: '', extractModel: '', analyzeModel: '' };
    }

    return {
        baseURL: localStorage.getItem(LLM_BASE_URL_KEY)?.trim() || '',
        apiKey: localStorage.getItem(LLM_API_KEY_KEY)?.trim() || '',
        extractModel: localStorage.getItem(LLM_EXTRACT_MODEL_KEY)?.trim() || '',
        analyzeModel: localStorage.getItem(LLM_ANALYZE_MODEL_KEY)?.trim() || '',
    };
}

export function saveLlmSettings(settings: LlmSettings): LlmSettings {
    const normalized: LlmSettings = {
        baseURL: settings.baseURL.trim(),
        apiKey: settings.apiKey.trim(),
        extractModel: settings.extractModel.trim(),
        analyzeModel: settings.analyzeModel.trim(),
    };

    if (typeof window !== 'undefined') {
        localStorage.setItem(LLM_BASE_URL_KEY, normalized.baseURL);
        localStorage.setItem(LLM_API_KEY_KEY, normalized.apiKey);
        localStorage.setItem(LLM_EXTRACT_MODEL_KEY, normalized.extractModel);
        localStorage.setItem(LLM_ANALYZE_MODEL_KEY, normalized.analyzeModel);
    }

    return normalized;
}

// ── Jina AI ──────────────────────────────────────────────────────────────────

const JINA_API_KEY_KEY = 'jina-api-key';

export function getJinaApiKey(): string {
    if (typeof window === 'undefined') return '';
    return localStorage.getItem(JINA_API_KEY_KEY)?.trim() || '';
}

export function saveJinaApiKey(key: string): string {
    const normalized = key.trim();
    if (typeof window !== 'undefined') {
        localStorage.setItem(JINA_API_KEY_KEY, normalized);
    }
    return normalized;
}

// ── Exa AI ───────────────────────────────────────────────────────────────────

const EXA_API_KEY_KEY = 'exa-api-key';

export function getExaApiKey(): string {
    if (typeof window === 'undefined') return '';
    return localStorage.getItem(EXA_API_KEY_KEY)?.trim() || '';
}

export function saveExaApiKey(key: string): string {
    const normalized = key.trim();
    if (typeof window !== 'undefined') {
        localStorage.setItem(EXA_API_KEY_KEY, normalized);
    }
    return normalized;
}


// ── General ───────────────────────────────────────────────────────────────────

// Access Code

const ACCESS_CODE_KEY = 'access-code';

export function getAccessCode(): string {
    if (typeof window === 'undefined') return '';
    return localStorage.getItem(ACCESS_CODE_KEY) || '';
}

export function saveAccessCode(code: string): void {
    if (typeof window !== 'undefined') {
        localStorage.setItem(ACCESS_CODE_KEY, code);
    }
}

// Service Provider

export type ServiceProvider = 'jina' | 'exa';
export const SERVICE_PROVIDERS: { value: ServiceProvider; label: string }[] = [
    { value: 'jina', label: 'Jina AI' },
    { value: 'exa', label: 'Exa AI' },
];
export const DEFAULT_SERVICE_PROVIDER: ServiceProvider = 'exa';

const SERVICE_PROVIDER_KEY = 'service-provider';

export function getServiceProvider(): ServiceProvider {
    if (typeof window === 'undefined') return DEFAULT_SERVICE_PROVIDER;
    const val = localStorage.getItem(SERVICE_PROVIDER_KEY);
    if (val === 'jina' || val === 'exa') return val;
    return DEFAULT_SERVICE_PROVIDER;
}

export function setServiceProvider(provider: ServiceProvider): void {
    if (typeof window !== 'undefined') {
        localStorage.setItem(SERVICE_PROVIDER_KEY, provider);
    }
}

// Verification Concurrency

const CONCURRENCY_KEY = 'verify-concurrency';

export function getVerifyConcurrency(): number {
    if (typeof window === 'undefined') return 3;
    const val = localStorage.getItem(CONCURRENCY_KEY);
    const parsed = parseInt(val || '3', 10);
    return isNaN(parsed) || parsed < 1 ? 3 : parsed;
}

export function setVerifyConcurrency(value: number): void {
    if (typeof window !== 'undefined') {
        localStorage.setItem(CONCURRENCY_KEY, String(value));
    }
}

// Show Found Comments

const SHOW_FOUND_COMMENTS_KEY = 'show-found-comments';

export function getShowFoundComments(): boolean {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(SHOW_FOUND_COMMENTS_KEY) === 'true';
}

export function setShowFoundComments(value: boolean): void {
    if (typeof window !== 'undefined') {
        localStorage.setItem(SHOW_FOUND_COMMENTS_KEY, String(value));
    }
}

// Debug

const DEBUG_KEY = 'debug-mode';

export function getDebugMode(): boolean {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(DEBUG_KEY) === 'true';
}

export function setDebugMode(value: boolean): void {
    if (typeof window !== 'undefined') {
        localStorage.setItem(DEBUG_KEY, String(value));
        window.dispatchEvent(new Event('debug-mode-changed'));
    }
}

