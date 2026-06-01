import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    try {
        const { doi } = await request.json();

        if (!doi) {
            return NextResponse.json(
                { error: 'Missing required field: doi' },
                { status: 400 }
            );
        }

        const value = doi.trim();
        const doiPattern = /10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i;
        const parsedDoi = value.match(doiPattern)?.[0] ?? null;

        if (!parsedDoi) {
            return NextResponse.json({
                result: JSON.stringify({ error: 'Invalid DOI input. Please provide a DOI or DOI link.' }),
            });
        }

        const endpoint = `https://api.crossref.org/works/${encodeURIComponent(parsedDoi)}`;
        const response = await fetch(endpoint);

        if (!response.ok) {
            return NextResponse.json({
                result: JSON.stringify({ error: `Crossref request failed with status ${response.status} for DOI ${parsedDoi}` }),
            });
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
            return NextResponse.json({
                result: JSON.stringify({ error: `No metadata found for DOI ${parsedDoi}` }),
            });
        }

        return NextResponse.json({
            result: JSON.stringify({
                title: message.title?.[0],
                dataTime: message.created?.['date-time'],
                authors: (message.author ?? [])
                    .map((author) => [author.given, author.family].filter(Boolean).join(' ').trim() || author.name || null)
                    .filter((author): author is string => Boolean(author)),
                journal: message['container-title']?.[0],
                publisher: message.publisher,
                abstract: message.abstract,
            }),
        });
    } catch (error) {
        return NextResponse.json({
            result: JSON.stringify({ error: `Failed to fetch DOI metadata - ${error instanceof Error ? error.message : String(error)}` }),
        });
    }
}
