'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/button';
import { Loader2, Send, RotateCcw } from 'lucide-react';
import { sendMessage } from '@/lib/playground';
import type { ChatMessage } from '@/lib/model';
import { useTranslation } from '@/lib/i18n';

export default function PlaygroundPage() {
    const { t } = useTranslation();
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [streaming, setStreaming] = useState(false);
    const outputRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        outputRef.current?.scrollTo({ top: outputRef.current.scrollHeight, behavior: 'smooth' });
    };

    const handleReset = () => {
        if (streaming) return;
        setMessages([]);
        setInput('');
    };

    const handleSend = async () => {
        const text = input.trim();
        if (!text || streaming) return;

        const newMessages: ChatMessage[] = [...messages, { role: 'user', content: text }];
        setMessages(newMessages);
        setInput('');
        setStreaming(true);

        const assistantMessage: ChatMessage = { role: 'assistant', content: '' };
        setMessages((prev) => [...prev, assistantMessage]);

        try {
            await sendMessage(newMessages, (delta) => {
                setMessages((prev) => {
                    const updated = [...prev];
                    const last = updated[updated.length - 1];
                    updated[updated.length - 1] = { ...last, content: last.content + delta };
                    return updated;
                });
                scrollToBottom();
            });
        } finally {
            setStreaming(false);
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    return (
        <div className="h-full flex flex-col">
            <div className="flex items-center justify-between mb-6">
                <h1 className="text-4xl font-normal">{t('playground.title')}</h1>
                <Button variant="secondary" onClick={handleReset} disabled={streaming || messages.length === 0}>
                    <RotateCcw className="w-4 h-4" />
                    {t('playground.newChat')}
                </Button>
            </div>

            {/* 输出区 */}
            <div
                ref={outputRef}
                className="flex-1 overflow-y-auto rounded-lg border border-md-outline-variant bg-md-surface-container p-4 space-y-4 mb-4"
            >
                {messages.length === 0 ? (
                    <p className="text-sm text-md-on-surface-variant">{t('playground.emptyPrompt')}</p>
                ) : (
                    messages.map((msg, i) => (
                        <div
                            key={i}
                            className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                        >
                            <span className="text-xs text-md-on-surface-variant">
                                {msg.role === 'user' ? t('playground.you') : t('playground.assistant')}
                            </span>
                            <div
                                className={`max-w-[80%] rounded-lg px-4 py-2 text-sm whitespace-pre-wrap wrap-break-word ${
                                    msg.role === 'user'
                                        ? 'bg-md-primary text-md-on-primary'
                                        : 'bg-md-surface-container-high text-md-on-surface'
                                }`}
                            >
                                {msg.content}
                                {streaming && i === messages.length - 1 && msg.role === 'assistant' && (
                                    <span className="inline-block w-1 h-3 ml-0.5 bg-current animate-pulse" />
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* 输入区 */}
            <div className="flex gap-2 items-end">
                <textarea
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={t('playground.placeholder')}
                    rows={3}
                    className="flex-1 resize-none rounded-lg border border-md-outline-variant bg-md-surface px-3 py-2 text-sm text-md-on-surface focus:outline-none focus:border-md-primary"
                />
                <Button variant="primary" onClick={handleSend} disabled={streaming || !input.trim()}>
                    {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                </Button>
            </div>
        </div>
    );
}
