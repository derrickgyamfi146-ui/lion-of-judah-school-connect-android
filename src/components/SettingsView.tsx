import React, { useState } from 'react';
import { HelpCircle, Info, Loader2, Lock, LogOut, Save, User, Volume2 } from 'lucide-react';
import type { LanguageCode, SchoolSettings, UserProfile } from '../types';
import { getCopy } from '../i18n/translations';
import { apiRequest, ApiError } from '../utils/api';
import { speakText } from '../utils/voice';

interface SettingsViewProps {
  token: string;
  profile: UserProfile;
  language: LanguageCode;
  schoolSettings?: SchoolSettings | null;
  onLanguageChange: (lang: LanguageCode) => void;
  onProfileUpdated: (profile: UserProfile) => void;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  token,
  profile,
  language,
  schoolSettings,
  onLanguageChange,
  onProfileUpdated,
  onLogout,
}) => {
  const t = getCopy(language).settings;

  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone || '');
  const [voiceEnabled, setVoiceEnabled] = useState(profile.voice_enabled);
  const [voiceRate, setVoiceRate] = useState(profile.voice_rate || 0.95);
  const [notificationsEnabled, setNotificationsEnabled] = useState(profile.notifications_enabled);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      const res = await apiRequest<{ profile: UserProfile }>('/api/settings/profile', {
        method: 'PATCH',
        token,
        body: {
          fullName,
          phone,
          preferredLanguage: language,
          voiceEnabled,
          voiceRate,
          notificationsEnabled,
        },
      });
      onProfileUpdated(res.profile);
      setProfileFeedback('Preferences saved.');
    } catch (err) {
      setProfileFeedback(err instanceof ApiError ? err.message : 'Unable to save settings.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/change-password', {
        method: 'POST',
        token,
        body: { currentPassword, newPassword },
      });
      setPwSuccess(res.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwError(err instanceof ApiError ? err.message : 'Unable to update password.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <form
        onSubmit={handleSaveProfile}
        className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5 pb-4 border-b border-[#0B1F3A]/10">
          <User className="w-5 h-5 text-[#9A7222]" />
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">{t.profile}</h2>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">{t.fullName}</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">{t.phone}</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+233..."
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">{t.language}</label>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#FAF8F3] border border-[#0B1F3A]/10">
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer ${
                  language === 'en' ? 'bg-[#0B1F3A] text-white' : 'text-[#4B5970]'
                }`}
              >
                {t.english}
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('tw')}
                className={`min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer ${
                  language === 'tw' ? 'bg-[#0B1F3A] text-white' : 'text-[#4B5970]'
                }`}
              >
                {t.twi}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
              {t.voiceSpeed} ({voiceRate.toFixed(2)}x)
            </label>
            <div className="flex items-center gap-3 min-h-[44px]">
              <input
                type="range"
                min="0.7"
                max="1.2"
                step="0.05"
                value={voiceRate}
                onChange={(e) => setVoiceRate(Number(e.target.value))}
                className="flex-1 accent-[#0B1F3A]"
              />
              <button
                type="button"
                onClick={() =>
                  speakText('Welcome to Lionheart at Lion of Judah International School.', {
                    rate: voiceRate,
                  })
                }
                className="min-h-[36px] px-3 rounded-lg border border-[#0B1F3A]/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#9A7222]" />
                Test
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <label className="flex items-center gap-3 text-sm text-[#0B1F3A] cursor-pointer">
            <input
              type="checkbox"
              checked={voiceEnabled}
              onChange={(e) => setVoiceEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#0B1F3A]"
            />
            <span>{t.voiceEnabled}</span>
          </label>
          <label className="flex items-center gap-3 text-sm text-[#0B1F3A] cursor-pointer">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#0B1F3A]"
            />
            <span>{t.notificationsEnabled}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={savingProfile}
            className="min-h-[44px] px-5 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#143058] cursor-pointer"
          >
            {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{t.saveProfile}</span>
          </button>
          {profileFeedback && <span className="text-sm text-[#15803D] font-medium">{profileFeedback}</span>}
        </div>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handlePasswordChange}
        className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5 pb-4 border-b border-[#0B1F3A]/10">
          <Lock className="w-5 h-5 text-[#9A7222]" />
          <h2 className="font-display text-lg font-bold text-[#0B1F3A]">{t.changePassword}</h2>
        </div>

        {pwError && (
          <div className="rounded-xl bg-[#FEF2F2] border border-[#B91C1C]/20 p-3 text-xs text-[#991B1B]">
            {pwError}
          </div>
        )}
        {pwSuccess && (
          <div className="rounded-xl bg-[#F0FDF4] border border-[#15803D]/20 p-3 text-xs text-[#166534]">
            {pwSuccess}
          </div>
        )}

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
              {t.currentPassword}
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
              {t.newPassword}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
              {t.confirmPassword}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPw}
          className="min-h-[44px] px-5 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#143058] cursor-pointer"
        >
          {savingPw && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{t.updatePassword}</span>
        </button>
      </form>

      {/* Help & About */}
      <div className="grid sm:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6 space-y-2">
          <div className="flex items-center gap-2 text-[#0B1F3A] font-semibold">
            <HelpCircle className="w-5 h-5 text-[#9A7222]" />
            <h3>{t.helpSupport}</h3>
          </div>
          <p className="text-sm text-[#4B5970] leading-relaxed">
            For account resets, student enrollment updates, or fee inquiries, please contact the{' '}
            {schoolSettings?.school_name || 'Lion of Judah International School'} administration
            office.
          </p>
          {schoolSettings?.contact_phone && (
            <p className="text-sm font-medium text-[#0B1F3A]">Phone: {schoolSettings.contact_phone}</p>
          )}
          {schoolSettings?.contact_email && (
            <p className="text-sm font-medium text-[#0B1F3A]">Email: {schoolSettings.contact_email}</p>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-[#0B1F3A] font-semibold">
              <Info className="w-5 h-5 text-[#9A7222]" />
              <h3>{t.about}</h3>
            </div>
            <p className="text-sm text-[#4B5970] leading-relaxed">
              Lionheart connects administrators, teachers, parents, and students at{' '}
              {schoolSettings?.school_name || 'Lion of Judah International School'}, Ghana.
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-4 rounded-xl border border-[#B91C1C]/30 text-[#B91C1C] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#FEF2F2] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.logout}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
