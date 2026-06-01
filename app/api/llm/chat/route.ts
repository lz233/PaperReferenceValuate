import { NextRequest, NextResponse } from 'next/server';
import { Ollama } from 'ollama';

export const maxDuration = 25; // Vercel Hobby streaming limit

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { baseURL, apiKey, model, messages, tools, format, think } = body;

        if (!baseURL || !model || !messages) {
            return NextResponse.json(
                { error: 'Missing required fields: baseURL, model, messages' },
                { status: 400 }
            );
        }

        const ollama = new Ollama({
            host: baseURL,
            headers: {
                Authorization: `Bearer ${apiKey}`,
            },
        });

        // Build the request object with stream: false for TypeScript overload resolution
        const chatRequest: Parameters<typeof ollama.chat>[0] & { stream: false } = {
            model,
            messages,
            stream: false as const,
        };
        if (tools) chatRequest.tools = tools;
        if (format) chatRequest.format = format;
        if (think) chatRequest.think = think;

        const response = await ollama.chat(chatRequest);

        return NextResponse.json({
            message: response.message,
        });
    } catch (error) {
        console.error('LLM chat error:', error);
        return NextResponse.json(
            { error: `LLM request failed: ${error instanceof Error ? error.message : String(error)}` },
            { status: 502 }
        );
    }
}
