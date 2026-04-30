"use client";

import { Home, History, Settings, FlaskConical, Bug } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { getDebugMode } from "@/lib/settings";

declare global {
    interface Window {
        electron?: {
            platform: string;
            toggleDevTools: () => void;
        };
    }
}

const TABS = ["/home", "/history", "/settings", "/playground"] as const;
const STORAGE_KEY = "sidebar-last-tab";
type TabPath = (typeof TABS)[number];

function isTabPath(path: string): path is TabPath {
    return (TABS as readonly string[]).includes(path);
}

export function Sidebar() {
    const pathname = usePathname();
    const [debugMode, setDebugMode] = useState(() => {
        if (typeof window === 'undefined') return false;
        return getDebugMode();
    });

    const getSavedTab = (): TabPath => {
        if (typeof window === "undefined") {
            return "/home";
        }

        const saved = localStorage.getItem(STORAGE_KEY);
        return saved && isTabPath(saved) ? saved : "/home";
    };

    useEffect(() => {
        // 如果当前路径是三个 tab 之一，保存到 localStorage
        if (isTabPath(pathname)) {
            localStorage.setItem(STORAGE_KEY, pathname);
        }
    }, [pathname]);

    useEffect(() => {
        const handleStorageChange = () => {
            setDebugMode(getDebugMode());
        };

        // Listen for cross-tab storage changes and same-tab custom event
        window.addEventListener('storage', handleStorageChange);
        window.addEventListener('debug-mode-changed', handleStorageChange);

        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener('debug-mode-changed', handleStorageChange);
        };
    }, []);

    // 判断当前应该高亮哪个 tab
    const getActiveTab = () => {
        if (isTabPath(pathname)) {
            return pathname;
        }
        return getSavedTab();
    };

    const activeTab = getActiveTab();

    const handleOpenDevTools = () => {
        window.electron?.toggleDevTools();
    };

    return (
        <aside className="w-16 bg-md-surface-container flex flex-col items-center py-6 gap-4">
            <Link
                href="/home"
                className={`w-10 h-10 rounded-lg flex items-center justify-center hover:${activeTab === "/home" ? "bg-md-surface-container-highest" : "bg-md-surface-container-high"} transition-colors ${activeTab === "/home" ? "bg-md-surface-container-highest" : ""}`}
            >
                <Home className="w-5 h-5 text-md-on-surface" />
            </Link>
            <Link
                href="/history"
                className={`w-10 h-10 rounded-lg flex items-center justify-center hover:${activeTab === "/history" ? "bg-md-surface-container-highest" : "bg-md-surface-container-high"} transition-colors ${activeTab === "/history" ? "bg-md-surface-container-highest" : ""}`}
            >
                <History className="w-5 h-5 text-md-on-surface" />
            </Link>
            {debugMode && (
                <Link
                    href="/playground"
                    className={`w-10 h-10 rounded-lg flex items-center justify-center hover:${activeTab === "/playground" ? "bg-md-surface-container-highest" : "bg-md-surface-container-high"} transition-colors ${activeTab === "/playground" ? "bg-md-surface-container-highest" : ""}`}
                >
                    <FlaskConical className="w-5 h-5 text-md-on-surface" />
                </Link>
            )}
            {debugMode && (
                <button
                    onClick={handleOpenDevTools}
                    className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-md-surface-container-high transition-colors"
                    title="Open DevTools"
                >
                    <Bug className="w-5 h-5 text-md-on-surface" />
                </button>
            )}
            <Link
                href="/settings"
                className={`w-10 h-10 rounded-lg flex items-center justify-center hover:${activeTab === "/settings" ? "bg-md-surface-container-highest" : "bg-md-surface-container-high"} transition-colors ${activeTab === "/settings" ? "bg-md-surface-container-highest" : ""}`}
            >
                <Settings className="w-5 h-5 text-md-on-surface" />
            </Link>
        </aside>
    );
}
