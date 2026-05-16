import type { Message } from 'ollama/browser';
import { createOllamaClient, dispatchToolCall, getWebFetchToolSchema } from './llm';
import { getLlmSettings } from './settings';
import type { ChatMessage } from './model';

export async function sendMessage(
    messages: ChatMessage[],
    onChunk: (delta: string) => void,
    model?: string
): Promise<void> {
    const llmSettings = getLlmSettings();
    const ollamaClient = createOllamaClient(llmSettings);
    const selectedModel = model?.trim() || llmSettings.analyzeModel;

    const ollamaMessages: Message[] = messages.map(m => ({
        role: m.role,
        content: m.content,
    }));

    // Step 1: Call with tools
    const response = await ollamaClient.chat({
        model: selectedModel,
        messages: ollamaMessages,
        tools: [getWebFetchToolSchema()],
        format: 'json',
    });

    ollamaMessages.push(response.message);

    // Step 2: Execute tool calls if any
    if (response.message.tool_calls?.length) {
        for (const call of response.message.tool_calls) {
            const result = await dispatchToolCall(
                call.function.name,
                call.function.arguments as Record<string, string>,
            );
            ollamaMessages.push({ role: 'tool', tool_name: call.function.name, content: result });
        }

        // Step 3: Get final response
        const finalResponse = await ollamaClient.chat({
            model: selectedModel,
            messages: ollamaMessages,
            format: 'json',
        });
        onChunk(finalResponse.message.content);
    } else {
        onChunk(response.message.content);
    }
}
