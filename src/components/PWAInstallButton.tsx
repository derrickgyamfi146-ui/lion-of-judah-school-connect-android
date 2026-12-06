import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'light' | 'dark' }> = ({
  variant = 'light',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          variant === 'dark'
            ? 'bg-[#C89B3C] text-[#0B1F3A] hover:bg-[#d8ac4d]'
            : 'bg-[#0B1F3A]/5 text-[#0B1F3A] border border-[#0B1F3A]/15 hover:bg-[#0B1F3A]/10'
        }`}
      >
        <Download className="w-4 h-4" />
        Install Android App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-[#0B1F3A]/15 text-[#0B1F3A] hover:bg-[#0B1F3A]/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-4 h-4" />
          Add to Home Screen
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 border border-[#0B1F3A]/10 shadow-xl">
              <h3 className="font-display text-lg font-semibold text-[#0B1F3A]">
                Install Lionheart on iPhone or iPad
              </h3>
              <p className="mt-2 text-sm text-[#3E4C63] leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#143058] transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-50 flex items-center gap-2.5 rounded-xl bg-[#92400E] text-white px-4 py-2.5 text-sm font-medium shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>You are offline. Reconnect to sync school records.</span>
    </div>
  );
};
