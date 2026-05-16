import { Ollama } from 'ollama/browser';
import type { Tool, Message } from 'ollama/browser';
import { getLlmSettings, getJinaApiKey, getExaApiKey, getServiceProvider } from './settings';
import type { LlmSettings } from './model';
import type { ServiceProvider } from './settings';


// ── Ollama Client Factory ────────────────────────────────────────────────────

export function createOllamaClient(settings: LlmSettings = getLlmSettings()): Ollama {
    return new Ollama({
        host: settings.baseURL,
        headers: {
            Authorization: `Bearer ${settings.apiKey}`,
        },
    });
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
 * Executes a web fetch using the active service provider.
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
// ── Tool Implementations ─────────────────────────────────────────────────────

export async function executeJinaWebFetch(url: string): Promise<string> {
    try {
        const response = await fetch(`https://r.jina.ai/${url}`, {
            headers: {
                'Accept': 'text/markdown',
                'Authorization': `Bearer ${getJinaApiKey()}`,
            },
        });

        if (!response.ok) {
            return `Error: Jina Reader returned HTTP ${response.status} for ${url}`;
        }

        const markdown = await response.text();
        if (!markdown.trim()) {
            return `Error: No content returned for ${url}`;
        }

        return markdown;
    } catch (error) {
        return `Error: Failed to fetch ${url} via Jina Reader - ${error instanceof Error ? error.message : String(error)}`;
    }
}

export async function executeExaWebFetch(url: string): Promise<string> {
    try {
        const response = await fetch('https://api.exa.ai/contents', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': getExaApiKey(),
            },
            body: JSON.stringify({
                urls: [url],
                text: {
                    maxCharacters: 20000,
                    verbosity: 'compact',
                },
            }),
        });

        if (!response.ok) {
            return `Error: Exa returned HTTP ${response.status} for ${url}`;
        }

        const json = await response.json();

        if (!json.results || !Array.isArray(json.results) || json.results.length === 0) {
            return `Error: No content returned for ${url}`;
        }

        const page = json.results[0];
        const title = page.title ?? '';
        const text = page.text ?? '';

        if (!text.trim()) {
            return `Error: No content returned for ${url}`;
        }

        return `# ${title}\n\n${text}`;
    } catch (error) {
        return `Error: Failed to fetch ${url} via Exa - ${error instanceof Error ? error.message : String(error)}`;
    }
}



export async function executeJinaWebSearch(query: string): Promise<string> {
    try {
        const response = await fetch(`https://s.jina.ai/?q=${encodeURIComponent(query)}`, {
            headers: {
                'Authorization': `Bearer ${getJinaApiKey()}`,
                'Accept': 'application/json',
                'X-Respond-With': 'no-content',
            },
        });

        if (!response.ok) {
            return JSON.stringify({ results: [], error: `Jina Search returned HTTP ${response.status} for query "${query}"` });
        }

        const json = await response.json();

        if (!json.data || !Array.isArray(json.data) || json.data.length === 0) {
            return JSON.stringify({ results: [], error: `No results returned for query "${query}"` });
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const results = json.data.map((item: any) => ({
            title: item.title ?? '',
            url: item.url ?? '',
            description: item.description ?? '',
        }));

        return JSON.stringify({ results });
    } catch (error) {
        return JSON.stringify({ results: [], error: `Failed to search "${query}" via Jina Search - ${error instanceof Error ? error.message : String(error)}` });
    }
}


export async function executeExaWebSearch(query: string): Promise<string> {
    try {
        const response = await fetch('https://api.exa.ai/search', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': getExaApiKey(),
            },
            body: JSON.stringify({
                query,
                category: 'research paper',
                numResults: 10,
                type: 'auto',
                contents: {
                    highlights: true,
                },
            }),
        });

        if (!response.ok) {
            return JSON.stringify({ results: [], error: `Exa Search returned HTTP ${response.status} for query "${query}"` });
        }

        const json = await response.json();

        if (!json.results || !Array.isArray(json.results) || json.results.length === 0) {
            return JSON.stringify({ results: [], error: `No results returned for query "${query}"` });
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const results = json.results.map((item: any) => ({
            title: item.title ?? '',
            url: item.url ?? '',
            description: (item.highlights ?? []).join('\n').slice(0, 500),
        }));

        return JSON.stringify({ results });
    } catch (error) {
        return JSON.stringify({ results: [], error: `Failed to search "${query}" via Exa Search - ${error instanceof Error ? error.message : String(error)}` });
    }
}

export async function executeDOIMetadata(doi: string): Promise<string> {
    const value = doi.trim();
    const doiPattern = /10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i;
    const parsedDoi = value.match(doiPattern)?.[0] ?? null;
    if (!parsedDoi) {
        return JSON.stringify({ error: 'Invalid DOI input. Please provide a DOI or DOI link.' });
    }

    try {
        const endpoint = `https://api.crossref.org/works/${encodeURIComponent(parsedDoi)}`;
        const response = await fetch(endpoint);

        if (!response.ok) {
            return JSON.stringify({ error: `Crossref request failed with status ${response.status} for DOI ${parsedDoi}` });
        }

        const message = (await response.json() as {
            message?: {
                title?: string[];
                author?: Array<{ given?: string; family?: string; name?: string }>;
                publisher?: string;
                'container-title'?: string[];
                created?: { 'date-time'?: string };
                abstract?: string;
            };
        })?.message;

        if (!message) {
            return JSON.stringify({ error: `No metadata found for DOI ${parsedDoi}` });
        }
        return JSON.stringify({
            title: message.title?.[0],
            dataTime: message.created?.['date-time'],
            authors: (message.author ?? [])
                .map((author) => [author.given, author.family].filter(Boolean).join(' ').trim() || author.name || null)
                .filter((author): author is string => Boolean(author)),
            journal: message['container-title']?.[0],
            publisher: message.publisher,
            abstract: message.abstract,
        });
    } catch (error) {
        return JSON.stringify({ error: `Failed to fetch metadata for DOI ${parsedDoi} - ${error instanceof Error ? error.message : String(error)}` });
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
