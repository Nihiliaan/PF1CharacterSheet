/**
 * 弹窗底部操作栏：油猴助手脚本安装入口、关闭按钮与一键定点同步按钮
 */
import React, { useEffect, useState } from 'react';
import { DownloadCloud, RefreshCw } from 'lucide-react';
import { LocalBinding } from './shared';
import {
  SYNC_HELPER_SCRIPT_URL,
  fetchLatestSyncHelperVersion,
  getCachedLatestSyncHelperVersion
} from '../../../utils/syncHelperClient';

interface ModalFooterProps {
  t: any;
  isSyncing: boolean;
  localBindings: LocalBinding[];
  onClose: () => void;
  onTriggerSync: () => void;
}

const ModalFooter: React.FC<ModalFooterProps> = ({ t, isSyncing, localBindings, onClose, onTriggerSync }) => {
  const [latestVersion, setLatestVersion] = useState<string | null>(() => getCachedLatestSyncHelperVersion());

  useEffect(() => {
    let active = true;
    fetchLatestSyncHelperVersion().then(ver => {
      if (active && ver) setLatestVersion(ver);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex items-center justify-between pt-2 border-t border-stone-200">
      <a
        href={SYNC_HELPER_SCRIPT_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-xs text-stone-500 hover:text-amber-800 flex items-center gap-1 cursor-pointer"
      >
        <DownloadCloud size={12} />
        <span>
          {t('editor.forum_sync.helper_install', '安装/更新油猴助手脚本')}
          {latestVersion ? ` (v${latestVersion})` : ''}
        </span>
      </a>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded transition-colors cursor-pointer"
        >
          {t('editor.forum_sync.close', '关闭')}
        </button>
        <button
          type="button"
          onClick={onTriggerSync}
          disabled={isSyncing || localBindings.filter(b => b.msgId > 0).length === 0}
          className="px-4 py-1.5 text-xs font-semibold bg-amber-700 hover:bg-amber-800 disabled:bg-stone-300 text-white rounded transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw size={12} className={isSyncing ? "animate-spin" : ""} />
          <span>
            {isSyncing ? t('editor.forum_sync.syncing', '正在批量定点同步...') : t('editor.forum_sync.sync_now', '一键定点同步')}
          </span>
        </button>
      </div>
    </div>
  );
};

export default ModalFooter;
