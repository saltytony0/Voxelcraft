import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

const FALLBACK_SHARED_URL =
  'https://ais-pre-sm47klqtxfgzkxwigu54qu-58775346546.us-east1.run.app';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showMobileGuide, setShowMobileGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<'app' | 'html' | null>(null);

  const isLocalFile =
    typeof window !== 'undefined' && window.location.protocol === 'file:';

  if (isInstalled || isLocalFile) {
    return null;
  }

  const originUrl =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : FALLBACK_SHARED_URL;
  const htmlFileUrl = `${originUrl}/VoxelCraft-Windows.html`;

  const handleCopy = async (url: string, kind: 'app' | 'html') => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(kind);
      window.setTimeout(() => setCopiedUrl((cur) => (cur === kind ? null : cur)), 2000);
    } catch {
      // Clipboard blocked in restricted contexts
    }
  };

  return (
    <>
      {isInstallable ? (
        <button
          type="button"
          onClick={install}
          className="mc-btn-primary min-h-[44px] px-3 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          title="Install offline app to your phone or desktop home screen"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Install App (iOS / Android)</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowMobileGuide(true)}
          className="mc-btn-primary min-h-[44px] px-3 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          title="Install VoxelCraft on Safari, iPhone, or Android"
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>{isIOS ? 'Install on Safari / iPhone' : isAndroid ? 'Install on Android' : 'iPhone & Android App'}</span>
        </button>
      )}

      {showMobileGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70"
          style={{
            paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
            paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
            paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
          }}
        >
          <div className="mc-panel w-full max-w-md max-h-full overflow-y-auto p-4 sm:p-5 flex flex-col gap-3.5 text-stone-900">
            <div className="flex items-center justify-between border-b border-stone-500/40 pb-2.5">
              <h3 className="font-pixel text-base font-bold">
                Install on Safari, iPhone & Android
              </h3>
              <button
                type="button"
                onClick={() => setShowMobileGuide(false)}
                className="mc-btn min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs leading-relaxed space-y-3">
              <div className="p-3 bg-[#9e9e9e] border-2 border-[#555555] space-y-2.5">
                <div className="font-bold text-sm">iPhone / iPad (Safari)</div>
                <p>
                  1. Open this link directly in <strong>Safari</strong>:<br />
                  2. Tap the <strong>Share</strong> button at the bottom of Safari.<br />
                  3. Tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={originUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mc-btn-primary min-h-[40px] px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>Open in Safari</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(originUrl, 'app')}
                    className="mc-btn min-h-[40px] px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedUrl === 'app' ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                    <span>{copiedUrl === 'app' ? 'Copied Link' : 'Copy Safari Link'}</span>
                  </button>
                </div>

                <div className="text-[11px] bg-[#1e1e1e] text-stone-200 p-2 border border-stone-700 break-all font-mono-tabular">
                  <a
                    href={originUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-emerald-300"
                  >
                    {originUrl}
                  </a>
                </div>
              </div>

              <div className="p-3 bg-[#9e9e9e] border-2 border-[#555555] space-y-2.5">
                <div className="font-bold text-sm">HTML File & Android (Chrome)</div>
                <p>
                  1. Open in <strong>Chrome</strong> (Android) or tap the direct HTML link below.<br />
                  2. On Android Chrome, tap <strong>Menu (⋮)</strong> → <strong>Install app</strong>.
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={htmlFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mc-btn min-h-[40px] px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>Open HTML Link</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(htmlFileUrl, 'html')}
                    className="mc-btn min-h-[40px] px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedUrl === 'html' ? <Check className="w-3.5 h-3.5 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
                    <span>{copiedUrl === 'html' ? 'Copied HTML' : 'Copy HTML Link'}</span>
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-stone-800">
                Home-screen mode runs full-screen and offline with touch controls on iPhone and Android.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowMobileGuide(false)}
              className="mc-btn-primary w-full min-h-[44px] py-2 text-xs font-bold cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed top-3 left-3 z-50 flex items-center gap-2 bg-amber-600 text-white px-3 py-1.5 text-xs font-semibold border border-amber-200/40 shadow-lg pointer-events-none">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode · Worlds saved locally</span>
    </div>
  );
};
