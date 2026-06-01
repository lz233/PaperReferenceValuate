// Lightweight i18n system — no external dependencies
// Usage: const t = useTranslation();  t('key')

import { useState, useEffect, useCallback } from 'react';

export type Locale = 'en' | 'zh';

const LOCALE_KEY = 'locale';

export function getLocale(): Locale {
    if (typeof window === 'undefined') return 'en';
    const val = localStorage.getItem(LOCALE_KEY);
    if (val === 'en' || val === 'zh') return val;
    return 'en';
}

export function setLocale(locale: Locale): void {
    if (typeof window !== 'undefined') {
        localStorage.setItem(LOCALE_KEY, locale);
        window.dispatchEvent(new Event('locale-changed'));
    }
}

const translations: Record<string, Record<Locale, string>> = {
    // ── Common ───────────────────────────────────────────────────────────
    'common.loading': { en: 'Loading...', zh: '加载中...' },
    'common.save': { en: 'Save', zh: '保存' },
    'common.reset': { en: 'Reset', zh: '重置' },
    'common.download': { en: 'Download', zh: '下载' },
    'common.files': { en: 'files', zh: '个文件' },
    'common.saved': { en: 'Saved', zh: '已保存' },

    // ── Access Code Modal ────────────────────────────────────────────────
    'modal.title': { en: 'Access Code Required', zh: '需要访问代码' },
    'modal.description': { en: 'Please enter the access code to continue using this application.', zh: '请输入访问代码以继续使用此应用。' },
    'modal.placeholder': { en: 'Enter access code', zh: '输入访问代码' },
    'modal.continue': { en: 'Continue', zh: '继续' },
    'modal.verifying': { en: 'Verifying...', zh: '验证中...' },
    'modal.error.incorrect': { en: 'Incorrect access code. Please try again.', zh: '访问代码错误，请重试。' },
    'modal.error.network': { en: 'Failed to verify. Please check your network connection.', zh: '验证失败，请检查网络连接。' },

    // ── Home ─────────────────────────────────────────────────────────────
    'home.title': { en: 'Paper Reference Evaluate System', zh: '论文引用评估系统' },
    'home.addTask': { en: '+ Add New Task', zh: '+ 新建任务' },
    'home.processing': { en: 'Processing...', zh: '处理中...' },
    'home.systemStatus': { en: 'System Status', zh: '系统状态' },
    'home.unreachable': { en: 'Unreachable', zh: '不可达' },
    'home.checking': { en: 'Checking...', zh: '检查中...' },
    'home.quickStart': { en: 'Quick Start', zh: '快速开始' },
    'home.preRelease': { en: 'Pre-release version — for evaluation purposes only', zh: '预发布版本 - 仅供评估使用' },
    'home.noPdfFiles': { en: 'No PDF files found in the selected folder', zh: '所选文件夹中未找到 PDF 文件' },
    'home.createFailed': { en: 'Failed to create task. Please try again.', zh: '创建任务失败，请重试。' },

    // ── History ──────────────────────────────────────────────────────────
    'history.title': { en: 'History', zh: '历史记录' },
    'history.empty': { en: 'No tasks yet. Create your first task to get started!', zh: '暂无任务，创建你的第一个任务吧！' },
    'history.manage': { en: 'Manage', zh: '管理' },
    'history.done': { en: 'Done', zh: '完成' },
    'history.selectAll': { en: 'Select All', zh: '全选' },
    'history.deselectAll': { en: 'Deselect All', zh: '取消全选' },
    'history.delete': { en: 'Delete', zh: '删除' },
    'history.analyzed': { en: 'Analyzed', zh: '已分析' },
    'history.notFullyAnalyzed': { en: 'Not fully analyzed', zh: '未完全分析' },
    'history.notAnalyzed': { en: 'Not analyzed', zh: '未分析' },

    // ── Playground ───────────────────────────────────────────────────────
    'playground.title': { en: 'Playground', zh: '对话测试' },
    'playground.newChat': { en: 'New Chat', zh: '新对话' },
    'playground.emptyPrompt': { en: 'Send a message to start.', zh: '发送消息开始对话。' },
    'playground.you': { en: 'You', zh: '你' },
    'playground.assistant': { en: 'Assistant', zh: '助手' },
    'playground.placeholder': { en: 'Type a message… (Enter to send, Shift+Enter for newline)', zh: '输入消息…（回车发送，Shift+回车换行）' },

    // ── Task ─────────────────────────────────────────────────────────────
    'task.notFound': { en: 'Task Not Found', zh: '未找到任务' },
    'task.notFoundDesc': { en: 'The specified task could not be found.', zh: '指定的任务不存在。' },
    'task.createdAt': { en: 'Created at', zh: '创建于' },
    'task.fileCount': { en: 'Number of files', zh: '文件数量' },
    'task.analyzed': { en: 'Analyzed', zh: '已分析' },
    'task.analyzing': { en: 'Analyzing', zh: '分析中' },
    'task.notFullyAnalyzed': { en: 'Not fully analyzed yet', zh: '尚未完全分析' },
    'task.startAnalysis': { en: 'Start Analysis', zh: '开始分析' },
    'task.noFiles': { en: 'No files in this task.', zh: '此任务中没有文件。' },
    'task.pending': { en: 'Pending', zh: '待处理' },
    'task.failed': { en: 'Failed', zh: '失败' },
    'task.checked': { en: 'Checked', zh: '已核查' },
    'task.fetchFailed': { en: 'fetch failed', zh: '获取失败' },
    'task.notFoundLabel': { en: 'not found', zh: '未找到' },
    'task.nonAcademic': { en: 'non-academic', zh: '非学术' },

    // ── File Detail ──────────────────────────────────────────────────────
    'file.notFound': { en: 'File Not Found', zh: '未找到文件' },
    'file.notFoundDesc': { en: 'The specified file could not be found or does not belong to this task.', zh: '指定的文件不存在或不属于此任务。' },
    'file.goBack': { en: 'Go Back', zh: '返回' },
    'file.backToTask': { en: 'Back to Task', zh: '返回任务' },
    'file.task': { en: 'Task', zh: '任务' },
    'file.fileSize': { en: 'File Size', zh: '文件大小' },
    'file.fileType': { en: 'File Type', zh: '文件类型' },
    'file.loadingPdf': { en: 'Loading PDF...', zh: '加载 PDF 中...' },
    'file.analyze': { en: 'Analyze Paper', zh: '分析论文' },
    'file.reAnalyze': { en: 'Re-analyze Paper', zh: '重新分析论文' },
    'file.markChecked': { en: 'Mark as Checked', zh: '标记为已核查' },
    'file.checked': { en: 'Checked', zh: '已核查' },
    'file.referencedPapers': { en: 'Referenced Papers', zh: '引用文献' },
    'file.analyzingPaper': { en: 'Analyzing paper...', zh: '正在分析论文...' },
    'file.analyzeFailed': { en: 'Failed to analyze this PDF.', zh: '分析此 PDF 失败。' },
    'file.noReferences': { en: 'No references extracted yet. Click the button above to analyze.', zh: '尚未提取引用。点击上方按钮开始分析。' },
    'file.onlyNotFound': { en: 'Only show not found', zh: '仅显示未找到' },
    'file.onlyNonAcademic': { en: 'Only show non-academic', zh: '仅显示非学术来源' },
    'file.noMatchFilters': { en: 'No references match the selected filters.', zh: '没有引用匹配所选筛选条件。' },
    'file.verifying': { en: 'Verifying...', zh: '验证中...' },
    'file.valid': { en: 'Valid', zh: '有效' },
    'file.nonAcademic': { en: 'Non-academic', zh: '非学术' },
    'file.notFoundLabel': { en: 'Not found', zh: '未找到' },
    'file.fetchFailed': { en: 'Fetch failed', zh: '获取失败' },
    'file.fetchSuccess': { en: 'Fetch success', zh: '获取成功' },
    'file.existsOnWeb': { en: 'Exists on web', zh: '在线可查' },
    'file.notFoundOnWeb': { en: 'Not found on web', zh: '在线未找到' },
    'file.academic': { en: 'Academic', zh: '学术来源' },

    // ── Settings ─────────────────────────────────────────────────────────
    'settings.title': { en: 'Settings', zh: '设置' },

    'settings.general': { en: 'General', zh: '通用' },
    'settings.accessCode': { en: 'Access Code', zh: '访问代码' },
    'settings.accessCodeDesc': { en: 'Enter the access code provided by the administrator.', zh: '输入管理员提供的访问代码。' },
    'settings.accessCodePlaceholder': { en: 'Enter access code', zh: '输入访问代码' },
    'settings.language': { en: 'Language', zh: '语言' },
    'settings.languageDesc': { en: 'Display language for the interface.', zh: '界面显示语言。' },
    'settings.serviceProvider': { en: 'Service Provider', zh: '服务提供商' },
    'settings.serviceProviderDesc': { en: 'Web search and page fetching service used for reference verification.', zh: '用于引用验证的网页搜索和页面获取服务。' },
    'settings.concurrency': { en: 'Verification Concurrency', zh: '验证并发数' },
    'settings.concurrencyDesc': { en: 'Number of references to verify simultaneously via web requests or DOI lookup.', zh: '通过网络请求或 DOI 查询同时验证的引用数量。' },
    'settings.showFoundComments': { en: 'Show Comments for Found References', zh: '显示已找到引用的备注' },
    'settings.showFoundCommentsDesc': { en: 'Display verification comments even when a reference is confirmed to exist online.', zh: '即使引用已确认存在，仍显示验证备注。' },
    'settings.debug': { en: 'Debug', zh: '调试' },
    'settings.debugDesc': { en: 'Print extra information to the browser console.', zh: '在浏览器控制台打印额外信息。' },

    'settings.llm': { en: 'LLM Configuration', zh: 'LLM 配置' },
    'settings.llmDesc': { en: 'Override the default LLM endpoint and model. Leave empty to use server defaults. Get your API key from', zh: '覆盖默认的 LLM 端点和模型。留空则使用服务器默认设置。获取 API 密钥请前往' },
    'settings.llmEndpoint': { en: 'Endpoint URL', zh: '端点 URL' },
    'settings.llmApiKey': { en: 'API Key', zh: 'API 密钥' },
    'settings.llmExtractModel': { en: 'Extraction Model (Used for parsing PDF structure)', zh: '提取模型（用于解析 PDF 结构）' },
    'settings.llmAnalyzeModel': { en: 'Analysis Model (Used for reference existence verification)', zh: '分析模型（用于引用存在性验证）' },
    'settings.serverDefault': { en: 'Server default', zh: '服务器默认' },
    'settings.saving': { en: 'Saving...', zh: '保存中...' },
    'settings.resetServerDefaults': { en: 'Reset Defaults', zh: '恢复默认' },
    'settings.resetToServerDefault': { en: 'Reset to server defaults', zh: '已恢复为服务器默认设置' },

    'settings.jina': { en: 'Jina AI', zh: 'Jina AI' },
    'settings.jinaDesc': { en: 'Override the Jina Reader API key. Leave empty to use server default. Get your API key from', zh: '覆盖 Jina Reader API 密钥。留空则使用服务器默认设置。获取 API 密钥请前往' },
    'settings.exa': { en: 'Exa AI', zh: 'Exa AI' },
    'settings.exaDesc': { en: 'Override the Exa API key. Leave empty to use server default. Get your API key from', zh: '覆盖 Exa API 密钥。留空则使用服务器默认设置。获取 API 密钥请前往' },

    'settings.about': { en: 'About', zh: '关于' },
    'settings.aboutDesc': { en: 'Paper Reference Valuate is an open-source project for evaluating the validity of academic paper references.', zh: 'Paper Reference Valuate 是一个开源项目，用于评估学术论文引用的有效性。' },
    'settings.githubRepo': { en: 'GitHub Repository', zh: 'GitHub 仓库' },
};

export function useTranslation() {
    const [locale, setLocaleState] = useState<Locale>(() => getLocale());

    useEffect(() => {
        const handler = () => setLocaleState(getLocale());
        window.addEventListener('locale-changed', handler);
        window.addEventListener('storage', handler);
        return () => {
            window.removeEventListener('locale-changed', handler);
            window.removeEventListener('storage', handler);
        };
    }, []);

    const t = useCallback((key: string, vars?: Record<string, string | number>): string => {
        const entry = translations[key];
        let text = entry?.[locale] ?? entry?.en ?? key;
        if (vars) {
            for (const [k, v] of Object.entries(vars)) {
                text = text.replace(`{${k}}`, String(v));
            }
        }
        return text;
    }, [locale]);

    return { t, locale, setLocale };
}
