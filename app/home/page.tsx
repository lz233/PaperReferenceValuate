'use client';

import { Button } from "@/components/button";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { createTask } from "@/lib/storage";

export default function HomePage() {
  const router = useRouter();
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleAddTask = () => {
    // 触发文件夹选择
    folderInputRef.current?.click();
  };

  const handleFolderSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsLoading(true);

    try {
      // 过滤出 PDF 文件
      const pdfFiles = Array.from(files).filter(
        file => file.type === 'application/pdf'
      );

      if (pdfFiles.length === 0) {
        alert('所选文件夹中没有找到 PDF 文件');
        setIsLoading(false);
        return;
      }

      // 使用文件夹名称作为任务名称
      const folderName = pdfFiles[0].webkitRelativePath.split('/')[0] || '新任务';

      // 创建任务并存储文件
      const taskId = await createTask(folderName, pdfFiles);

      // 跳转到任务页面
      router.push(`/task/${taskId}`);
    } catch (error) {
      console.error('创建任务失败:', error);
      alert('创建任务失败，请重试');
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-6xl">
      <h1 className="text-4xl font-normal mb-8">Paper Reference Evaluate System</h1>
      <Button 
        variant="primary" 
        onClick={handleAddTask}
        disabled={isLoading}
      >
        {isLoading ? '处理中...' : '+ Add New Task'}
      </Button>
      
      {/* 隐藏的文件夹输入 */}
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
    </div>
  );
}
