import { NextRequest, NextResponse } from 'next/server';
import { SERVER_DEFAULTS } from '@/lib/serverDefaults';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const apiKey = body.apiKey?.trim() || SERVER_DEFAULTS.exa.apiKey;
        const { url } = body;

        if (!url) {
            return NextResponse.json(
                { error: 'Missing required field: url' },
                { status: 400 }
            );
        }

        const response = await fetch('https://api.exa.ai/contents', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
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
            return NextResponse.json({
                content: `Error: Exa returned HTTP ${response.status} for ${url}`,
            });
        }

        const json = await response.json();

        if (!json.results || !Array.isArray(json.results) || json.results.length === 0) {
            return NextResponse.json({
                content: `Error: No content returned for ${url}`,
            });
        }

        const page = json.results[0];
        const title = page.title ?? '';
        const text = page.text ?? '';

        if (!text.trim()) {
            return NextResponse.json({
                content: `Error: No content returned for ${url}`,
            });
        }

        return NextResponse.json({ content: `# ${title}\n\n${text}` });
    } catch (error) {
        return NextResponse.json({
            content: `Error: Failed to fetch via Exa - ${error instanceof Error ? error.message : String(error)}`,
        });
    }
}
