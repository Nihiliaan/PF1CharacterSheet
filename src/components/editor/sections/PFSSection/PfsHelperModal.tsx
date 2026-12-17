// 文件职责：PFS 模块——未安装或版本过旧的油猴（Tampermonkey）脚本安装/更新引导模态框
import React from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, X, DownloadCloud } from 'lucide-react';
import {
  SYNC_HELPER_SCRIPT_URL,
  SyncHelperStatus,
  formatSyncHelperWarning
} from '../../../../utils/syncHelperClient';

interface PfsHelperModalProps {
  helperStatus: SyncHelperStatus;
  onClose: () => void;
}

const PfsHelperModal: React.FC<PfsHelperModalProps> = ({ helperStatus, onClose }) => {
  const { t } = useTranslation();
  const isOutdated = helperStatus.status === 'outdated';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-stone-200">
          <h3 className="font-bold text-stone-800 text-base flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-600" />
            <span>
              {isOutdated
                ? t('editor.pfs.helper_outdated_title', '油猴助手需要更新')
                : t('editor.pfs.tampermonkey_missing_title')}
            </span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-stone-600"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-xs text-stone-600 leading-relaxed">
          {formatSyncHelperWarning(helperStatus, t)}
        </p>

        {!isOutdated && (
          <div className="p-3 bg-stone-50 border border-stone-200 rounded text-xs text-stone-700 leading-relaxed flex flex-col gap-2">
            <p className="font-semibold text-stone-800">安装步骤：</p>
            <ol className="list-decimal pl-4 space-y-1 text-stone-600">
              <li>安装 Tampermonkey（油猴）或 Violentmonkey 浏览器扩展；</li>
              <li>点击下方按钮一键安装或更新脚本；</li>
              <li>保存脚本并在当前浏览器登录 Paizo 官网，刷新页面后重新点击同步即可。</li>
            </ol>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded transition-colors cursor-pointer"
          >
            {t('editor.pfs.btn_cancel')}
          </button>
          <a
            href={SYNC_HELPER_SCRIPT_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white rounded transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <DownloadCloud size={14} />
            <span>
              {isOutdated
                ? t('editor.pfs.install_userscript', '安装/更新油猴助手')
                : t('editor.pfs.one_click_install')}
            </span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default PfsHelperModal;
