/**
 * 跨站同步油猴脚本助手统一检测与版本比对模块
 * 版本号动态读取自脚本文件的 @version 元数据，不在前端代码中硬编码。
 */

export const SYNC_HELPER_SCRIPT_URL = '/scripts/pf1-cross-site-sync-helper.user.js';

export type SyncHelperStatusType = 'ok' | 'missing' | 'outdated';

export interface SyncHelperStatus {
  status: SyncHelperStatusType;
  installedVersion?: string;
  latestVersion?: string;
}

interface SyncHelperGlobal {
  version?: string;
  ready?: boolean;
  lastActive?: number;
}

let cachedLatestVersion: string | null = null;
let inflightVersionFetch: Promise<string | null> | null = null;

/**
 * 读取宿主页面挂载的油猴脚本全局状态
 */
export function getInstalledSyncHelper(): SyncHelperGlobal | null {
  if (typeof window === 'undefined') return null;
  const helper = (window as any).__PF1_SYNC_HELPER__;
  if (helper && helper.ready) {
    return helper as SyncHelperGlobal;
  }
  return null;
}

/**
 * 从油猴脚本文本中解析 @version 元数据
 */
export function parseUserscriptVersion(scriptText: string): string | null {
  const match = scriptText.match(/^\s*\/\/\s*@version\s+([^\s]+)\s*$/m);
  return match ? match[1].trim() : null;
}

/**
 * 语义化版本号比较：a < b 返回 -1，a === b 返回 0，a > b 返回 1
 */
export function compareVersions(a: string, b: string): number {
  const pa = String(a || '')
    .replace(/^v/i, '')
    .split('.')
    .map(n => parseInt(n, 10) || 0);
  const pb = String(b || '')
    .replace(/^v/i, '')
    .split('.')
    .map(n => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

/**
 * 动态读取脚本文件的最新 @version（结果在当前会话内缓存，避免重复请求）
 */
export async function fetchLatestSyncHelperVersion(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh && cachedLatestVersion) {
    return cachedLatestVersion;
  }
  if (!forceRefresh && inflightVersionFetch) {
    return inflightVersionFetch;
  }

  inflightVersionFetch = (async () => {
    try {
      const res = await fetch(SYNC_HELPER_SCRIPT_URL, { cache: 'no-store' });
      if (!res.ok) return cachedLatestVersion;
      const text = await res.text();
      const parsed = parseUserscriptVersion(text);
      if (parsed) {
        cachedLatestVersion = parsed;
      }
      return cachedLatestVersion;
    } catch {
      return cachedLatestVersion;
    } finally {
      inflightVersionFetch = null;
    }
  })();

  return inflightVersionFetch;
}

/**
 * 获取已缓存的最新脚本版本号（未拉取过时返回 null）
 */
export function getCachedLatestSyncHelperVersion(): string | null {
  return cachedLatestVersion;
}

/**
 * 同步读取当前油猴脚本状态（若已缓存最新版本号则立即执行版本比对）
 */
export function getSyncHelperStatus(): SyncHelperStatus {
  const installed = getInstalledSyncHelper();
  const latestVersion = cachedLatestVersion || undefined;

  if (!installed) {
    return { status: 'missing', latestVersion };
  }

  const installedVersion = installed.version ? String(installed.version).trim() : undefined;
  if (latestVersion && (!installedVersion || compareVersions(installedVersion, latestVersion) < 0)) {
    return { status: 'outdated', installedVersion, latestVersion };
  }

  return { status: 'ok', installedVersion, latestVersion };
}

/**
 * 异步校验油猴脚本是否已安装且为最新版本
 */
export async function checkSyncHelperStatus(): Promise<SyncHelperStatus> {
  const latestVersion = (await fetchLatestSyncHelperVersion()) || undefined;
  const installed = getInstalledSyncHelper();

  if (!installed) {
    return { status: 'missing', latestVersion };
  }

  const installedVersion = installed.version ? String(installed.version).trim() : undefined;
  if (latestVersion && (!installedVersion || compareVersions(installedVersion, latestVersion) < 0)) {
    return { status: 'outdated', installedVersion, latestVersion };
  }

  return { status: 'ok', installedVersion, latestVersion };
}

/**
 * 统一订阅脚本就绪与任务 ACK 事件，返回取消监听函数
 */
export function subscribeSyncHelperAck(
  ackEventName: string,
  handler: (version?: string) => void
): () => void {
  const listener = (e: Event) => {
    const version = (e as CustomEvent)?.detail?.version;
    handler(typeof version === 'string' ? version : undefined);
  };

  window.addEventListener(ackEventName, listener);
  document.addEventListener(ackEventName, listener);
  window.addEventListener('PF1_SYNC_HELPER_READY', listener);
  document.addEventListener('PF1_SYNC_HELPER_READY', listener);

  return () => {
    window.removeEventListener(ackEventName, listener);
    document.removeEventListener(ackEventName, listener);
    window.removeEventListener('PF1_SYNC_HELPER_READY', listener);
    document.removeEventListener('PF1_SYNC_HELPER_READY', listener);
  };
}

/**
 * 构造统一的脚本缺失/过旧提示文案
 */
export function formatSyncHelperWarning(status: SyncHelperStatus, t: any): string {
  if (status.status === 'outdated') {
    const current = status.installedVersion ? `v${status.installedVersion}` : t('editor.pfs.unknown_version', '未知版本');
    const latest = status.latestVersion ? `v${status.latestVersion}` : t('editor.pfs.latest_version', '最新版本');
    return t('editor.pfs.helper_outdated_desc', {
      defaultValue: `检测到油猴助手脚本版本过旧（当前 ${current}，最新 ${latest}），请更新脚本后再试。`,
      current,
      latest
    });
  }
  return t('editor.pfs.tampermonkey_missing_desc', '未收到油猴脚本响应。请确认已在浏览器中安装并启用《PF1 人物卡跨站同步助手》油猴脚本。');
}
