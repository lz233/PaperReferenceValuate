import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    try {
        const { apiKey, url } = await request.json();

        if (!apiKey || !url) {
            return NextResponse.json(
                { error: 'Missing required fields: apiKey, url' },
                { status: 400 }
            );
        }

        const response = await fetch(`https://r.jina.ai/${url}`, {
            headers: {
                'Accept': 'text/markdown',
                'Authorization': `Bearer ${apiKey}`,
            },
        });

        if (!response.ok) {
            return NextResponse.json({
                content: `Error: Jina Reader returned HTTP ${response.status} for ${url}`,
            });
        }

        const markdown = await response.text();
        if (!markdown.trim()) {
            return NextResponse.json({
                content: `Error: No content returned for ${url}`,
            });
        }

        return NextResponse.json({ content: markdown });
    } catch (error) {
        return NextResponse.json({
            content: `Error: Failed to fetch ${(await request.clone().json()).url ?? 'unknown'} via Jina Reader - ${error instanceof Error ? error.message : String(error)}`,
        });
    }
}
