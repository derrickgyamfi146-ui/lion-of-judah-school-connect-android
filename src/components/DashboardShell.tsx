import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, LogOut, Menu, X } from 'lucide-react';
import type { LanguageCode, NotificationItem, SchoolSettings, UserProfile } from '../types';
import { apiRequest, formatDate } from '../utils/api';
import { SchoolCrest } from './SchoolCrest';
import { PWAInstallButton } from './PWAInstallButton';

export interface NavTab {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DashboardShellProps {
  profile: UserProfile;
  token: string;
  schoolSettings?: SchoolSettings | null;
  tabs: NavTab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  profile,
  token,
  schoolSettings,
  tabs,
  activeTab,
  onTabChange,
  language,
  onLanguageChange,
  onLogout,
  children,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingNotif, setLoadingNotif] = useState(false);

  const schoolName = schoolSettings?.school_name || 'Lion of Judah International School';
  const activeTabObj = tabs.find((t) => t.id === activeTab) || tabs[0];
  const primaryMobileTabs = tabs.slice(0, 4);
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const loadNotifications = async () => {
    setLoadingNotif(true);
    try {
      const res = await apiRequest<{ notifications: NotificationItem[] }>(
        '/api/communications/notifications',
        { token }
      );
      setNotifications(res.notifications);
    } catch {
      // Keep quiet on transient error
    } finally {
      setLoadingNotif(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [token]);

  const markAllRead = async () => {
    try {
      await apiRequest('/api/communications/notifications/read-all', {
        method: 'PATCH',
        token,
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#0B1F3A] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B1F3A] text-white border-r border-white/10 z-30">
        <div className="px-5 h-16 flex items-center gap-3 border-b border-white/10">
          <SchoolCrest crestUrl={schoolSettings?.crest_url} schoolName={schoolName} size="sm" />
          <div className="min-w-0">
            <p className="font-display text-base font-bold leading-none truncate">Lionheart</p>
            <p className="text-[11px] text-[#E5C16C] mt-1 truncate capitalize">
              {profile.role} Portal
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#C89B3C] text-[#0B1F3A] font-semibold'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="px-2">
            <p className="text-sm font-semibold text-white truncate">{profile.full_name}</p>
            <p className="text-xs text-white/65 truncate">{profile.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-white/15 text-sm font-medium text-white/90 hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-14 sm:h-16 bg-white/95 backdrop-blur-md border-b border-[#0B1F3A]/10 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center rounded-xl text-[#0B1F3A] hover:bg-[#0B1F3A]/5 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-[#0B1F3A] truncate">
                {activeTabObj?.label || 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton />
            </div>

            <button
              type="button"
              onClick={() => onLanguageChange(language === 'en' ? 'tw' : 'en')}
              className="min-h-[40px] px-3 rounded-xl border border-[#0B1F3A]/15 text-xs font-semibold text-[#0B1F3A] hover:bg-[#0B1F3A]/5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {language === 'en' ? 'EN · Twi' : 'Twi · EN'}
            </button>

            <button
              type="button"
              onClick={() => {
                setNotifOpen(true);
                loadNotifications();
              }}
              aria-label="Notifications"
              className="relative min-w-[44px] min-h-[44px] rounded-xl border border-[#0B1F3A]/15 flex items-center justify-center text-[#0B1F3A] hover:bg-[#0B1F3A]/5 transition-colors cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B91C1C] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (Thumb-Zone Navigation) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#0B1F3A]/12 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {primaryMobileTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`h-full flex flex-col items-center justify-center gap-1 px-1 cursor-pointer ${
                  isActive ? 'text-[#0B1F3A] font-semibold' : 'text-[#5A677D]'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-[#9A7222]' : ''}`} />
                <span className="text-[10px] truncate max-w-full">{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="h-full flex flex-col items-center justify-center gap-1 px-1 text-[#5A677D] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px]">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile Full Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#0B1F3A]/55 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#0B1F3A] text-white h-full flex flex-col z-10 shadow-2xl">
            <div className="px-5 h-16 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <SchoolCrest crestUrl={schoolSettings?.crest_url} schoolName={schoolName} size="sm" />
                <div>
                  <p className="font-display text-base font-bold">Lionheart</p>
                  <p className="text-[11px] text-[#E5C16C] capitalize">{profile.role} Portal</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      onTabChange(tab.id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium cursor-pointer ${
                      isActive
                        ? 'bg-[#C89B3C] text-[#0B1F3A] font-semibold'
                        : 'text-white/85 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-white/10 space-y-3">
              <PWAInstallButton variant="dark" />
              <div className="text-xs text-white/75">
                <p className="font-semibold text-white">{profile.full_name}</p>
                <p className="truncate">{profile.email}</p>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-white/20 text-sm font-medium text-white flex items-center gap-2.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#0B1F3A]/45 backdrop-blur-sm"
            onClick={() => setNotifOpen(false)}
          />
          <div className="relative w-full max-w-md bg-white h-full z-10 flex flex-col shadow-2xl border-l border-[#0B1F3A]/10">
            <div className="px-5 h-16 border-b border-[#0B1F3A]/10 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Notifications</h2>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-[#0B1F3A] hover:bg-[#0B1F3A]/5 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Close notifications"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-[#0B1F3A]/5 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {loadingNotif ? (
                <p className="text-sm text-[#5A677D] py-8 text-center">Loading notifications...</p>
              ) : notifications.length === 0 ? (
                <div className="py-12 text-center">
                  <Bell className="w-8 h-8 text-[#0B1F3A]/25 mx-auto" />
                  <p className="mt-3 text-sm font-semibold text-[#0B1F3A]">No notifications yet</p>
                  <p className="mt-1 text-xs text-[#5A677D]">
                    School announcements, messages, and fee updates will appear here.
                  </p>
                </div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      if (n.link_tab && tabs.some((t) => t.id === n.link_tab)) {
                        onTabChange(n.link_tab);
                        setNotifOpen(false);
                      }
                    }}
                    className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer ${
                      n.is_read
                        ? 'bg-white border-[#0B1F3A]/10'
                        : 'bg-[#FAF8F3] border-[#C89B3C]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[#5A677D]">
                      <span className="capitalize font-semibold text-[#9A7222]">{n.category}</span>
                      <span>{formatDate(n.created_at)}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#0B1F3A]">{n.title}</p>
                    <p className="mt-1 text-xs text-[#4B5970] leading-relaxed">{n.body}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
