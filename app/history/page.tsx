'use client';

import { useEffect, useState } from 'react';
import { getTaskFiles, getAllTasks, deleteTask } from '@/lib/storage';
import type { Task } from '@/lib/model';
import { FolderOpen, FileText, Calendar, Trash2, CheckCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/button';
import { Checkbox } from '@/components/checkbox';
import { formatDate } from '@/lib/utils';
import { useTranslation } from '@/lib/i18n';

interface HistoryTask extends Task {
  hasFailures?: boolean;
}

export default function HistoryPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [tasks, setTasks] = useState<HistoryTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [managing, setManaging] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadTasks();
  }, []);

  const loadTasks = async () => {
    try {
      const allTasks = await getAllTasks();
      // 按创建时间倒序排列（最新的在前）
      const sortedTasks = allTasks.sort((a, b) => b.createdAt - a.createdAt);

      const augmentedTasks = await Promise.all(
          sortedTasks.map(async (task) => {
              const files = await getTaskFiles(task.id);
              return {
                  ...task,
                  hasFailures: files.some(f => f.analysisStatus === 'failed')
              };
          })
      );

      setTasks(augmentedTasks);
    } catch (error) {
      console.error('Error loading tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTaskClick = (taskId: string) => {
    if (managing) return;
    router.push(`/task/${taskId}`);
  };

  const toggleManaging = () => {
    setManaging((v) => !v);
    setSelected(new Set());
  };

  const toggleSelect = (taskId: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const isAllSelected = tasks.length > 0 && selected.size === tasks.length;

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(tasks.map((t) => t.id)));
    }
  };

  const handleDeleteSelected = async () => {
    if (selected.size === 0) return;
    setDeleting(true);
    try {
      for (const id of selected) {
        await deleteTask(id);
      }
      setSelected(new Set());
      await loadTasks();
    } catch (error) {
      console.error('Error deleting tasks:', error);
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteSingle = async (e: React.MouseEvent, taskId: string) => {
    e.stopPropagation();
    setDeleting(true);
    try {
      await deleteTask(taskId);
      await loadTasks();
    } catch (error) {
      console.error('Error deleting task:', error);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="">
        <h1 className="text-4xl font-normal mb-8">{t('history.title')}</h1>
        <div className="text-md-on-surface-variant">{t('common.loading')}</div>
      </div>
    );
  }

  return (
    <div className="">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-4xl font-normal">{t('history.title')}</h1>
        {tasks.length > 0 && (
          <div className="flex items-center gap-3">
            {managing && (
              <>
                <Checkbox
                  checked={isAllSelected}
                  onChange={toggleSelectAll}
                  label={isAllSelected ? t('history.deselectAll') : t('history.selectAll')}
                />
                <Button
                  variant="error"
                  disabled={selected.size === 0 || deleting}
                  onClick={handleDeleteSelected}
                >
                  <Trash2 className="w-4 h-4" />
                  {t('history.delete')} ({selected.size})
                </Button>
              </>
            )}
            <Button variant="secondary" onClick={toggleManaging}>
              {managing ? t('history.done') : t('history.manage')}
            </Button>
          </div>
        )}
      </div>

      {tasks.length === 0 ? (
        <div className="text-center py-12">
          <FolderOpen className="w-16 h-16 text-md-on-surface-variant mx-auto mb-4 opacity-50" />
          <p className="text-md-on-surface-variant">{t('history.empty')}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {tasks.map((task) => (
            <div
              key={task.id}
              className={`border border-md-outline-variant rounded-lg p-6 transition-colors ${
                managing
                  ? selected.has(task.id)
                    ? 'bg-md-surface-container-high cursor-pointer'
                    : 'hover:bg-md-surface-container-low cursor-pointer'
                  : 'hover:bg-md-surface-container-low cursor-pointer'
              }`}
              onClick={() => managing ? toggleSelect(task.id) : handleTaskClick(task.id)}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  {managing && (
                    <Checkbox
                      checked={selected.has(task.id)}
                      size="md"
                      className="mt-1 shrink-0"
                    />
                  )}
                  <FolderOpen className="w-8 h-8 text-md-primary mt-1 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <h2 className="text-xl font-medium mb-2">{task.name}</h2>
                    <div className="flex items-center gap-4 text-sm text-md-on-surface-variant">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        <span>{formatDate(task.createdAt)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4" />
                        <span>{task.fileIds.length} {t('common.files')}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-4 shrink-0">
                  <div>
                    {task.analyzed && !task.hasFailures ? (
                      <span className="flex items-center gap-1 text-xs font-medium text-md-tertiary">
                        <CheckCircle className="w-3.5 h-3.5" />
                        {t('history.analyzed')}
                      </span>
                    ) : task.analyzed && task.hasFailures ? (
                      <span className="text-xs text-md-on-surface-variant opacity-80">
                        {t('history.notFullyAnalyzed')}
                      </span>
                    ) : (
                      <span className="text-xs text-md-on-surface-variant opacity-50">
                        {t('history.notAnalyzed')}
                      </span>
                    )}
                  </div>
                  {managing && (
                    <button
                      onClick={(e) => handleDeleteSingle(e, task.id)}
                      disabled={deleting}
                      className="p-2 rounded-full text-md-error hover:bg-md-error-container transition-colors disabled:opacity-50"
                      title={t('history.delete')}
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
