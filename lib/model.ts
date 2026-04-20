export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}

export interface Task {
    id: string;
    name: string;
    createdAt: number;
    fileIds: string[];
    analyzed: boolean;
}

export interface ParsedReference {
    id: number;
    title: string;
    authors?: string;
    journal?: string;
    year?: string;
    doi?: string;
    arxiv?: string;
    url?: string;
    fetchSuccess?: boolean | null;
    existsOnWeb?: boolean | null;
    existenceNote?: string;
    isAcademicSource?: boolean | null;
    sourceType?: string;
}

export interface FileData {
    id: string;
    taskId: string;
    name: string;
    data: ArrayBuffer;
    type: string;
    size: number;
    confidence: number;
    analysisStatus?: 'pending' | 'success' | 'failed';
    references?: ParsedReference[];
    checked?: boolean;
}

export interface LlmSettings {
    baseURL: string;
    apiKey: string;
    extractModel: string;
    analyzeModel: string;
}
