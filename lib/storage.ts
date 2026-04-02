// IndexedDB 存储工具
import type { Task, FileData } from './model';

const DB_NAME = 'paper-reference-db';
const DB_VERSION = 1;
const TASKS_STORE = 'tasks';
const FILES_STORE = 'files';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      // 创建 tasks 存储
      if (!db.objectStoreNames.contains(TASKS_STORE)) {
        db.createObjectStore(TASKS_STORE, { keyPath: 'id' });
      }

      // 创建 files 存储
      if (!db.objectStoreNames.contains(FILES_STORE)) {
        const filesStore = db.createObjectStore(FILES_STORE, { keyPath: 'id' });
        filesStore.createIndex('taskId', 'taskId', { unique: false });
      }
    };
  });
}

export async function createTask(name: string, files: File[]): Promise<string> {
  const db = await openDB();
  const taskId = `task-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const fileIds: string[] = [];

  // 保存所有文件
  for (const file of files) {
    const fileId = `file-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const arrayBuffer = await file.arrayBuffer();

    const fileData: FileData = {
      id: fileId,
      taskId,
      name: file.name,
      data: arrayBuffer,
      type: file.type,
      size: file.size,
      confidence: NaN, // 初始置信度为 NaN，后续评估后更新
      analysisStatus: 'pending',
      references: [],
    };

    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([FILES_STORE], 'readwrite');
      const store = transaction.objectStore(FILES_STORE);
      const request = store.add(fileData);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });

    fileIds.push(fileId);
  }

  // 创建任务
  const task: Task = {
    id: taskId,
    name,
    createdAt: Date.now(),
    fileIds,
    analyzed: false,
  };

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([TASKS_STORE], 'readwrite');
    const store = transaction.objectStore(TASKS_STORE);
    const request = store.add(task);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });

  db.close();
  return taskId;
}

export async function getTask(taskId: string): Promise<Task | null> {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([TASKS_STORE], 'readonly');
    const store = transaction.objectStore(TASKS_STORE);
    const request = store.get(taskId);

    request.onsuccess = () => {
      resolve(request.result || null);
      db.close();
    };
    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

export async function getTaskFiles(taskId: string): Promise<FileData[]> {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([FILES_STORE], 'readonly');
    const store = transaction.objectStore(FILES_STORE);
    const index = store.index('taskId');
    const request = index.getAll(taskId);

    request.onsuccess = () => {
      resolve(request.result || []);
      db.close();
    };
    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

export async function getAllTasks(): Promise<Task[]> {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([TASKS_STORE], 'readonly');
    const store = transaction.objectStore(TASKS_STORE);
    const request = store.getAll();

    request.onsuccess = () => {
      resolve(request.result || []);
      db.close();
    };
    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

export async function getAllFiles(): Promise<FileData[]> {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([FILES_STORE], 'readonly');
    const store = transaction.objectStore(FILES_STORE);
    const request = store.getAll();

    request.onsuccess = () => {
      resolve(request.result || []);
      db.close();
    };
    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

export async function getFileById(fileId: string): Promise<FileData | null> {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction([FILES_STORE], 'readonly');
    const store = transaction.objectStore(FILES_STORE);
    const request = store.get(fileId);

    request.onsuccess = () => {
      resolve(request.result || null);
      db.close();
    };
    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

export async function updateTask(task: Task): Promise<void> {
  const db = await openDB();

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([TASKS_STORE], 'readwrite');
    const store = transaction.objectStore(TASKS_STORE);
    const request = store.put(task);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });

  db.close();
}

export async function deleteTask(taskId: string): Promise<void> {
  const db = await openDB();

  // 删除所有关联的文件
  const files = await getTaskFiles(taskId);
  for (const file of files) {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([FILES_STORE], 'readwrite');
      const store = transaction.objectStore(FILES_STORE);
      const request = store.delete(file.id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // 删除任务
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([TASKS_STORE], 'readwrite');
    const store = transaction.objectStore(TASKS_STORE);
    const request = store.delete(taskId);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });

  db.close();
}

export async function updateFile(file: FileData): Promise<void> {
  const db = await openDB();

  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction([FILES_STORE], 'readwrite');
    const store = transaction.objectStore(FILES_STORE);
    const request = store.put(file);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });

  db.close();
}
