import type { Tool, Message } from 'ollama/browser';
import { getLlmSettings, getJinaApiKey, getExaApiKey, getServiceProvider } from './settings';
import type { LlmSettings } from './model';
import type { ServiceProvider } from './settings';
import { apiLlmChat, apiJinaFetch, apiExaFetch, apiJinaSearch, apiExaSearch, apiDoiMetadata, type LlmChatRequest } from './apiClient';


// ── LLM Chat via Backend Proxy ───────────────────────────────────────────────

export async function llmChat(params: {
    model: string;
    messages: Message[];
    tools?: Tool[];
    format?: unknown;
    think?: string;
    settings?: LlmSettings;
}): Promise<{ message: { role: string; content: string; tool_calls?: Array<{ function: { name: string; arguments: Record<string, string> } }> } }> {
    const llmSettings = params.settings ?? getLlmSettings();
    const request: LlmChatRequest = {
        baseURL: llmSettings.baseURL,
        apiKey: llmSettings.apiKey,
        model: params.model,
        messages: params.messages,
    };
    if (params.tools) request.tools = params.tools;
    if (params.format) request.format = params.format;
    if (params.think) request.think = params.think;
    const response = await apiLlmChat(request);
    return response;
}


// ── Tool Schemas (plain JSON, following official Ollama docs) ─────────────────

export const jinaWebFetchToolSchema: Tool = {
    type: 'function',
    function: {
        name: 'jinaWebFetch',
        description: 'Fetch any web page and return its content in clean Markdown format via Jina Reader API.',
        parameters: {
            type: 'object',
            required: ['url'],
            properties: {
                url: { type: 'string', description: 'The full URL of the web page to fetch' },
            },
        },
    },
};

export const exaWebFetchToolSchema: Tool = {
    type: 'function',
    function: {
        name: 'exaWebFetch',
        description: 'Fetch web page contents via Exa API. Returns a compact text extraction of the page.',
        parameters: {
            type: 'object',
            required: ['url'],
            properties: {
                url: { type: 'string', description: 'The full URL of the web page to fetch' },
            },
        },
    },
};

export const jinaWebSearchToolSchema: Tool = {
    type: 'function',
    function: {
        name: 'jinaWebSearch',
        description: 'Search the web with a query via Jina Search API. Returns a JSON object with a "results" array.',
        parameters: {
            type: 'object',
            required: ['query'],
            properties: {
                query: { type: 'string', description: 'The search query' },
            },
        },
    },
};

export const exaWebSearchToolSchema: Tool = {
    type: 'function',
    function: {
        name: 'exaWebSearch',
        description: 'Search for research papers and academic content via Exa Search API. Returns a JSON object with a "results" array.',
        parameters: {
            type: 'object',
            required: ['query'],
            properties: {
                query: { type: 'string', description: 'The search query' },
            },
        },
    },
};

export const doiMetadataToolSchema: Tool = {
    type: 'function',
    function: {
        name: 'DOIMetadata',
        description: 'Fetch paper metadata by DOI or DOI link.',
        parameters: {
            type: 'object',
            required: ['doi'],
            properties: {
                doi: { type: 'string', description: 'A DOI value or DOI URL, e.g. 10.1038/nphys1170' },
            },
        },
    },
};

// ── Provider-Aware Helpers ───────────────────────────────────────────────────

/**
 * Returns the correct web-fetch tool schema based on the active service provider.
 */
export function getWebFetchToolSchema(provider: ServiceProvider = getServiceProvider()): Tool {
    switch (provider) {
        case 'jina': return jinaWebFetchToolSchema;
        case 'exa': return exaWebFetchToolSchema;
    }
}

/**
 * Returns the correct web-search tool schema based on the active service provider.
 */
export function getWebSearchToolSchema(provider: ServiceProvider = getServiceProvider()): Tool {
    switch (provider) {
        case 'jina': return jinaWebSearchToolSchema;
        case 'exa': return exaWebSearchToolSchema;
    }
}

/**
 * Executes a web fetch using the active service provider via backend proxy.
 */
export async function executeWebFetch(url: string, provider: ServiceProvider = getServiceProvider()): Promise<string> {
    switch (provider) {
        case 'jina': return executeJinaWebFetch(url);
        case 'exa': return executeExaWebFetch(url);
    }
}

/**
 * Returns the tool name for web-fetch based on the active service provider.
 */
export function getWebFetchToolName(provider: ServiceProvider = getServiceProvider()): string {
    switch (provider) {
        case 'jina': return 'jinaWebFetch';
        case 'exa': return 'exaWebFetch';
    }
}
// ── Tool Implementations (via backend proxy) ─────────────────────────────────

export async function executeJinaWebFetch(url: string): Promise<string> {
    try {
        return await apiJinaFetch(getJinaApiKey(), url);
    } catch (error) {
        return `Error: Failed to fetch ${url} via Jina Reader - ${error instanceof Error ? error.message : String(error)}`;
    }
}

export async function executeExaWebFetch(url: string): Promise<string> {
    try {
        return await apiExaFetch(getExaApiKey(), url);
    } catch (error) {
        return `Error: Failed to fetch ${url} via Exa - ${error instanceof Error ? error.message : String(error)}`;
    }
}

export async function executeJinaWebSearch(query: string): Promise<string> {
    try {
        return await apiJinaSearch(getJinaApiKey(), query);
    } catch (error) {
        return JSON.stringify({ results: [], error: `Failed to search "${query}" via Jina Search - ${error instanceof Error ? error.message : String(error)}` });
    }
}

export async function executeExaWebSearch(query: string): Promise<string> {
    try {
        return await apiExaSearch(getExaApiKey(), query);
    } catch (error) {
        return JSON.stringify({ results: [], error: `Failed to search "${query}" via Exa Search - ${error instanceof Error ? error.message : String(error)}` });
    }
}

export async function executeDOIMetadata(doi: string): Promise<string> {
    try {
        return await apiDoiMetadata(doi);
    } catch (error) {
        return JSON.stringify({ error: `Failed to fetch metadata for DOI - ${error instanceof Error ? error.message : String(error)}` });
    }
}



// ── Tool Dispatcher ──────────────────────────────────────────────────────────

/**
 * Execute a tool call by name. Returns the result as a string.
 */
export async function dispatchToolCall(name: string, args: Record<string, string>): Promise<string> {
    switch (name) {
        case 'jinaWebFetch':
            return executeJinaWebFetch(args.url);
        case 'exaWebFetch':
            return executeExaWebFetch(args.url);
        case 'jinaWebSearch':
            return executeJinaWebSearch(args.query);
        case 'exaWebSearch':
            return executeExaWebSearch(args.query);
        case 'DOIMetadata':
            return executeDOIMetadata(args.doi);
        default:
            return `Unknown tool: ${name}`;
    }
}
