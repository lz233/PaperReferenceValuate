import { NextRequest, NextResponse } from 'next/server';
import { SERVER_DEFAULTS } from '@/lib/serverDefaults';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const apiKey = body.apiKey?.trim() || SERVER_DEFAULTS.exa.apiKey;
        const { query } = body;

        if (!query) {
            return NextResponse.json(
                { error: 'Missing required field: query' },
                { status: 400 }
            );
        }

        const response = await fetch('https://api.exa.ai/search', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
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
            return NextResponse.json({
                results: JSON.stringify({ results: [], error: `Exa Search returned HTTP ${response.status} for query "${query}"` }),
            });
        }

        const json = await response.json();

        if (!json.results || !Array.isArray(json.results) || json.results.length === 0) {
            return NextResponse.json({
                results: JSON.stringify({ results: [], error: `No results returned for query "${query}"` }),
            });
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const results = json.results.map((item: any) => ({
            title: item.title ?? '',
            url: item.url ?? '',
            description: (item.highlights ?? []).join('\n').slice(0, 500),
        }));

        return NextResponse.json({ results: JSON.stringify({ results }) });
    } catch (error) {
        return NextResponse.json({
            results: JSON.stringify({ results: [], error: `Failed to search via Exa Search - ${error instanceof Error ? error.message : String(error)}` }),
        });
    }
}