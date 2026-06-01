import { NextRequest, NextResponse } from 'next/server';
import { Ollama } from 'ollama';
import { SERVER_DEFAULTS } from '@/lib/serverDefaults';

export const maxDuration = 25; // Vercel Hobby streaming limit

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { messages, tools, format, think } = body;

        // Fall back to server defaults when frontend sends empty values
        const baseURL = body.baseURL?.trim() || SERVER_DEFAULTS.llm.baseURL;
        const apiKey = body.apiKey?.trim() || SERVER_DEFAULTS.llm.apiKey;
        const model = body.model?.trim() || SERVER_DEFAULTS.llm.analyzeModel;

        if (!messages) {
            return NextResponse.json(
                { error: 'Missing required field: messages' },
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
