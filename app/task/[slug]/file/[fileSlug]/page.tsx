'use client';

import { use, useEffect, useRef, useState } from 'react';
import { getFileById, getTask, updateFile } from '@/lib/storage';
import type { FileData, Task, ParsedReference } from '@/lib/model';
import { ArrowLeft, CheckCircle, Download, FileText, Loader2, ScanSearch } from 'lucide-react';
import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { EditableStatusChip } from '@/components/editable-status-chip';
import { MultiProgressBar } from '@/components/multi-progress-bar';
import { SelectableStatusChip } from '@/components/selectable-status-chip';
import { StatusChip } from '@/components/status-chip';
import { useRouter } from 'next/navigation';
import { formatFileSize } from '@/lib/utils';
import { extractReferences, extractTextFromPDF, verifyReferencesInBackground } from '@/lib/pdfParser';
import { getShowFoundComments } from '@/lib/settings';
import { useTranslation } from '@/lib/i18n';

export default function FilePage({
    params
}: {
    params: Promise<{ slug: string; fileSlug: string }>
}) {
    const { slug: taskId, fileSlug: fileId } = use(params);
    const { t } = useTranslation();
    const router = useRouter();

    const [file, setFile] = useState<FileData | null>(null);
    const [task, setTask] = useState<Task | null>(null);
    const [loading, setLoading] = useState(true);
    const [pdfUrl, setPdfUrl] = useState('');
    const [references, setReferences] = useState<ParsedReference[]>([]);
    const [extracting, setExtracting] = useState(false);
    const [extractError, setExtractError] = useState<string | null>(null);
    const [verifyingIds, setVerifyingIds] = useState<number[]>([]);
    const [showNotFoundOnly, setShowNotFoundOnly] = useState(false);
    const [showNonAcademicOnly, setShowNonAcademicOnly] = useState(false);
    const unmountedRef = useRef(false);

    // Load file & task metadata only — no analysis
    useEffect(() => {
        unmountedRef.current = false;
        let blobUrl: string | null = null;

        (async () => {
            try {
                const [taskData, fileData] = await Promise.all([
                    getTask(taskId),
                    getFileById(fileId),
                ]);
                if (unmountedRef.current) return;

                setTask(taskData);
                if (fileData) {
                    setFile(fileData);
                    blobUrl = URL.createObjectURL(new Blob([fileData.data], { type: fileData.type }));
                    setPdfUrl(blobUrl);

                    if (fileData.references) {
                        setReferences(fileData.references);
                    }
                }
            } catch (error) {
                console.error('Error loading file data:', error);
            } finally {
                if (!unmountedRef.current) setLoading(false);
            }
        })();

        return () => {
            unmountedRef.current = true;
            if (blobUrl) URL.revokeObjectURL(blobUrl);
        };
    }, [taskId, fileId]);

    const handleAnalyze = async () => {
        if (!file || extracting) return;
        setExtracting(true);
        setExtractError(null);

        try {
            const text = await extractTextFromPDF(file.data);
            const parsed = await extractReferences(text);

            if (unmountedRef.current) return;
            setReferences(parsed);

            // Mark all as verifying
            setVerifyingIds(parsed.map(r => r.id));

            const verifiedRefs = [...parsed];
            await verifyReferencesInBackground(parsed, (verified) => {
                const idx = verifiedRefs.findIndex(r => r.id === verified.id);
                if (idx !== -1) verifiedRefs[idx] = verified;

                if (unmountedRef.current) return;
                setReferences((prev) =>
                    prev.map((r) => (r.id === verified.id ? verified : r))
                );
                setVerifyingIds((prev) => prev.filter((id) => id !== verified.id));
            });

            // Persist only after all verifications complete
            if (!unmountedRef.current) {
                const updated: FileData = { ...file, analysisStatus: 'success', references: verifiedRefs };
                setFile(updated);
                void updateFile(updated);
            }
        } catch (err) {
            if (!unmountedRef.current) {
                console.error('Analysis failed:', err);
                setExtractError(t('file.analyzeFailed'));
            }
        } finally {
            if (!unmountedRef.current) setExtracting(false);
        }
    };

    const handleDownload = () => {
        if (!file) return;
        const url = URL.createObjectURL(new Blob([file.data], { type: file.type }));
        const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    const handleToggleChecked = async () => {
        if (!file) return;
        const updated: FileData = { ...file, checked: !file.checked };
        setFile(updated);
        void updateFile(updated);
    };

    const handleUpdateReference = (updatedRef: ParsedReference) => {
        if (!file) return;
        const newRefs = references.map(r => r.id === updatedRef.id ? updatedRef : r);
        setReferences(newRefs);
        const updatedFile: FileData = { ...file, references: newRefs };
        setFile(updatedFile);
        void updateFile(updatedFile);
    };

    const getReferenceLink = (ref: ParsedReference): string | null => {
        if (ref.doi?.trim()) {
            return `https://doi.org/${ref.doi.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')}`;
        }
        if (ref.arxiv?.trim()) return `https://arxiv.org/abs/${ref.arxiv.trim()}`;
        if (ref.url?.trim()) {
            const u = ref.url.trim();
            return /^https?:\/\//i.test(u) ? u : `https://${u}`;
        }
        return null;
    };

    // ── Render ────────────────────────────────────────────────────────────────
    if (loading) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="text-md-on-surface-variant">{t('common.loading')}</div>
            </div>
        );
    }

    if (!file || !task) {
        return (
            <div className="h-full flex items-center justify-center">
                <div className="text-center">
                    <h1 className="text-2xl font-normal mb-4">{t('file.notFound')}</h1>
                    <p className="text-md-on-surface-variant mb-6">
                        {t('file.notFoundDesc')}
                    </p>
                    <Button variant="secondary" onClick={() => router.push(`/task/${taskId}`)}>
                        {t('file.goBack')}
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex gap-4">
            {/* PDF preview (70%) */}
            <div className="flex-7 bg-md-surface-dim rounded-lg overflow-hidden flex flex-col">
                {pdfUrl ? (
                    <iframe src={pdfUrl} className="w-full h-full border-0" title={file.name} />
                ) : (
                    <div className="flex items-center justify-center h-full">
                        <p className="text-md-on-surface-variant">{t('file.loadingPdf')}</p>
                    </div>
                )}
            </div>

            {/* Side panel (30%) */}
            <div className="flex-3 flex flex-col gap-4 overflow-y-auto pr-2">
                <Button
                    variant="primary"
                    onClick={() => router.push(`/task/${taskId}`)}
                    className="flex items-center gap-2 w-full justify-center"
                >
                    <ArrowLeft className="w-4 h-4" />
                    {t('file.backToTask')}
                </Button>

                {/* Task info */}
                <div className="bg-md-surface-container rounded-lg p-4">
                    <p className="text-sm text-md-on-surface-variant mb-1">{t('file.task')}</p>
                    <h2 className="font-medium">{task.name}</h2>
                </div>

                {/* File info */}
                <div className="bg-md-surface-container rounded-lg p-6 flex flex-col gap-4">
                    <div className="flex items-center gap-3">
                        <FileText className="w-8 h-8 text-md-primary" />
                        <h2 className="text-xl font-medium truncate">{file.name}</h2>
                    </div>

                    <div className="space-y-3 text-sm">
                        <div>
                            <p className="text-md-on-surface-variant mb-1">{t('file.fileSize')}</p>
                            <p className="font-medium">{formatFileSize(file.size)}</p>
                        </div>
                        <div>
                            <p className="text-md-on-surface-variant mb-1">{t('file.fileType')}</p>
                            <p className="font-medium">{file.type}</p>
                        </div>
                    </div>

                    <Button
                        variant="primary"
                        onClick={handleDownload}
                        className="flex items-center gap-2 w-full justify-center mt-2"
                    >
                        <Download className="w-4 h-4" />
                        {t('common.download')}
                    </Button>
                    {!extracting && (
                        <Button variant="primary" onClick={handleAnalyze} className="w-full flex items-center gap-2 justify-center">
                            <ScanSearch className="w-4 h-4" />
                            {references.length > 0 ? t('file.reAnalyze') : t('file.analyze')}
                        </Button>
                    )}
                    <Button
                        variant={file.checked ? 'secondary' : 'primary'}
                        onClick={handleToggleChecked}
                        className="w-full flex items-center gap-2 justify-center"
                    >
                        <CheckCircle className="w-4 h-4" />
                        {file.checked ? t('file.checked') : t('file.markChecked')}
                    </Button>
                </div>

                {/* References */}
                <div className="bg-md-surface-container rounded-lg p-6 flex flex-col gap-4">
                    <h3 className="font-medium">{t('file.referencedPapers')}</h3>

                    {references.length > 0 && (
                        <div className="flex flex-col gap-1.5 mt-1 mb-2">
                            <div className="flex items-center justify-end text-xs text-md-on-surface-variant">
                                <span>
                                    {references.filter(r => r.existsOnWeb && r.isAcademicSource === true).length} {t('file.valid')} •{' '}
                                    {references.filter(r => r.existsOnWeb && r.isAcademicSource !== true).length} {t('file.nonAcademic')} •{' '}
                                    {references.filter(r => r.existsOnWeb === false && r.fetchSuccess !== false).length} {t('file.notFoundLabel')} •{' '}
                                    {references.filter(r => r.fetchSuccess === false).length} {t('file.fetchFailed')}
                                </span>
                            </div>
                            <MultiProgressBar
                                colors={['green', 'primary', 'red', 'gray', 'gray']}
                                counts={[
                                    references.filter(r => r.existsOnWeb && r.isAcademicSource === true).length,
                                    references.filter(r => r.existsOnWeb && r.isAcademicSource !== true).length,
                                    references.filter(r => r.existsOnWeb === false && r.fetchSuccess !== false).length,
                                    references.filter(r => r.fetchSuccess === false).length,
                                    references.filter(r => r.existsOnWeb === undefined || r.existsOnWeb === null).length,
                                ]}
                            />
                        </div>
                    )}

                    {extracting ? (
                        <div className="flex items-center gap-2 text-sm text-md-on-surface-variant">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            {t('file.analyzingPaper')}
                        </div>
                    ) : extractError ? (
                        <p className="text-sm text-md-error">{extractError}</p>
                    ) : references.length === 0 ? (
                        <p className="text-sm text-md-on-surface-variant">
                            {t('file.noReferences')}
                        </p>
                    ) : (
                        <div className="space-y-4">
                            <div className="flex flex-col gap-3 p-3 bg-md-surface-container-high rounded-lg">
                                <Checkbox
                                    label={t('file.onlyNotFound')}
                                    checked={showNotFoundOnly}
                                    onChange={() => { setShowNotFoundOnly(!showNotFoundOnly); setShowNonAcademicOnly(false); }}
                                />
                                <Checkbox
                                    label={t('file.onlyNonAcademic')}
                                    checked={showNonAcademicOnly}
                                    onChange={() => { setShowNonAcademicOnly(!showNonAcademicOnly); setShowNotFoundOnly(false); }}
                                />
                            </div>
                            <div className="space-y-3">
                                {references.filter(ref => {
                                    if (showNotFoundOnly && (ref.existsOnWeb === true && ref.fetchSuccess === true)) return false;
                                    if (showNonAcademicOnly && (ref.existsOnWeb === false || ref.isAcademicSource === true)) return false;
                                    return true;
                                }).map((ref) => {
                                    const link = getReferenceLink(ref);
                                    const isVerifying = verifyingIds.includes(ref.id);
                                    return (
                                        <div
                                            key={ref.id}
                                            className="border border-md-outline-variant rounded-lg p-3 transition-colors"
                                        >
                                            <div className="flex items-start gap-2 mb-1">
                                                <span className="text-xs font-mono text-md-on-surface-variant shrink-0">[{ref.id}]</span>
                                                <h4 className="text-sm font-medium flex-1">{ref.title}</h4>
                                            </div>
                                            {ref.authors && (
                                                <p className="text-xs text-md-on-surface-variant line-clamp-1 ml-6">{ref.authors}</p>
                                            )}
                                            <div className="flex items-center gap-2 ml-6 mt-0.5">
                                                {ref.journal && (
                                                    <p className="text-xs text-md-on-surface-variant italic line-clamp-1 flex-1">{ref.journal}</p>
                                                )}
                                                {ref.year && (
                                                    <p className="text-xs text-md-on-surface-variant shrink-0">{ref.year}</p>
                                                )}
                                            </div>
                                            {(ref.doi || ref.arxiv || ref.url) && (
                                                <div className="ml-6 mt-1 space-y-0.5">
                                                    {ref.doi && <p className="text-xs text-md-on-surface-variant break-all">DOI: <a href={`https://doi.org/${ref.doi.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, '')}`} target="_blank" rel="noopener noreferrer" className="text-md-primary underline hover:opacity-80" onClick={e => e.stopPropagation()}>{ref.doi}</a></p>}
                                                    {ref.arxiv && <p className="text-xs text-md-on-surface-variant break-all">arXiv: <a href={`https://arxiv.org/abs/${ref.arxiv.trim()}`} target="_blank" rel="noopener noreferrer" className="text-md-primary underline hover:opacity-80" onClick={e => e.stopPropagation()}>{ref.arxiv}</a></p>}
                                                    {ref.url && <p className="text-xs break-all"><a href={/^https?:\/\//i.test(ref.url.trim()) ? ref.url.trim() : `https://${ref.url.trim()}`} target="_blank" rel="noopener noreferrer" className="text-md-primary underline hover:opacity-80" onClick={e => e.stopPropagation()}>{ref.url}</a></p>}
                                                </div>
                                            )}
                                            {isVerifying && (
                                                <p className="text-xs text-md-on-surface-variant ml-6 mt-1">{t('file.verifying')}</p>
                                            )}
                                            {!isVerifying && ref.existsOnWeb !== undefined && ref.existsOnWeb !== null && (
                                                <div className="ml-6 mt-2 flex flex-wrap gap-2">
                                                    {ref.fetchSuccess === false ? (
                                                        <SelectableStatusChip
                                                            value={false}
                                                            options={[
                                                                { label: t('file.fetchFailed'), value: false, color: 'warning' },
                                                                { label: t('file.fetchSuccess'), value: true, color: 'success' }
                                                            ]}
                                                            onChange={(newVal) => handleUpdateReference({ ...ref, fetchSuccess: newVal })}
                                                        />
                                                    ) : (
                                                        <>
                                                            <SelectableStatusChip
                                                                value={ref.existsOnWeb === true}
                                                                options={[
                                                                    { label: t('file.existsOnWeb'), value: true, color: 'success' },
                                                                    { label: t('file.notFoundOnWeb'), value: false, color: 'error' }
                                                                ]}
                                                                onChange={(newVal) => handleUpdateReference({ ...ref, existsOnWeb: newVal })}
                                                            />
                                                            {ref.existsOnWeb && (
                                                                <>
                                                                    <SelectableStatusChip
                                                                        value={ref.isAcademicSource === true}
                                                                        options={[
                                                                            { label: t('file.academic'), value: true, color: 'success' },
                                                                            { label: t('file.nonAcademic'), value: false, color: 'warning' }
                                                                        ]}
                                                                        onChange={(newVal) => handleUpdateReference({ ...ref, isAcademicSource: newVal })}
                                                                    />
                                                                    {ref.sourceType && (
                                                                        <EditableStatusChip
                                                                            value={ref.sourceType}
                                                                            color={ref.isAcademicSource === true ? 'success' : 'warning'}
                                                                            onChange={(newVal) => handleUpdateReference({ ...ref, sourceType: newVal })}
                                                                        />
                                                                    )}
                                                                </>
                                                            )}
                                                        </>)
                                                    }
                                                </div>
                                            )}
                                            {ref.existenceNote && (ref.existsOnWeb !== true || getShowFoundComments()) && (
                                                <div className="ml-6 mt-2 mb-1">
                                                    <EditableStatusChip
                                                        value={ref.existenceNote}
                                                        color="gray"
                                                        allowWrap={true}
                                                        onChange={(newVal) => handleUpdateReference({ ...ref, existenceNote: newVal })}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                                {references.filter(ref => {
                                    if (showNotFoundOnly && ref.existsOnWeb !== false) return false;
                                    if (showNonAcademicOnly && ref.isAcademicSource === true) return false;
                                    return true;
                                }).length === 0 && (
                                        <p className="text-sm text-md-on-surface-variant text-center py-4">
                                            {t('file.noMatchFilters')}
                                        </p>
                                    )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
