import { Output, stepCountIs } from 'ai';
import { z } from 'zod/v4';
import type { ParsedReference } from './model';
import { getDebugMode, getLlmSettings } from './settings';
import { createOllamaClient, DOIMetadataTool, jinaWebFetchTool, jinaWebSearchTool, webFetchTool } from './llm';
import { generateText, ollama, OllamaChatProviderOptions } from 'ai-sdk-ollama';

const ReferenceSchema = z.array(
    z.object({
        id: z.number().describe('Sequential reference number'),
        authors: z.string().describe('Author names as they appear in the reference'),
        year: z.number().optional().describe('Publication year, or null if not found'),
        title: z.string().describe('Title of the referenced work'),
        journal: z.string().optional().describe('Journal, conference, or publisher name; empty string if not applicable'),
        doi: z.string().optional().describe('DOI if present, otherwise empty string.'),
        url: z.string().optional().describe('URL if present, otherwise empty string'),
        arxiv: z.string().optional().describe('arXiv ID if present, otherwise empty string. Must only be the ID, not the full URL.'),
    })
);

const ReferenceExistenceSchema = z.object({
    existsOnWeb: z.boolean().describe('Whether this SPECIFIC cited paper (matching the provided metadata) can be confirmed to exist on the web. Set to false if the retrieved page is a completely different paper.'),
    existenceNote: z.string().describe('Short evidence note of what was found'),
    isAcademicSource: z.boolean().describe('Whether the reference comes from a serious academic source (journal, conference, academic publisher, preprint server) rather than a blog, news article, Wikipedia, or other non-academic source'),
    sourceType: z.string().describe('The type of source, e.g. "peer-reviewed journal", "conference proceedings", "preprint (arXiv)", "book/monograph", "thesis/dissertation", "technical report", "blog post", "news article", "Wikipedia", "unknown"'),
});

async function formatReferenceExistenceFromEvidence(
    reference: ParsedReference,
    evidenceText: string,
    selectedModel: string,
    ollamaClient: ReturnType<typeof createOllamaClient>
): Promise<z.infer<typeof ReferenceExistenceSchema>> {
    const { output } = await generateText({
        model: ollamaClient(selectedModel),
        output: Output.object({ schema: ReferenceExistenceSchema }),
        stopWhen: stepCountIs(5),
        system: `You are an information formatter. Convert provided evidence into the target structured output.

Rules:
1. Set existsOnWeb=true ONLY when evidence clearly confirms the SPECIFIC paper cited (matching title/authors). Do NOT set to true if the found page is a completely different paper.
2. Set existsOnWeb=false for error/empty/unrelated evidence, or if the evidence describes a different paper.
3. If the preliminary verdict from stage 1 does not explicitly state whether the paper exists on the web, you should infer it from the returned content — since stage 1 fetched data from the internet, any successfully retrieved content that matches the SPECIFIC paper metadata (title, authors, DOI, etc.) is strong evidence the paper exists on the web.
4. Title matching can be flexible: if the title differs due to translation between languages (e.g., Chinese to English and vice versa), abbreviations, subtitle variations, or formatting differences, it MUST still be considered a valid match. Do not reject translated titles.
5. existenceNote must be one concise sentence grounded in the evidence.
6. Set isAcademicSource=true if the reference comes from a peer-reviewed journal, academic conference, university press, preprint server (arXiv, bioRxiv, etc.), thesis/dissertation, or technical report from a research institution. Set isAcademicSource=false if it comes from a blog, news outlet, Wikipedia, social media, personal website, or other non-academic source.
7. sourceType should classify the source into one of: "peer-reviewed journal", "conference proceedings", "preprint (arXiv)", "book/monograph", "thesis/dissertation", "technical report", "blog post", "news article", "Wikipedia", "unknown". Use the most specific applicable category.
8. Only format; do not call tools.`,
        prompt: `Verification evidence (from stage 1):
${evidenceText || 'No tool evidence available.'}

Paper metadata:
Title: ${reference.title}
Authors: ${reference.authors}
Year: ${reference.year ?? ''}
Journal: ${reference.journal}
DOI: ${reference.doi}
arXiv: ${reference.arxiv}
URL: ${reference.url}`,
    });

    return output!;
}

function extractReferencesSection(text: string): string {
    const normalized = text.replace(/\r\n/g, '\n');
    const lower = normalized.toLowerCase();
    const markers = [
        'references',
        'reference',
        'bibliography',
        'works cited',
        'literature cited',
        'reference list',
    ];

    // 优先匹配 Markdown 标题形式或新行开头的 references
    const headingPattern = new RegExp(`(?:^|\\n)#*\\s*\\b(${markers.join('|')})\\b`, 'i');
    let match = headingPattern.exec(lower);

    if (!match) {
        // 退回到使用单词匹配，避免匹配"preferences"等
        const fallbackPattern = new RegExp(`\\b(${markers.join('|')})\\b`, 'i');
        match = fallbackPattern.exec(lower);
    }

    if (!match) {
        return normalized;
    }

    let refText = normalized.slice(match.index);
    let refTextLower = refText.toLowerCase();

    // 匹配 appendix 的标识来截断（考虑到 reference 后面还会有 appendix）
    const appendixMarkers = [
        'appendix',
        'appendices',
        'supplementary material',
        'supplementary data',
        'supplementary information'
    ];

    // 优先寻找 Markdown 标题形式的 appendix
    const appendixPattern = new RegExp(`\\n#+\\s*\\b(${appendixMarkers.join('|')})\\b`, 'i');
    let appendixMatch = appendixPattern.exec(refTextLower);

    if (!appendixMatch) {
        // 退回到新行开头的 appendix 单词匹配
        const fallbackAppendixPattern = new RegExp(`\\n\\s*\\b(${appendixMarkers.join('|')})\\b`, 'i');
        appendixMatch = fallbackAppendixPattern.exec(refTextLower);
    }

    if (appendixMatch) {
        refText = refText.slice(0, appendixMatch.index);
    }

    return refText.trim();
}

/**
 * Extract and parse all references from raw PDF text using a local Ollama LLM.
 */
export async function extractReferences(
    text: string,
    model?: string
): Promise<ParsedReference[]> {
    const llmSettings = getLlmSettings();
    const ollama = createOllamaClient(llmSettings);
    const selectedModel = model?.trim() || llmSettings.model;
    const referencesText = extractReferencesSection(text);
    console.log('Extracted References Section Text: \n', referencesText);

    const { output } = await generateText({
        model: ollama(selectedModel),
        output: Output.object({ schema: ReferenceSchema }),
        providerOptions: {
            ollama: {
                structuredOutputs: true,
            } as OllamaChatProviderOptions,
        },
        stopWhen: stepCountIs(5),
        system: `You are a precise academic reference parser. Extract every reference entry from the "References" or "Bibliography" section of the following academic paper text.
        
        You should fllow these rules:
        Return only the structured list, do not contain any other text, do not invent entries that are not present in the text.
        Note the quotation marks, the entire title should not be enclosed in quotation marks.
        Note that the year should not be listed together with authors.
        If this article does not contain any citations, please return an empty text, do not fabricate citations.
        
        For each reference, extract:
        - id: sequential integer starting from 1
        - authors: all author names as written (e.g. "Smith, J., Doe, A.")
        - year: publication year as a number (empty string if absent)
        - title: full title of the work
        - journal: journal name, conference name, or publisher (empty string if not available)
        - doi: the DOI if present, do not include http or https links, just the DOI itself (empty string if not available). CRITICAL: If a URL contains a DOI (e.g., https://dl.acm.org/doi/10.1145/3428361.3428409), you MUST extract the DOI part (e.g., 10.1145/3428361.3428409) and put it in this doi field. If the DOI contains "arXiv", put it in the arxiv field instead and leave this empty.
        - url: the URL if present, otherwise empty string, do not include DOI links in the URL field, only include if there is an explicit URL in the reference text (empty string if not available)
        - arxiv: the arXiv ID if present, do not include http or https links, just the ID itself (e.g., "2103.00020"). If a suspected DOI contains "arXiv", put it here. (empty string if not available)`,
        prompt: `${referencesText}`,
    });

    return output!.map((ref: any, i: number) => {
        // If the doi contains "arXiv", put it in the arxiv field instead and leave this empty.
        let cleanDoi = (ref.doi ?? '').replace(/\s+/g, '');
        let cleanArxiv = (ref.arxiv ?? '').replace(/\s+/g, '');

        if (cleanDoi.toLowerCase().includes('arxiv')) {
            if (!cleanArxiv) {
                cleanArxiv = cleanDoi;
            }
            cleanDoi = '';
        }

        // Remove the prefix from arxiv
        if (cleanArxiv) {
            cleanArxiv = cleanArxiv.replace(/^(?:https?:\/\/)?(?:arxiv\.org\/(?:abs|pdf)\/|arxiv[:\/]?)(.*?)(?:\.pdf)?$/i, '$1');
        }

        // If the doi or arxiv is present, add the corresponding prefix to the url
        let cleanUrl = (ref.url ?? '').replace(/\s+/g, '');
        if (cleanDoi) {
            cleanUrl = `https://doi.org/${cleanDoi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')}`;
        } else if (cleanArxiv) {
            cleanUrl = `https://arxiv.org/abs/${cleanArxiv}`;
        }

        return {
            ...ref,
            id: i + 1,
            year: ref.year ?? null,
            doi: cleanDoi,
            url: cleanUrl,
            arxiv: cleanArxiv,
            existsOnWeb: null,
            existenceNote: '',
        };
    });
}

export async function verifyReferenceExistenceByWebFetch(
    reference: ParsedReference,
    model?: string
): Promise<ParsedReference> {
    if (!reference.url) {
        return reference;
    }
    const llmSettings = getLlmSettings();
    const ollamaClient = createOllamaClient(llmSettings);
    const selectedModel = model?.trim() || llmSettings.model;

    try {
        const { text: fetchedEvidence } = await generateText({
            model: ollamaClient(selectedModel),
            tools: {
                //webSearch: ollamaClient.tools.webSearch(),
                webFetch: jinaWebFetchTool,
            },
            activeTools: ['webFetch'],
            toolChoice: 'required',
            stopWhen: stepCountIs(10),
            system: `You are a paper existence verifier. In this step, you must call the webFetch tool first, then make a preliminary existence judgment strictly from the tool result.

MANDATORY RULES — you must follow all of them without exception:
1. You MUST call the webFetch tool at least once.
2. You MUST decide whether the SPECIFIC reference likely exists based only on webFetch output. If the output describes a completely different paper, your verdict must be NOT_FOUND.
3. You MUST also judge whether the source is a serious academic venue (peer-reviewed journal, conference, preprint server, university press, etc.) or a non-academic source (blog, news, Wikipedia, personal website, etc.).
4. Include: (a) a one-line preliminary existence verdict, (b) concise supporting evidence, and (c) an academic source verdict.
5. Title matching can be flexible: if the title on the fetched page differs from the reference title due to translation between languages (e.g., Chinese to English or vice versa), abbreviations, subtitle variations, or formatting, it MUST still be considered a valid match (FOUND). Do not reject for translation differences.
6. Do not output JSON in this step; natural language is fine.
7. If tool output is error/empty/unrelated, or describes a completely different paper, your preliminary verdict must be NOT_FOUND and academic verdict UNKNOWN.

Return plain text in this style:
PreliminaryVerdict: FOUND or NOT_FOUND
Evidence: <one concise sentence grounded in tool output>
MatchedFields: <what matched, e.g. title/authors/doi/journal, or none>
AcademicSource: ACADEMIC or NON_ACADEMIC or UNKNOWN
SourceType: <e.g. peer-reviewed journal, conference proceedings, preprint, blog post, news article, Wikipedia, unknown>`,
            prompt: `Call webFetch on the URL below, then judge whether the reference exists from tool output. You MUST return the result in the designed format.

URL to fetch: ${reference.url}

Paper metadata for later verification:
Title: ${reference.title}
Authors: ${reference.authors}
Year: ${reference.year ?? ''}
Journal: ${reference.journal}`,
        });

        const existence = await formatReferenceExistenceFromEvidence(
            reference,
            fetchedEvidence,
            selectedModel,
            ollamaClient
        );
        return {
            ...reference,
            existsOnWeb: existence.existsOnWeb,
            existenceNote: existence.existenceNote,
            isAcademicSource: existence.isAcademicSource,
            sourceType: existence.sourceType,
        };
    } catch {
        return {
            ...reference,
            existsOnWeb: null,
            existenceNote: '',
            isAcademicSource: null,
            sourceType: '',
        };
    }
}

export async function verifyReferenceExistenceByDoi(
    reference: ParsedReference,
    model?: string
): Promise<ParsedReference> {
    if (!reference.doi) {
        return reference;
    }

    const llmSettings = getLlmSettings();
    const ollamaClient = createOllamaClient(llmSettings);
    const selectedModel = model?.trim() || llmSettings.model;

    try {
        const { text: fetchedEvidence } = await generateText({
            model: ollamaClient(selectedModel),
            tools: {
                DOIMetadata: DOIMetadataTool,
            },
            activeTools: ['DOIMetadata'],
            toolChoice: 'required',
            stopWhen: stepCountIs(10),
            system: `You are a paper existence verifier. In this step, you must call the DOIMetadata tool first, then make a preliminary existence judgment strictly from the tool result.

MANDATORY RULES — you must follow all of them without exception:
1. You MUST call the DOIMetadata tool at least once.
2. You MUST decide whether the SPECIFIC reference likely exists based only on DOIMetadata output. If the output describes a completely different paper, your verdict must be NOT_FOUND.
3. You MUST also judge whether the source is a serious academic venue (peer-reviewed journal, conference, preprint server, university press, etc.) or a non-academic source (blog, news, Wikipedia, personal website, etc.).
4. Include: (a) a one-line preliminary existence verdict, (b) concise supporting metadata evidence, and (c) an academic source verdict.
5. Title matching can be flexible: if the metadata title differs from the reference title due to translation between languages (e.g., Chinese to English or vice versa), abbreviations, subtitle variations, or formatting, it MUST still be considered a valid match (FOUND). Do not reject for translation differences.
6. Do not output JSON in this step; natural language is fine.
7. If tool output is error/empty/unrelated, or describes a completely different paper, your preliminary verdict must be NOT_FOUND and academic verdict UNKNOWN.

Return plain text in this style:
PreliminaryVerdict: FOUND or NOT_FOUND
Evidence: <one concise sentence grounded in tool output>
MatchedFields: <what matched, e.g. title/authors/doi/journal/publisher/date-time, or none>
AcademicSource: ACADEMIC or NON_ACADEMIC or UNKNOWN
SourceType: <e.g. peer-reviewed journal, conference proceedings, preprint, blog post, news article, Wikipedia, unknown>`,
            prompt: `Call DOIMetadata for the DOI below, then judge whether the reference exists from tool output.

DOI to verify: ${reference.doi}

Paper metadata for later verification:
Title: ${reference.title}
Authors: ${reference.authors}
Year: ${reference.year ?? ''}
Journal: ${reference.journal}`,
        });

        const existence = await formatReferenceExistenceFromEvidence(
            reference,
            fetchedEvidence,
            selectedModel,
            ollamaClient
        );

        return {
            ...reference,
            existsOnWeb: existence.existsOnWeb,
            existenceNote: existence.existenceNote,
            isAcademicSource: existence.isAcademicSource,
            sourceType: existence.sourceType,
        };
    } catch {
        return {
            ...reference,
            existsOnWeb: null,
            existenceNote: '',
            isAcademicSource: null,
            sourceType: '',
        };
    }
}

export async function verifyReferenceExistenceByWebSearch(
    reference: ParsedReference,
    model?: string
): Promise<ParsedReference> {
    const llmSettings = getLlmSettings();
    const ollamaClient = createOllamaClient(llmSettings);
    const selectedModel = model?.trim() || llmSettings.model;

    try {
        // Step 1: Use LLM + jinaWebSearchTool to search for the paper and extract the first result URL
        const { text: searchResult } = await generateText({
            model: ollamaClient(selectedModel),
            tools: {
                webSearch: jinaWebSearchTool,
            },
            activeTools: ['webSearch'],
            toolChoice: 'required',
            stopWhen: stepCountIs(10),
            system: `You are a paper search assistant. Your job is to search for a specific academic paper and return the URL of the most relevant search result.

MANDATORY RULES:
1. You MUST call the webSearch tool with an appropriate search query constructed from the paper title.
2. From the search results, identify the most relevant result that matches the paper.
3. Title matching can be flexible: if a search result title differs from the target title due to translation between languages (e.g., Chinese to English and vice versa), abbreviations, subtitle variations, or minor formatting, it MUST still be considered a valid match.
4. CRITICAL: The returned URL MUST strictly be chosen from one of the explicit URLs returned by the webSearch tool. DO NOT invent, guess, or hallucinate URLs.
5. If the tool returns no useful matching URL, you MUST return "NO_RESULT", even if you think you know where the paper is.
6. Prefer URLs from academic sources (doi.org, arxiv.org, scholar.google.com, semanticscholar.org, etc.).

Return plain text in this format:
URL: <the best matching URL, or NO_RESULT>
DOI: <the DOI extracted from the URL if present, otherwise EMPTY>`,
            prompt: `Search for this paper and return the best matching URL and DOI.

Title: ${reference.title}
Authors: ${reference.authors ?? ''}
Year: ${reference.year ?? ''}
Journal: ${reference.journal ?? ''}`,
        });

        // Step 2: Extract URL and DOI from the LLM response
        const urlMatch = searchResult.match(/URL:\s*(\S+)/i);
        const doiMatch = searchResult.match(/DOI:\s*(\S+)/i);
        const foundUrl = urlMatch?.[1];
        let foundDoi = doiMatch?.[1];

        // Clean up foundDoi
        if (foundDoi && (foundDoi.toUpperCase() === 'EMPTY' || foundDoi === 'NO_RESULT' || foundDoi.toLowerCase() === 'none' || foundDoi.toLowerCase() === 'null')) {
            foundDoi = undefined;
        }

        if (!foundUrl || foundUrl === 'NO_RESULT') {
            return {
                ...reference,
                existsOnWeb: false,
                existenceNote: 'No matching result found via web search.',
                isAcademicSource: null,
                sourceType: 'unknown',
            };
        }

        // Step 3: Delegate to verifyReferenceExistenceByDoi or verifyReferenceExistenceByWebFetch
        const refWithUrl: ParsedReference = { 
            ...reference, 
            url: foundUrl,
            ...(foundDoi && { doi: foundDoi })
        };
        
        if (refWithUrl.doi) {
            return await verifyReferenceExistenceByDoi(refWithUrl, model);
        }
        return await verifyReferenceExistenceByWebFetch(refWithUrl, model);
    } catch {
        return {
            ...reference,
            existsOnWeb: null,
            existenceNote: '',
            isAcademicSource: null,
            sourceType: '',
        };
    }
}

export async function verifyReferencesInBackground(
    references: ParsedReference[],
    onItemVerified: (reference: ParsedReference) => void,
    model?: string
): Promise<void> {
    for (const reference of references) {
        if (reference.doi) {
            console.log(`For reference: ${reference.id}, verify by doi`);
            if (getDebugMode()) fetch(`http://localhost/${reference.id}doi`)
            const verifiedReference = await verifyReferenceExistenceByDoi(reference, model);
            onItemVerified(verifiedReference);
        } else if (reference.url) {
            console.log(`For reference: ${reference.id}, verify by url`);
            if (getDebugMode()) fetch(`http://localhost/${reference.id}url`)
            const verifiedReference = await verifyReferenceExistenceByWebFetch(reference, model);
            onItemVerified(verifiedReference);
        } else {
            console.log(`For reference: ${reference.id}, verify by web search`);
            if (getDebugMode()) fetch(`http://localhost/${reference.id}webSearch`)
            const verifiedReference = await verifyReferenceExistenceByWebSearch(reference, model);
            onItemVerified(verifiedReference);
        }
    }
}

/**
 * Extract full text from a PDF ArrayBuffer using MinerU Agent Lightweight API.
 */
export async function extractTextFromPDF(data: ArrayBuffer): Promise<string> {
    // 1. Create parse task
    const createRes = await fetch('https://mineru.net/api/v1/agent/parse/file', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            file_name: 'document.pdf',
            language: 'en'
        })
    });
    const createData = await createRes.json();
    if (createData.code !== 0) {
        throw new Error(`Failed to create MinerU parse task: ${createData.msg}`);
    }
    const { task_id, file_url } = createData.data;

    // 2. Upload file
    const uploadRes = await fetch(file_url, {
        method: 'PUT',
        body: data
    });
    if (!uploadRes.ok) {
        throw new Error(`Failed to upload file to MinerU OSS: ${uploadRes.statusText}`);
    }

    // 3. Poll for result
    while (true) {
        const pollRes = await fetch(`https://mineru.net/api/v1/agent/parse/${task_id}`);
        const pollData = await pollRes.json();
        
        if (pollData.code !== 0) {
            throw new Error(`Failed to poll MinerU task: ${pollData.msg}`);
        }
        
        const state = pollData.data.state;
        if (state === 'done') {
            const markdownUrl = pollData.data.markdown_url;
            const mdRes = await fetch(markdownUrl);
            const markdown = await mdRes.text();
            return markdown;
        } else if (state === 'failed') {
            throw new Error(`MinerU Parse task failed: ${pollData.data.err_msg}`);
        }
        
        // Wait 3 seconds before next poll
        await new Promise(resolve => setTimeout(resolve, 3000));
    }
}



