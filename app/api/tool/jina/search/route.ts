import { NextRequest, NextResponse } from 'next/server';
import { SERVER_DEFAULTS } from '@/lib/serverDefaults';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const apiKey = body.apiKey?.trim() || SERVER_DEFAULTS.jina.apiKey;
        const { query } = body;

        if (!query) {
            return NextResponse.json(
                { error: 'Missing required field: query' },
                { status: 400 }
            );
        }

        const response = await fetch(`https://s.jina.ai/?q=${encodeURIComponent(query)}`, {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Accept': 'application/json',
                'X-Respond-With': 'no-content',
            },
        });

        if (!response.ok) {
            return NextResponse.json({
                results: JSON.stringify({ results: [], error: `Jina Search returned HTTP ${response.status} for query "${query}"` }),
            });
        }

        const json = await response.json();

        if (!json.data || !Array.isArray(json.data) || json.data.length === 0) {
            return NextResponse.json({
                results: JSON.stringify({ results: [], error: `No results returned for query "${query}"` }),
            });
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const results = json.data.map((item: any) => ({
            title: item.title ?? '',
            url: item.url ?? '',
            description: item.description ?? '',
        }));

        return NextResponse.json({ results: JSON.stringify({ results }) });
    } catch (error) {
        return NextResponse.json({
            results: JSON.stringify({ results: [], error: `Failed to search via Jina Search - ${error instanceof Error ? error.message : String(error)}` }),
        });
    }
}