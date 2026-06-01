import { z } from 'zod/v4';
import { toJSONSchema } from 'zod/v4/core';
import type { Message } from 'ollama/browser';
import { extractText } from 'unpdf';
import { PDFDocument } from 'pdf-lib';
import type { PDFPage } from 'pdf-lib';
import type { ParsedReference } from './model';
import { getDebugMode, getLlmSettings, getServiceProvider, getVerifyConcurrency } from './settings';
import { createOllamaClient, dispatchToolCall, executeDOIMetadata, executeWebFetch, getWebFetchToolName, getWebSearchToolSchema } from './llm';

const ReferenceSchema = z.array(
    z.object({
        id: z.number().describe('Sequential reference number'),
        authors: z.string().describe('Author names as they appear in the reference'),
        year: z.string().optional().describe('Publication year, or null if not found'),
        title: z.string().describe('Title of the referenced work'),
        journal: z.string().optional().describe('Journal, conference, or publisher name; empty string if not applicable'),
        doi: z.string().optional().describe('DOI if present, otherwise empty string.'),
        url: z.string().optional().describe('URL if present, otherwise empty string'),
        arxiv: z.string().optional().describe('arXiv ID if present, otherwise empty string. Must only be the ID, not the full URL.'),
    })
);

const ReferenceExistenceSchema = z.object({
    fetchSuccess: z.boolean().describe('Whether the data retrieval was successful. Set to false when the tool encountered a network error (connection failure, timeout, DNS failure), a server internal error (HTTP 5xx), or an access denied response (HTTP 403 Forbidden). HTTP 404 Not Found counts as fetchSuccess=true because the server confirmed the resource does not exist. In ALL other cases set to true.'),
    existsOnWeb: z.boolean().describe('Whether this SPECIFIC cited paper (matching the provided metadata) can be confirmed to exist on the web. Set to false if the retrieved page is a completely different paper. IMPORTANT: If fetchSuccess is false (due to API/network error), you MUST also set existsOnWeb to false.'),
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
    const response = await ollamaClient.chat({
        model: selectedModel,
        think: 'low',
        format: toJSONSchema(ReferenceExistenceSchema),
        messages: [
            {
                role: 'system',
                content: `You are an information formatter. Convert provided evidence into the target structured output.

Rules:
1. Set fetchSuccess=false when the evidence indicates a network error (connection failure, timeout, DNS failure), a server internal error (HTTP 5xx), or an access denied response (HTTP 403 Forbidden). HTTP 404 Not Found counts as fetchSuccess=true because the server confirmed the resource does not exist. In ALL other cases set fetchSuccess=true — even if the content is empty, unrelated, or describes a different paper, because the fetch itself succeeded.
2. If fetchSuccess=false, you MUST also set existsOnWeb=false (we cannot confirm existence when fetching failed).
3. Set existsOnWeb=true ONLY when evidence clearly confirms the SPECIFIC paper cited (matching title/authors). Do NOT set to true if the found page is a completely different paper.
4. Set existsOnWeb=false for error/empty/unrelated evidence, or if the evidence describes a different paper.
5. If the preliminary verdict from stage 1 does not explicitly state whether the paper exists on the web, you should infer it from the returned content — since stage 1 fetched data from the internet, any successfully retrieved content that matches the SPECIFIC paper metadata (title, authors, DOI, etc.) is strong evidence the paper exists on the web.
6. Title matching can be flexible: if the title differs due to translation between languages (e.g., Chinese to English and vice versa), abbreviations, subtitle variations, or formatting differences, it MUST still be considered a valid match. Do not reject translated titles.
7. existenceNote must be one concise sentence grounded in the evidence.
8. Set isAcademicSource=true if the reference comes from a peer-reviewed journal, academic conference, university press, preprint server (arXiv, bioRxiv, etc.), thesis/dissertation, or technical report from a research institution. Set isAcademicSource=false if it comes from a blog, news outlet, Wikipedia, social media, personal website, or other non-academic source.
9. sourceType should classify the source into one of: "peer-reviewed journal", "conference proceedings", "preprint (arXiv)", "book/monograph", "thesis/dissertation", "technical report", "blog post", "news article", "Wikipedia", "unknown". Use the most specific applicable category.
10. Only format; do not call tools.`,
            },
            {
                role: 'user',
                content: `Verification evidence (from stage 1):
${evidenceText || 'No tool evidence available.'}

Paper metadata:
Title: ${reference.title}
Authors: ${reference.authors}
Year: ${reference.year ?? ''}
Journal: ${reference.journal}
DOI: ${reference.doi}
arXiv: ${reference.arxiv}
URL: ${reference.url}`,
            },
        ],
    });

    const parsed = JSON.parse(response.message.content);
    return ReferenceExistenceSchema.parse(parsed);
}

function extractReferencesSection(text: string, firstOrLastSection: 'first' | 'last' = 'first'): string {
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

    const headingPattern = new RegExp(`(?:^|\\n)#*\\s*\\b(${markers.join('|')})\\b`, 'gi');
    let match: RegExpExecArray | null = null;

    if (firstOrLastSection === 'last') {
        let m: RegExpExecArray | null;
        while ((m = headingPattern.exec(lower)) !== null) {
            match = m;
        }
    } else {
        match = headingPattern.exec(lower);
    }

    if (!match) {
        const fallbackPattern = new RegExp(`\\b(${markers.join('|')})\\b`, 'gi');

        if (firstOrLastSection === 'last') {
            let m: RegExpExecArray | null;
            while ((m = fallbackPattern.exec(lower)) !== null) {
                match = m;
            }
        } else {
            match = fallbackPattern.exec(lower);
        }
    }

    if (!match) {
        return normalized;
    }

    let refText = normalized.slice(match.index);
    const refTextLower = refText.toLowerCase();

    const appendixMarkers = [
        'appendix',
        'appendices',
        'supplementary material',
        'supplementary data',
        'supplementary information'
    ];

    const appendixPattern = new RegExp(`\\n#+\\s*\\b(${appendixMarkers.join('|')})\\b`, 'i');
    let appendixMatch = appendixPattern.exec(refTextLower);

    if (!appendixMatch) {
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
    const selectedModel = model?.trim() || llmSettings.extractModel;
    const referencesText = extractReferencesSection(text, 'last');
    console.log('Extracted References Section Text: \n', referencesText);

    const response = await ollama.chat({
        model: selectedModel,
        format: toJSONSchema(ReferenceSchema),
        think: 'low',
        messages: [
            {
                role: 'system',
                content: `You are a precise academic reference parser. Extract EVERY reference entry from the "References" or "Bibliography" section of the following academic paper text.

CRITICAL OUTPUT RULES — you MUST follow all of them:
- You MUST output ALL references, even if there are hundreds. NEVER truncate, skip, abbreviate, or summarize the list.
- Do NOT write "..." or "and so on" or "remaining references omitted" or any similar shorthand. Every single entry must be fully extracted.
- If the list is long, keep going until every entry is processed. Completeness is more important than speed.
- Return only the structured JSON array. Do not include any other text outside the JSON.
- Do not invent entries that are not present in the text.
- If this article does not contain any citations, return an empty array []. Do not fabricate citations.

FORMATTING RULES:
- Do not enclose the entire title in quotation marks.
- The year should not be listed together with authors.

For each reference, extract:
- id: sequential integer starting from 1
- authors: all author names as written (e.g. "Smith, J., Doe, A.")
- year: publication year as a number (empty string if absent)
- title: full title of the work
- journal: journal name, conference name, or publisher (empty string if not available)
- doi: the DOI if present, do not include http or https links, just the DOI itself (empty string if not available). CRITICAL: If a URL contains a DOI (e.g., https://dl.acm.org/doi/10.1145/3428361.3428409), you MUST extract the DOI part (e.g., 10.1145/3428361.3428409) and put it in this doi field. If the DOI contains "arXiv", put it in the arxiv field instead and leave this empty.
- url: the URL if present, otherwise empty string, do not include DOI links in the URL field, only include if there is an explicit URL in the reference text (empty string if not available)
- arxiv: the arXiv ID if present, do not include http or https links, just the ID itself (e.g., "2103.00020"). If a suspected DOI contains "arXiv", put it here. (empty string if not available)`,
            },
            {
                role: 'user',
                content: referencesText,
            },
        ],
    });

    const output = ReferenceSchema.parse(JSON.parse(response.message.content));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return output.map((ref: any, i: number) => {
        let cleanDoi = (ref.doi ?? '').replace(/\s+/g, '');
        let cleanArxiv = (ref.arxiv ?? '').replace(/\s+/g, '');

        if (cleanDoi.toLowerCase().includes('arxiv')) {
            if (!cleanArxiv) {
                cleanArxiv = cleanDoi;
            }
            cleanDoi = '';
        }

        if (cleanArxiv) {
            cleanArxiv = cleanArxiv.replace(/^(?:https?:\/\/)?(?:arxiv\.org\/(?:abs|pdf)\/|arxiv[:\\/]?)(.*?)(?:\.pdf)?$/i, '$1');
        }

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
            fetchSuccess: null,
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
    const selectedModel = model?.trim() || llmSettings.analyzeModel;

    try {
        const provider = getServiceProvider();
        const fetchToolName = getWebFetchToolName(provider);
        const toolResult = await executeWebFetch(reference.url, provider);

        const messages: Message[] = [
            {
                role: 'system',
                content: `You are a paper existence verifier. In this step, you must make a preliminary existence judgment strictly from the tool result provided.

MANDATORY RULES — you must follow all of them without exception:
1. You MUST decide whether the SPECIFIC reference likely exists based only on the fetched output. If the output describes a completely different paper, your verdict must be NOT_FOUND.
2. You MUST also judge whether the source is a serious academic venue (peer-reviewed journal, conference, preprint server, university press, etc.) or a non-academic source (blog, news, Wikipedia, personal website, etc.).
3. Include: (a) a one-line preliminary existence verdict, (b) concise supporting evidence, and (c) an academic source verdict.
4. Title matching can be flexible: if the title on the fetched page differs from the reference title due to translation between languages (e.g., Chinese to English or vice versa), abbreviations, subtitle variations, or formatting, it MUST still be considered a valid match (FOUND). Do not reject for translation differences.
5. Do not output JSON in this step; natural language is fine.
6. If tool output is error/empty/unrelated, or describes a completely different paper, your preliminary verdict must be NOT_FOUND and academic verdict UNKNOWN.

Return plain text in this style:
PreliminaryVerdict: FOUND or NOT_FOUND
Evidence: <one concise sentence grounded in tool output>
MatchedFields: <what matched, e.g. title/authors/doi/journal, or none>
AcademicSource: ACADEMIC or NON_ACADEMIC or UNKNOWN
SourceType: <e.g. peer-reviewed journal, conference proceedings, preprint, blog post, news article, Wikipedia, unknown>`,
            },
            {
                role: 'user',
                content: `Call webFetch on the URL below, then judge whether the reference exists from tool output. You MUST return the result in the designed format.

URL to fetch: ${reference.url}

Paper metadata for later verification:
Title: ${reference.title}
Authors: ${reference.authors}
Year: ${reference.year ?? ''}
Journal: ${reference.journal}`,
            },
            {
                role: 'assistant',
                content: '',
                tool_calls: [{ function: { name: fetchToolName, arguments: { url: reference.url } } }]
            },
            {
                role: 'tool',
                tool_name: fetchToolName,
                content: toolResult
            }
        ];

        const finalResponse = await ollamaClient.chat({ model: selectedModel, think: 'low', messages });
        const fetchedEvidence = finalResponse.message.content;

        const existence = await formatReferenceExistenceFromEvidence(
            reference, fetchedEvidence, selectedModel, ollamaClient
        );
        return {
            ...reference,
            fetchSuccess: existence.fetchSuccess,
            existsOnWeb: existence.existsOnWeb,
            existenceNote: existence.existenceNote,
            isAcademicSource: existence.isAcademicSource,
            sourceType: existence.sourceType,
        };
    } catch {
        return { ...reference, fetchSuccess: false, existsOnWeb: false, existenceNote: 'Failed due to network or API error.', isAcademicSource: null, sourceType: '' };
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
    const selectedModel = model?.trim() || llmSettings.analyzeModel;

    try {
        const toolResult = await executeDOIMetadata(reference.doi);

        const messages: Message[] = [
            {
                role: 'system',
                content: `You are a paper existence verifier. In this step, you must make a preliminary existence judgment strictly from the provided DOIMetadata tool result.

MANDATORY RULES — you must follow all of them without exception:
1. You MUST decide whether the SPECIFIC reference likely exists based only on DOIMetadata output. If the output describes a completely different paper, your verdict must be NOT_FOUND.
2. You MUST also judge whether the source is a serious academic venue (peer-reviewed journal, conference, preprint server, university press, etc.) or a non-academic source (blog, news, Wikipedia, personal website, etc.).
3. Include: (a) a one-line preliminary existence verdict, (b) concise supporting metadata evidence, and (c) an academic source verdict.
4. Title matching can be flexible: if the metadata title differs from the reference title due to translation between languages (e.g., Chinese to English or vice versa), abbreviations, subtitle variations, or formatting, it MUST still be considered a valid match (FOUND). Do not reject for translation differences.
5. Do not output JSON in this step; natural language is fine.
6. If tool output is error/empty/unrelated, or describes a completely different paper, your preliminary verdict must be NOT_FOUND and academic verdict UNKNOWN.

Return plain text in this style:
PreliminaryVerdict: FOUND or NOT_FOUND
Evidence: <one concise sentence grounded in tool output>
MatchedFields: <what matched, e.g. title/authors/doi/journal/publisher/date-time, or none>
AcademicSource: ACADEMIC or NON_ACADEMIC or UNKNOWN
SourceType: <e.g. peer-reviewed journal, conference proceedings, preprint, blog post, news article, Wikipedia, unknown>`,
            },
            {
                role: 'user',
                content: `Call DOIMetadata for the DOI below, then judge whether the reference exists from tool output.

DOI to verify: ${reference.doi}

Paper metadata for later verification:
Title: ${reference.title}
Authors: ${reference.authors}
Year: ${reference.year ?? ''}
Journal: ${reference.journal}`,
            },
            {
                role: 'assistant',
                content: '',
                tool_calls: [{ function: { name: 'DOIMetadata', arguments: { doi: reference.doi } } }]
            },
            {
                role: 'tool',
                tool_name: 'DOIMetadata',
                content: toolResult
            }
        ];

        const finalResponse = await ollamaClient.chat({ model: selectedModel, think: 'low', messages });
        const fetchedEvidence = finalResponse.message.content;

        const existence = await formatReferenceExistenceFromEvidence(
            reference, fetchedEvidence, selectedModel, ollamaClient
        );
        return {
            ...reference,
            fetchSuccess: existence.fetchSuccess,
            existsOnWeb: existence.existsOnWeb,
            existenceNote: existence.existenceNote,
            isAcademicSource: existence.isAcademicSource,
            sourceType: existence.sourceType,
        };
    } catch {
        return { ...reference, fetchSuccess: false, existsOnWeb: false, existenceNote: 'Failed due to network or API error.', isAcademicSource: null, sourceType: '' };
    }
}

export async function verifyReferenceExistenceByWebSearch(
    reference: ParsedReference,
    model?: string
): Promise<ParsedReference> {
    const llmSettings = getLlmSettings();
    const ollamaClient = createOllamaClient(llmSettings);
    const selectedModel = model?.trim() || llmSettings.analyzeModel;

    try {
        const messages: Message[] = [
            {
                role: 'system',
                content: `You are a paper search assistant. Your SOLE job is to call webSearch EXACTLY ONCE and then return the best matching URL.

MANDATORY RULES:
1. You MUST call the webSearch tool EXACTLY ONCE. After receiving search results, IMMEDIATELY return your answer. NEVER call any tool a second time. NEVER request additional searches.
2. Construct your search query from the paper title. Do NOT enclose the search keywords in quotes.
3. From the search results, identify the most relevant result that matches the paper.
4. Title matching can be flexible: if a search result title differs from the target title due to translation between languages (e.g., Chinese to English and vice versa), abbreviations, subtitle variations, or minor formatting, it MUST still be considered a valid match.
5. CRITICAL: The returned URL MUST strictly be chosen from one of the explicit URLs returned by the webSearch tool. DO NOT invent, guess, or hallucinate URLs.
6. If the tool returns no useful matching URL, you MUST return "NO_RESULT", even if you think you know where the paper is.
7. Prefer URLs from academic sources (doi.org, arxiv.org, scholar.google.com, semanticscholar.org, etc.).
8. The DOI MUST be extracted directly from the returned URL. If the URL does not clearly contain a DOI, then DOI must be EMPTY. DO NOT invent, guess, or search for the DOI elsewhere.
9. After the single webSearch call, you have all the information you need. Do NOT attempt any further tool calls, confirmations, or follow-up searches.

Return plain text in this format:
URL: <the best matching URL, or NO_RESULT>
DOI: <the DOI extracted from the URL if present, otherwise EMPTY>`,
            },
            {
                role: 'user',
                content: `Search for this paper and return the best matching URL and DOI.

Title: ${reference.title}
Authors: ${reference.authors ?? ''}
Year: ${reference.year ?? ''}
Journal: ${reference.journal ?? ''}`,
            },
        ];

        // Step 1: Call with tools
        const response = await ollamaClient.chat({
            model: selectedModel,
            messages,
            tools: [getWebSearchToolSchema()],
        });

        messages.push(response.message);

        // Step 2: Execute ONLY the first tool call (ignore any extras to prevent multiple searches)
        if (response.message.tool_calls?.length) {
            const firstCall = response.message.tool_calls[0];
            const result = await dispatchToolCall(
                firstCall.function.name,
                firstCall.function.arguments as Record<string, string>,
            );
            messages.push({ role: 'tool', tool_name: firstCall.function.name, content: result });
        }

        // Step 3: Get final response WITHOUT tools; retry up to 3 times if LLM still returns tool_calls
        let searchResult = '';
        for (let attempt = 0; attempt < 3; attempt++) {
            const finalResponse = await ollamaClient.chat({ model: selectedModel, think: 'low', messages });
            if (!finalResponse.message.tool_calls?.length) {
                searchResult = finalResponse.message.content;
                break;
            }
            // LLM tried to call tools again — discard and retry
        }

        const urlMatch = searchResult.match(/URL:\s*(\S+)/i);
        const doiMatch = searchResult.match(/DOI:\s*(\S+)/i);
        const foundUrl = urlMatch?.[1];
        let foundDoi = doiMatch?.[1];

        if (foundDoi && (foundDoi.toUpperCase() === 'EMPTY' || foundDoi === 'NO_RESULT' || foundDoi.toLowerCase() === 'none' || foundDoi.toLowerCase() === 'null')) {
            foundDoi = undefined;
        }

        if (!foundUrl || foundUrl === 'NO_RESULT') {
            return {
                ...reference,
                fetchSuccess: true,
                existsOnWeb: false,
                existenceNote: 'No matching result found via web search.',
                isAcademicSource: null,
                sourceType: 'unknown',
            };
        }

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
        return { ...reference, fetchSuccess: false, existsOnWeb: false, existenceNote: 'Failed due to network or API error.', isAcademicSource: null, sourceType: '' };
    }
}

export async function verifyReferencesInBackground(
    references: ParsedReference[],
    onItemVerified: (reference: ParsedReference) => void,
    model?: string
): Promise<void> {
    const concurrency = getVerifyConcurrency();
    const executing = new Set<Promise<void>>();

    for (const reference of references) {
        const verifyPromise = (async () => {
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
        })();

        executing.add(verifyPromise);
        verifyPromise.finally(() => executing.delete(verifyPromise));

        if (executing.size >= concurrency) {
            await Promise.race(executing);
        }
    }

    await Promise.all(executing);
}

/**
 * Extract full text from a PDF ArrayBuffer using MinerU Agent Lightweight API.
 */
export async function extractTextFromPDF(data: ArrayBuffer): Promise<string> {
    const pdfDoc = await PDFDocument.load(data);
    const pdfTotalPages = pdfDoc.getPageCount();
    // The cropped PDF is only used for the API upload — it is NOT saved locally.
    let payloadData: ArrayBuffer | Uint8Array = data;

    if (pdfTotalPages > 20) {
        // 1. Locally parse pdf to find the reference section start page
        const { totalPages, text: pagesText } = await extractText(data, { mergePages: false });
        let refStartPage = 0;

        for (let i = 0; i < totalPages; i++) {
            const pageText = pagesText[i];
            if (!pageText) continue;

            const normalized = pageText.replace(/\r\n/g, '\n');
            const refText = extractReferencesSection(pageText, 'first');

            // If extractReferencesSection returns something different from the normalized input, 
            // it means it found the references marker and sliced it.
            if (refText !== normalized) {
                refStartPage = i;
                console.log(`References section found starting on page ${i + 1}`);
                break;
            }
        }

        // 2. Crop the PDF from refStartPage to min(refStartPage + 20, totalPages)
        //    This cropped copy is only for the MinerU API upload and will not be persisted.
        const endPage = Math.min(refStartPage + 20, pdfTotalPages);

        console.log(`Cropping PDF from page ${refStartPage + 1} to ${endPage} (upload only, not saved locally)`);
        const newPdf = await PDFDocument.create();
        const pageIndices = Array.from({ length: endPage - refStartPage }, (_, i) => refStartPage + i);
        const copiedPages = await newPdf.copyPages(pdfDoc, pageIndices);
        copiedPages.forEach((page: PDFPage) => newPdf.addPage(page));

        payloadData = await newPdf.save();
    } else {
        console.log(`PDF has ${pdfTotalPages} pages (<= 20), skipping local crop.`);
    }

    // 3. Send payloadData to MinerU
    const createRes = await fetch('https://mineru.net/api/v1/agent/parse/file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file_name: 'document.pdf', language: 'en' })
    });
    const createData = await createRes.json();
    if (createData.code !== 0) {
        throw new Error(`Failed to create MinerU parse task: ${createData.msg}`);
    }
    const { task_id, file_url } = createData.data;

    const uploadRes = await fetch(file_url, { method: 'PUT', body: payloadData as unknown as BodyInit });
    // Release the (potentially large) cropped PDF from memory after upload
    payloadData = null!;
    if (!uploadRes.ok) {
        throw new Error(`Failed to upload file to MinerU OSS: ${uploadRes.statusText}`);
    }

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
            return await mdRes.text();
        } else if (state === 'failed') {
            throw new Error(`MinerU Parse task failed: ${pollData.data.err_msg}`);
        }

        await new Promise(resolve => setTimeout(resolve, 3000));
    }
}
