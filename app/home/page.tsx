'use client';

import { Button } from "@/components/button";
import { useRouter } from "next/navigation";
import { useRef, useState, useEffect } from "react";
import { createTask, getAllTasks } from "@/lib/storage";
import type { Task } from "@/lib/model";
import { FolderOpen, Calendar, FileText, ArrowRight } from "lucide-react";
import { formatDate } from "@/lib/utils";

export default function HomePage() {
  const router = useRouter();
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [latestTask, setLatestTask] = useState<Task | null>(null);

  useEffect(() => {
    getAllTasks().then((tasks) => {
      if (tasks.length > 0) {
        const sorted = tasks.sort((a, b) => b.createdAt - a.createdAt);
        setLatestTask(sorted[0]);
      }
    });
  }, []);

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
    </div>
  );
}
