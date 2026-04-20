'use client';

import { use, useEffect, useState } from 'react';
import { getTask, getTaskFiles, updateTask, updateFile } from '@/lib/storage';
import type { Task, FileData } from '@/lib/model';
import { FileText, Download, PlayCircle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/button';
import { StatusChip } from '@/components/status-chip';
import { useRouter } from 'next/navigation';
import { formatDate, formatFileSize } from '@/lib/utils';
import { extractReferences, extractTextFromPDF, verifyReferencesInBackground } from '@/lib/pdfParser';

export default function TaskPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = use(params);
    const router = useRouter();
    const [task, setTask] = useState<Task | null>(null);
    const [files, setFiles] = useState<FileData[]>([]);
    const [loading, setLoading] = useState(true);
    const [analyzing, setAnalyzing] = useState(false);
    const [analyzedCount, setAnalyzedCount] = useState(0);

    useEffect(() => {
        loadTaskData();
    }, [slug]);

    const loadTaskData = async () => {
        try {
            const taskData = await getTask(slug);
            if (taskData) {
                setTask(taskData);
                const filesData = await getTaskFiles(slug);
                setFiles(filesData);
            }
        } catch (error) {
            console.error('Error loading task data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = (file: FileData) => {
        const blob = new Blob([file.data], { type: file.type });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleStartAnalysis = async () => {
        if (!task || analyzing) return;
        setAnalyzing(true);
        let currentAnalyzed = files.filter(f => f.analysisStatus === 'success').length;
        setAnalyzedCount(currentAnalyzed);

        try {
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                if (file.analysisStatus === 'success') continue;

                try {
                    const text = await extractTextFromPDF(file.data);
                    const parsed = await extractReferences(text);

                    // Verify references sequentially, collecting final results
                    const verifiedRefs = [...parsed];
                    await verifyReferencesInBackground(parsed, (verified) => {
                        const idx = verifiedRefs.findIndex(r => r.id === verified.id);
                        if (idx !== -1) verifiedRefs[idx] = verified;
                    });

                    const updatedFile = { ...file, analysisStatus: 'success' as const, references: verifiedRefs };
                    await updateFile(updatedFile);
                    
                    setFiles(prev => prev.map(f => f.id === file.id ? updatedFile : f));
                    currentAnalyzed++;
                    setAnalyzedCount(currentAnalyzed);
                } catch (err) {
                    console.error('Failed to analyze file:', file.name, err);
                    const updatedFile = { ...file, analysisStatus: 'failed' as const };
                    await updateFile(updatedFile);
                    setFiles(prev => prev.map(f => f.id === file.id ? updatedFile : f));
                }
            }

            const updated: Task = { ...task, analyzed: true };
            await updateTask(updated);
            setTask(updated);
        } catch (error) {
            console.error('Error updating task:', error);
        } finally {
            setAnalyzing(false);
        }
    };

    if (loading) {
        return (
            <div className="">
                <div className="text-md-on-surface-variant">Loading...</div>
            </div>
        );
    }

    if (!task) {
        return (
            <div className="">
                <h1 className="text-4xl font-normal mb-8">Task Not Found</h1>
                <p className="text-md-on-surface-variant">
                    The specified task could not be found.
                </p>
            </div>
        );
    }

    return (
        <div className="">
            <h1 className="text-4xl font-normal mb-4">
                {task.name}
            </h1>
            <div className="flex items-center justify-between mb-8">
                <p className="text-md-on-surface-variant">
                    Created at: {formatDate(task.createdAt)} | Number of files: {files.length}
                </p>
                <div className="flex items-center gap-3">
                    {task.analyzed && !files.some(f => f.analysisStatus === 'failed') ? (
                        <span className="flex items-center gap-1.5 text-sm text-md-tertiary font-medium">
                            <CheckCircle className="w-4 h-4" />
                            Analyzed
                        </span>
                    ) : (
                        <span className="flex items-center gap-1.5 text-sm text-md-on-surface-variant">
                            {analyzing ? `Analyzing ${analyzedCount}/${files.length}...` : 'Not fully analyzed yet'}
                        </span>
                    )}
                    {(!task.analyzed || files.some(f => f.analysisStatus === 'failed')) && (
                        <Button
                            variant="primary"
                            disabled={analyzing}
                            onClick={handleStartAnalysis}
                        >
                            <PlayCircle className="w-4 h-4" />
                            {analyzing ? 'Analyzing...' : 'Start Analysis'}
                        </Button>
                    )}
                </div>
            </div>

            {files.length === 0 ? (
                <p className="text-md-on-surface-variant">No files in this task.</p>
            ) : (
                <div className="space-y-4">
                    {files.map((file) => {
                        const bgColorClass = analyzing 
                            ? 'opacity-60 cursor-not-allowed' 
                            : 'hover:bg-md-surface-container-low cursor-pointer';

                        return (
                        <div
                            key={file.id}
                            className={`border border-md-outline-variant rounded-lg p-4 transition-colors ${bgColorClass}`}
                            onClick={() => {
                                if (!analyzing) {
                                    router.push(`/task/${slug}/file/${file.id}`);
                                }
                            }}
                        >
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3 flex-1">
                                    <FileText className="w-8 h-8 text-md-primary" />
                                    <div className="flex-1 min-w-0">
                                        <h3 className="font-medium truncate">
                                            {file.name}
                                        </h3>
                                        <p className="text-sm text-md-on-surface-variant">
                                            {formatFileSize(file.size)}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <StatusChip 
                                        label={file.analysisStatus === 'success' ? 'Analyzed' : file.analysisStatus === 'failed' ? 'Failed' : 'Pending'} 
                                        color={file.analysisStatus === 'success' ? 'success' : file.analysisStatus === 'failed' ? 'error' : 'gray'} 
                                    />
                                    {file.checked && <StatusChip label="Checked" color="success" />}
                                    {(() => {
                                        if (file.analysisStatus !== 'success' || !file.references) return null;
                                        const notFound = file.references.filter(r => r.existsOnWeb === false && r.fetchSuccess !== false).length;
                                        const nonAcademic = file.references.filter(r => r.existsOnWeb === true && r.isAcademicSource !== true).length;
                                        const fetchFailed = file.references.filter(r => r.fetchSuccess === false).length;
                                        return (
                                            <>
                                                {fetchFailed > 0 && <StatusChip label={`${fetchFailed} fetch failed`} color="warning" />}
                                                {notFound > 0 && <StatusChip label={`${notFound} not found`} color="error" />}
                                                {nonAcademic > 0 && <StatusChip label={`${nonAcademic} non-academic`} color="warning" />}
                                            </>
                                        );
                                    })()}
                                    <Button
                                        variant="primary"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDownload(file);
                                        }}
                                        className=""
                                    >
                                        <Download className="w-4 h-4" />
                                        Download
                                    </Button>
                                </div>
                            </div>
                        </div>
                        )}
                    )}
                </div>
            )}
        </div>
    );
}