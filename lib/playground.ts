import { stepCountIs, streamText } from 'ai';
import { createOllamaClient, DOIMetadataTool, GoogleScholarTool, jinaWebFetchTool, webFetchTool } from './llm';
import { getLlmSettings } from './settings';
import type { ChatMessage } from './model';

export async function sendMessage(
    messages: ChatMessage[],
    onChunk: (delta: string) => void,
    model?: string
): Promise<void> {
    const llmSettings = getLlmSettings();
    const ollamaClient = createOllamaClient(llmSettings);
    const selectedModel = model?.trim() || llmSettings.model;

    const result = streamText({
        model: ollamaClient(selectedModel),
        tools: {
            webFetch: jinaWebFetchTool,
            //DOIMetadata: DOIMetadataTool,
            //googleScholarTool: GoogleScholarTool,
        },
        stopWhen: stepCountIs(10),
        toolChoice: 'required',
        messages,
    });

    for await (const delta of result.textStream) {
        onChunk(delta);
    }
}
