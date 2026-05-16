'use client';

import { Button } from "@/components/button";
import { useRouter } from "next/navigation";
import { useRef, useState, useEffect, useCallback } from "react";
import { createTask, getAllTasks } from "@/lib/storage";
import type { Task } from "@/lib/model";
import { FolderOpen, Calendar, FileText, ArrowRight, RefreshCw } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { getLlmSettings } from "@/lib/settings";

interface ServiceStatus {
  name: string;
  latency: number | null; // ms, null = checking
  error: boolean;
}

async function pingService(url: string): Promise<{ latency: number; error: boolean }> {
  const start = performance.now();
  try {
    await fetch(url, { method: 'HEAD', mode: 'no-cors' });
    return { latency: Math.round(performance.now() - start), error: false };
  } catch {
    return { latency: Math.round(performance.now() - start), error: true };
  }
}

function getLatencyColor(latency: number | null, error: boolean): string {
  if (error) return 'bg-md-outline-variant';
  if (latency === null) return 'bg-md-outline-variant animate-pulse';
  if (latency < 300) return 'bg-md-tertiary';
  if (latency < 1000) return 'bg-amber-500';
  return 'bg-md-error';
}

function getLatencyText(latency: number | null, error: boolean): string {
  if (error) return 'Unreachable';
  if (latency === null) return 'Checking...';
  return `${latency} ms`;
}

export default function HomePage() {
  const router = useRouter();
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [latestTask, setLatestTask] = useState<Task | null>(null);
  const [services, setServices] = useState<ServiceStatus[]>([
    { name: 'LLM', latency: null, error: false },
    { name: 'Jina AI', latency: null, error: false },
    { name: 'Exa AI', latency: null, error: false },
  ]);

  const checkServices = useCallback(async () => {
    const llmSettings = getLlmSettings();

    setServices([
      { name: 'LLM', latency: null, error: false },
      { name: 'Jina AI', latency: null, error: false },
      { name: 'Exa AI', latency: null, error: false },
    ]);

    const targets = [
      { name: 'LLM', url: llmSettings.baseURL },
      { name: 'Jina AI', url: 'https://jina.ai' },
      { name: 'Exa AI', url: 'https://exa.ai' },
    ];

    for (const target of targets) {
      const result = await pingService(target.url);
      setServices(prev =>
        prev.map(s => s.name === target.name ? { ...s, latency: result.latency, error: result.error } : s)
      );
    }
  }, []);

  useEffect(() => {
    getAllTasks().then((tasks) => {
      if (tasks.length > 0) {
        const sorted = tasks.sort((a, b) => b.createdAt - a.createdAt);
        setLatestTask(sorted[0]);
      }
    });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    checkServices();
  }, [checkServices]);

  const handleAddTask = () => {
    // Trigger folder selection
    folderInputRef.current?.click();
  };

  const handleFolderSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsLoading(true);

    try {
      // Filter for PDF files
      const pdfFiles = Array.from(files).filter(
        file => file.type === 'application/pdf'
      );

      if (pdfFiles.length === 0) {
        alert('No PDF files found in the selected folder');
        setIsLoading(false);
        return;
      }

      // Use folder name as the task name
      const folderName = pdfFiles[0].webkitRelativePath.split('/')[0] || 'New Task';

      // Create task and store files
      const taskId = await createTask(folderName, pdfFiles);

      // Navigate to the task page
      router.push(`/task/${taskId}`);
    } catch (error) {
      console.error('Failed to create task:', error);
      alert('Failed to create task. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="">
      <h1 className="text-4xl font-normal mb-8">Paper Reference Evaluate System</h1>
      <Button 
        variant="primary" 
        onClick={handleAddTask}
        disabled={isLoading}
      >
        {isLoading ? 'Processing...' : '+ Add New Task'}
      </Button>
      
      {/* Hidden folder input */}
      <input
        ref={folderInputRef}
        type="file"
        webkitdirectory=""
        directory=""
        multiple
        accept=".pdf"
        style={{ display: 'none' }}
        onChange={handleFolderSelect}
      />

      {/* System Status */}
      <div className="mt-12">
        <div className="flex items-center gap-3 mb-4">
          <h2 className="text-xl font-medium text-md-on-surface-variant">System Status</h2>
          <button
            onClick={checkServices}
            className="p-1.5 rounded-lg hover:bg-md-surface-container-high transition-colors text-md-on-surface-variant"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
        <div className="flex gap-4">
          {services.map((service) => (
            <div
              key={service.name}
              className="flex items-center gap-3 border border-md-outline-variant rounded-lg px-5 py-3 min-w-[180px]"
            >
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${getLatencyColor(service.latency, service.error)}`} />
              <div className="flex flex-col">
                <span className="text-sm font-medium">{service.name}</span>
                <span className={`text-xs ${service.error ? 'text-red-400' : 'text-md-on-surface-variant'}`}>
                  {getLatencyText(service.latency, service.error)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Start */}
      {latestTask && (
        <div className="mt-12">
          <h2 className="text-xl font-medium mb-4 text-md-on-surface-variant">Quick Start</h2>
          <div
            className="border border-md-outline-variant rounded-lg p-6 hover:bg-md-surface-container-low cursor-pointer transition-colors"
            onClick={() => router.push(`/task/${latestTask.id}`)}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-start gap-4 flex-1 min-w-0">
                <FolderOpen className="w-8 h-8 text-md-primary mt-1 shrink-0" />
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-medium mb-1">{latestTask.name}</h3>
                  <div className="flex items-center gap-4 text-sm text-md-on-surface-variant">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      <span>{formatDate(latestTask.createdAt)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      <span>{latestTask.fileIds.length} files</span>
                    </div>
                  </div>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-md-on-surface-variant shrink-0 ml-4" />
            </div>
          </div>
        </div>
      )}

      <p className="mt-16 text-xs text-md-on-surface-variant/50 text-center">Pre-release version — for evaluation purposes only</p>
    </div>
  );
}
