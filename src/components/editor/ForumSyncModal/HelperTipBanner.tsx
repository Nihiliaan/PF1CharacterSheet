/**
 * 未检测到或版本过旧的油猴同步助手提示条（含一键安装/更新脚本入口）
 * 是否展示由容器通过条件渲染控制
 */
import React from 'react';
import { AlertTriangle, DownloadCloud } from 'lucide-react';
import {
  SYNC_HELPER_SCRIPT_URL,
  SyncHelperStatus,
  formatSyncHelperWarning
} from '../../../utils/syncHelperClient';

const HelperTipBanner: React.FC<{ t: any; helperStatus?: SyncHelperStatus | null }> = ({ t, helperStatus }) => {
  const isOutdated = helperStatus?.status === 'outdated';

  return (
    <div className="p-2.5 bg-amber-50 border border-amber-300 rounded text-xs text-amber-950 flex items-start justify-between gap-3">
      <div className="flex items-start gap-2">
        <AlertTriangle size={15} className="text-amber-700 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-xs">
            {isOutdated
              ? t('editor.pfs.helper_outdated_title', '油猴助手需要更新')
              : t('editor.forum_sync.helper_banner_title', '未检测到同步助手响应')}
          </p>
          <p className="text-stone-600 text-[11px] mt-0.5">
            {helperStatus
              ? formatSyncHelperWarning(helperStatus, t)
              : t('editor.forum_sync.helper_banner_desc', '请确认浏览器已安装并启用《PF1 人物卡跨站同步助手》，且当前浏览器已登录纯美苹果园。')}
          </p>
        </div>
      </div>
      <a
        href={SYNC_HELPER_SCRIPT_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="px-2 py-1 text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white rounded shrink-0 shadow-2xs flex items-center gap-1 cursor-pointer"
      >
        <DownloadCloud size={12} />
        <span>{t('editor.forum_sync.helper_install_btn', '一键安装/更新脚本')}</span>
      </a>
    </div>
  );
};

export default HelperTipBanner;
