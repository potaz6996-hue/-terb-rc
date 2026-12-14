import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleAction = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowIOSGuide(true);
    }
  };

  if (variant === 'compact' && !isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={handleAction}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#007AFF] px-3.5 py-2 text-xs font-semibold text-white transition-transform active:scale-[0.97] hover:bg-[#006AE0] whitespace-nowrap shrink-0 dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF]"
        >
          {isInstallable ? <Download className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
          <span>{isInstallable ? 'Telepítés' : 'iPhone-ra mentés'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleAction}
          className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#007AFF] px-4 py-3 text-sm font-semibold text-white transition-transform active:scale-[0.98] hover:bg-[#006AE0] whitespace-nowrap dark:bg-[#0A84FF] dark:hover:bg-[#1E8EFF]"
        >
          {isInstallable ? <Download className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
          <span>{isInstallable ? 'Alkalmazás telepítése' : 'Telepítés iPhone-ra / iPad-re'}</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowIOSGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#1C1C1E] p-6 pb-8 sm:pb-6 shadow-2xl border-t sm:border border-black/5 dark:border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="ios-install-title"
                  className="text-lg font-semibold text-[#1C1C1E] dark:text-[#F5F5F7]"
                >
                  Telepítés iPhone-ra és iPad-re
                </h3>
                <p className="mt-1 text-sm text-[#6E6E73] dark:text-[#98989D]">
                  Futtasd a Cadence-t teljes képernyőn az iOS főképernyődről, offline támogatással.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Telepítési útmutató bezárása"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F2F7] text-[#1C1C1E] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ol className="mt-5 space-y-3 text-sm text-[#1C1C1E] dark:text-[#F5F5F7]">
              <li className="flex items-start gap-3 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#007AFF] text-xs font-semibold text-white">
                  1
                </span>
                <div>
                  Nyisd meg ezt az oldalt <strong>Safari</strong>-ban az iPhone-odon vagy iPad-eden,
                  és koppints a{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-[#007AFF] dark:text-[#0A84FF]">
                    <Share className="h-3.5 w-3.5" /> Megosztás
                  </span>{' '}
                  gombra.
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#007AFF] text-xs font-semibold text-white">
                  2
                </span>
                <div>
                  Görgess lejjebb, koppints a <strong>Hozzáadás a főképernyőhöz</strong>{' '}
                  menüpontra, majd nyomd meg a <strong>Hozzáadás</strong> gombot.
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-2xl bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#007AFF] text-xs font-semibold text-white">
                  3
                </span>
                <div>
                  Indítsd el a <strong>Cadence</strong> ikont a főképernyődről a natív, teljes
                  képernyős élményhez.
                </div>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full min-h-[48px] rounded-xl bg-[#1C1C1E] dark:bg-[#F5F5F7] text-sm font-semibold text-white dark:text-[#1C1C1E] transition-transform active:scale-[0.98]"
            >
              Rendben
            </button>
          </div>
        </div>
      )}
    </>
  );
};
