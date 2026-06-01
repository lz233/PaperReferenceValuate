// Unified frontend API client for backend proxy calls

import type { Tool, Message } from 'ollama/browser';
import { getAccessCode } from './settings';

// ── Types ────────────────────────────────────────────────────────────────────

export interface LlmChatRequest {
    baseURL: string;
    apiKey: string;
    model: string;
    messages: Message[];
    tools?: Tool[];
    format?: unknown;
    think?: string;
}

export interface LlmChatResponse {
    message: {
        role: string;
        content: string;
        tool_calls?: Array<{
            function: {
                name: string;
                arguments: Record<string, string>;
            };
        }>;
    };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function authHeaders(extra?: Record<string, string>): Record<string, string> {
    return {
        'x-access-code': getAccessCode(),
        ...extra,
    };
}

// ── LLM ──────────────────────────────────────────────────────────────────────

export async function apiLlmChat(params: LlmChatRequest): Promise<LlmChatResponse> {
    const res = await fetch('/api/llm/chat', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(params),
    });

    if (!res.ok) {
        const error = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(error.error || `LLM request failed with status ${res.status}`);
    }

    return res.json();
}

// ── PDF ──────────────────────────────────────────────────────────────────────

export async function apiPdfCreateTask(pdfData: ArrayBuffer | Uint8Array): Promise<{ taskId: string }> {
    const formData = new FormData();
    const buffer = pdfData instanceof Uint8Array ? pdfData.buffer.slice(pdfData.byteOffset, pdfData.byteOffset + pdfData.byteLength) as ArrayBuffer : pdfData;
    formData.append('file', new Blob([buffer], { type: 'application/pdf' }), 'document.pdf');

    const res = await fetch('/api/pdf/parse', {
        method: 'POST',
        headers: authHeaders(),
        body: formData,
    });

    if (!res.ok) {
        const error = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(error.error || `PDF parse request failed with status ${res.status}`);
    }

    return res.json();
}

export async function apiPdfPollStatus(taskId: string): Promise<{ state: string; markdown?: string; error?: string }> {
    const res = await fetch(`/api/pdf/parse/${encodeURIComponent(taskId)}`, {
        headers: authHeaders(),
    });

    if (!res.ok) {
        const error = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(error.error || `PDF poll request failed with status ${res.status}`);
    }

    return res.json();
}

// ── Jina Tools ───────────────────────────────────────────────────────────────

export async function apiJinaFetch(apiKey: string, url: string): Promise<string> {
    const res = await fetch('/api/tool/jina/fetch', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ apiKey, url }),
    });

    const data = await res.json();
    return data.content;
}

export async function apiJinaSearch(apiKey: string, query: string): Promise<string> {
    const res = await fetch('/api/tool/jina/search', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ apiKey, query }),
    });

    const data = await res.json();
    return data.results;
}

// ── Exa Tools ────────────────────────────────────────────────────────────────

export async function apiExaFetch(apiKey: string, url: string): Promise<string> {
    const res = await fetch('/api/tool/exa/fetch', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ apiKey, url }),
    });

    const data = await res.json();
    return data.content;
}

export async function apiExaSearch(apiKey: string, query: string): Promise<string> {
    const res = await fetch('/api/tool/exa/search', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ apiKey, query }),
    });

    const data = await res.json();
    return data.results;
}

// ── DOI Tool ─────────────────────────────────────────────────────────────────

export async function apiDoiMetadata(doi: string): Promise<string> {
    const res = await fetch('/api/tool/doi', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ doi }),
    });

    const data = await res.json();
    return data.result;
}

