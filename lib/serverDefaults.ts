// Server-side default configuration values.
// All values are read from Vercel environment variables.
// When the frontend sends empty values, these are used as fallbacks.

export const SERVER_DEFAULTS = {
    llm: {
        baseURL: process.env.DEFAULT_LLM_BASE_URL || '',
        apiKey: process.env.DEFAULT_LLM_API_KEY || '',
        extractModel: process.env.DEFAULT_LLM_EXTRACT_MODEL || '',
        analyzeModel: process.env.DEFAULT_LLM_ANALYZE_MODEL || '',
    },
    jina: {
        apiKey: process.env.DEFAULT_JINA_API_KEY || '',
    },
    exa: {
        apiKey: process.env.DEFAULT_EXA_API_KEY || '',
    },
};
