import { createOllama } from 'ai-sdk-ollama';
import { getLlmSettings, getJinaApiKey } from './settings';
import type { LlmSettings } from './model';
import { tool } from 'ai';
import { z } from 'zod/v4';
import * as cheerio from 'cheerio';

function extractBodyTextFromHtml(html: string): string {
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    const bodyOrFullHtml = bodyMatch ? bodyMatch[1] : html;

    const withoutNoiseTags = bodyOrFullHtml
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<(nav|header|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');

    const withLineBreakHints = withoutNoiseTags
        .replace(/<(br|\/p|\/div|\/li|\/h[1-6])\s*\/?>/gi, '\n');

    const plainText = withLineBreakHints
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&#39;/gi, "'")
        .replace(/&quot;/gi, '"')
        .replace(/\r/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();

    return plainText;
}

export function createOllamaClient(settings: LlmSettings = getLlmSettings()) {
    return createOllama({
        baseURL: settings.baseURL,
        apiKey: settings.apiKey
    });
}

export const webFetchTool = tool({
    description: 'Fetch web content from the web.',
    inputSchema: z.object({
        url: z.string().describe('The URL to fetch data from.'),
    }),
    execute: async ({ url }) => {
        try {
            const proxyUrl = `http://127.0.0.1:38124/fetch?url=${encodeURIComponent(url)}`;
            const response = await fetch(proxyUrl);
            if (!response.ok) {
                return `Error: Received status ${response.status} when fetching ${url} via electron proxy`;
            }
            const html = await response.text();
            const bodyText = extractBodyTextFromHtml(html);

            if (!bodyText) {
                return `Error: No readable body text found for ${url}`;
            }

            return bodyText;
        } catch (error) {
            return `Error: Failed to fetch ${url} - ${error instanceof Error ? error.message : String(error)}`;
        }
    }
})

export const jinaWebFetchTool = tool({
    description: 'Fetch any web page and return its content in clean Markdown format via Jina Reader API.',
    inputSchema: z.object({
        url: z.string().describe('The full URL of the web page to fetch, e.g. https://example.com/page'),
    }),
    execute: async ({ url }) => {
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
})

export const jinaWebSearchTool = tool({
    description: 'Search the web with a query via Jina Search API. Returns a JSON object with a "results" array, each containing "title", "url", and "description" fields.',
    inputSchema: z.object({
        query: z.string().describe('The search query, e.g. "Jina AI"'),
    }),
    outputSchema: z.object({
        results: z.array(z.object({
            title: z.string(),
            url: z.string(),
            description: z.string(),
        })),
        error: z.string().optional(),
    }),
    execute: async ({ query }) => {
        try {
            const response = await fetch(`https://s.jina.ai/?q=${encodeURIComponent(query)}`, {
                headers: {
                    'Authorization': `Bearer ${getJinaApiKey()}`,
                    'Accept': 'application/json',
                    'X-Respond-With': 'no-content',
                },
            });

            if (!response.ok) {
                return { results: [], error: `Jina Search returned HTTP ${response.status} for query "${query}"` };
            }

            const json = await response.json();

            if (!json.data || !Array.isArray(json.data) || json.data.length === 0) {
                return { results: [], error: `No results returned for query "${query}"` };
            }

            const results = json.data.map((item: any) => ({
                title: item.title ?? '',
                url: item.url ?? '',
                description: item.description ?? '',
            }));

            return { results };
        } catch (error) {
            return { results: [], error: `Failed to search "${query}" via Jina Search - ${error instanceof Error ? error.message : String(error)}` };
        }
    }
})

export const DOIMetadataTool = tool({
    description: 'Fetch paper metadata by DOI or DOI link.',
    inputSchema: z.object({
        doi: z.string().describe('A DOI value or DOI URL, e.g. 10.1038/nphys1170 or https://doi.org/10.1038/nphys1170'),
    }),
    outputSchema: z.object({
        title: z.string().optional(),
        dataTime: z.string().optional(),
        authors: z.array(z.string()),
        journal: z.string().optional(),
        publisher: z.string().optional(),
        abstract: z.string().optional(),
    }),
    execute: async ({ doi }) => {
        const value = doi.trim();
        const doiPattern = /10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i;
        const parsedDoi = value.match(doiPattern)?.[0] ?? null;
        if (!parsedDoi) {
            throw new Error('Invalid DOI input. Please provide a DOI or DOI link.');
        }

        try {
            const endpoint = `https://api.crossref.org/works/${encodeURIComponent(parsedDoi)}`;
            const response = await fetch(endpoint);

            if (!response.ok) {
                throw new Error(`Crossref request failed with status ${response.status} for DOI ${parsedDoi}`);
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
                throw new Error(`No metadata found for DOI ${parsedDoi}`);
            }
            return {
                title: message.title?.[0],
                dataTime: message.created?.['date-time'],
                authors: (message.author ?? [])
                    .map((author) => [author.given, author.family].filter(Boolean).join(' ').trim() || author.name || null)
                    .filter((author): author is string => Boolean(author)),
                journal: message['container-title']?.[0],
                publisher: message.publisher,
                abstract: message.abstract,
            };
        } catch (error) {
            throw new Error(`Failed to fetch metadata for DOI ${parsedDoi} - ${error instanceof Error ? error.message : String(error)}`);
        }
    },
});

export const GoogleScholarTool = tool({
    description: 'Query Google Scholar with a paper title or keywords to find academic papers.',
    inputSchema: z.object({
        query: z.string().describe('The search query, usually a paper title or keywords.'),
    }),
    outputSchema: z.array(z.object({
        title: z.string(),
        url: z.string().optional(),
        authorsAndVenue: z.string().optional(),
        snippet: z.string().optional(),
    })).describe('A list of up to 5 search results from Google Scholar'),
    execute: async ({ query }) => {
        try {
            const targetUrl = `https://scholar.google.com/scholar?hl=en&q=${encodeURIComponent(query)}`;
            const proxyUrl = `http://127.0.0.1:38124/fetch?url=${encodeURIComponent(targetUrl)}`;
            const response = await fetch(proxyUrl);

            if (!response.ok) {
                console.error(`Google Scholar fetch failed with status: ${response.status}`);
                return [];
            }

            const html = await response.text();
            const $ = cheerio.load(html);
            const results: { title: string; url?: string; authorsAndVenue?: string; snippet?: string; }[] = [];
            
            $('.gs_ri').slice(0, 5).each((_: any, el: any) => {
                const titleEl = $(el).find('.gs_rt a');
                const titleStrEl = $(el).find('.gs_rt');
                
                let title = '';
                let url = '';
                
                if (titleEl.length > 0) {
                    title = titleEl.text().trim();
                    url = titleEl.attr('href') || '';
                } else if (titleStrEl.length > 0) {
                    title = titleStrEl.text().trim();
                }

                if (!title) return;

                const authorsAndVenue = $(el).find('.gs_a').text().replace(/\s+/g, ' ').trim();
                const snippet = $(el).find('.gs_rs').text().replace(/\s+/g, ' ').trim();

                results.push({
                    title,
                    url: url || undefined,
                    authorsAndVenue: authorsAndVenue || undefined,
                    snippet: snippet || undefined,
                });
            });

            return results;
        } catch (error) {
            console.error('Google Scholar Tool error:', error);
            return [];
        }
    }
});

