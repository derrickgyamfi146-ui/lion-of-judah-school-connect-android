import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, BookOpen, ShieldCheck, Users, Volume2 } from 'lucide-react';
import type { LanguageCode, SchoolSettings } from '../types';
import { getCopy } from '../i18n/translations';
import { SchoolCrest } from './SchoolCrest';
import { PWAInstallButton } from './PWAInstallButton';

interface WelcomeScreenProps {
  schoolSettings?: SchoolSettings | null;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onGetStarted: () => void;
  onQuickLogin: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  schoolSettings,
  language,
  onLanguageChange,
  onGetStarted,
  onQuickLogin,
}) => {
  const t = getCopy(language);
  const [imgError, setImgError] = useState(false);
  const schoolName = schoolSettings?.school_name || 'Lion of Judah International School';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#0B1F3A]">
      {/* Clean 3-Zone Top Bar */}
      <header className="w-full border-b border-[#0B1F3A]/10 bg-white/85 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-xl font-bold tracking-tight text-[#0B1F3A] whitespace-nowrap shrink-0"
          >
            Lionheart
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#3E4C63]">
            <a
              href="#school-overview"
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
            >
              Our School
            </a>
            <a
              href="#portals"
              onClick={(e) => {
                e.preventDefault();
                onGetStarted();
              }}
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
            >
              Portals
            </a>
            <a
              href="#parent-support"
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
            >
              Parents
            </a>
            <a
              href="#language-switch"
              onClick={(e) => {
                e.preventDefault();
                onLanguageChange(language === 'en' ? 'tw' : 'en');
              }}
              className="hover:text-[#0B1F3A] transition-colors whitespace-nowrap shrink-0"
            >
              {language === 'en' ? 'Twi Version' : 'English Version'}
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onQuickLogin}
              className="min-h-[44px] px-5 py-2 rounded-xl border border-[#0B1F3A]/20 text-sm font-semibold text-[#0B1F3A] hover:bg-[#0B1F3A] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.login}
            </button>
          </div>
        </div>
      </header>

      {/* Main Welcoming Hero */}
      <main id="top" className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left Editorial Welcome Column */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col justify-between bg-white rounded-3xl border border-[#0B1F3A]/10 p-6 sm:p-10 shadow-sm"
            >
              <div>
                <div className="flex items-center gap-4 pb-6 border-b border-[#0B1F3A]/10">
                  <SchoolCrest crestUrl={schoolSettings?.crest_url} schoolName={schoolName} size="lg" />
                  <div>
                    <p className="text-sm font-semibold text-[#9A7222] tracking-normal">
                      {schoolName}
                    </p>
                    <p className="text-xs text-[#5A677D] mt-0.5">
                      Ghana · Official School Management Platform
                    </p>
                  </div>
                </div>

                <h1
                  className="mt-7 font-display text-3xl sm:text-4xl lg:text-[2.85rem] font-bold tracking-tight text-[#0B1F3A] leading-[1.12]"
                  style={{ textWrap: 'balance' }}
                >
                  {t.welcomeHeading}
                </h1>

                <p className="mt-4 text-lg sm:text-xl font-medium text-[#16345E] leading-snug">
                  {t.welcomeSubheading}
                </p>

                <p className="mt-3 text-base text-[#4B5970] leading-relaxed max-w-xl">
                  {t.welcomeSubtitle}
                </p>
              </div>

              <div className="mt-8 pt-6 border-t border-[#0B1F3A]/10 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={onGetStarted}
                    className="min-h-[52px] px-7 py-3.5 rounded-2xl bg-[#0B1F3A] text-white font-semibold text-base inline-flex items-center justify-center gap-2.5 hover:bg-[#143058] active:scale-[0.99] transition-all shadow-sm cursor-pointer whitespace-nowrap"
                  >
                    <span>{t.getStarted}</span>
                    <ArrowRight className="w-5 h-5 text-[#C89B3C]" />
                  </button>

                  <button
                    type="button"
                    onClick={onQuickLogin}
                    className="min-h-[48px] px-5 py-3 rounded-2xl text-sm font-semibold text-[#0B1F3A] hover:bg-[#0B1F3A]/5 transition-colors inline-flex items-center justify-center cursor-pointer whitespace-nowrap"
                  >
                    {t.login} to existing account
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF8F3] border border-[#0B1F3A]/10">
                    <button
                      type="button"
                      onClick={() => onLanguageChange('en')}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        language === 'en'
                          ? 'bg-[#0B1F3A] text-white'
                          : 'text-[#4B5970] hover:text-[#0B1F3A]'
                      }`}
                    >
                      English
                    </button>
                    <button
                      type="button"
                      onClick={() => onLanguageChange('tw')}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        language === 'tw'
                          ? 'bg-[#0B1F3A] text-white'
                          : 'text-[#4B5970] hover:text-[#0B1F3A]'
                      }`}
                    >
                      Twi (Asante)
                    </button>
                  </div>

                  <PWAInstallButton />
                </div>
              </div>
            </motion.div>

            {/* Right Campus Visual Card */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 relative rounded-3xl overflow-hidden border border-[#0B1F3A]/10 bg-[#0B1F3A] min-h-[320px] lg:min-h-full shadow-sm"
            >
              {!imgError ? (
                <img
                  src="/src/assets/images/school_campus_welcome_1796508276552.jpg"
                  alt="Lion of Judah International School Campus in Ghana"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover lg:h-full"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#0B1F3A] via-[#133159] to-[#1E4476]" />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1F3A]/90 via-[#0B1F3A]/25 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 text-white">
                <p className="text-xs font-medium text-[#E5C16C]">
                  Lion of Judah International School · Ghana
                </p>
                <p className="mt-1.5 font-display text-xl sm:text-2xl font-semibold leading-snug">
                  A unified home for academics, attendance, school fees, and family communication.
                </p>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Grounded Institutional Pillars */}
        <section
          id="school-overview"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16"
        >
          <div
            id="parent-support"
            className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 border-t border-[#0B1F3A]/10 pt-10"
          >
            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
              <ShieldCheck className="w-6 h-6 text-[#9A7222]" />
              <h2 className="mt-3 text-base font-semibold text-[#0B1F3A]">
                Role-Separated Access
              </h2>
              <p className="mt-1.5 text-sm text-[#4B5970] leading-relaxed">
                Dedicated, verified portals for school administrators, teachers, parents, and students.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
              <Volume2 className="w-6 h-6 text-[#9A7222]" />
              <h2 className="mt-3 text-base font-semibold text-[#0B1F3A]">
                English &amp; Twi Voice Help
              </h2>
              <p className="mt-1.5 text-sm text-[#4B5970] leading-relaxed">
                Clear read-aloud audio and simple voice messaging designed so every parent stays informed.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
              <BookOpen className="w-6 h-6 text-[#9A7222]" />
              <h2 className="mt-3 text-base font-semibold text-[#0B1F3A]">
                Live Academic Records
              </h2>
              <p className="mt-1.5 text-sm text-[#4B5970] leading-relaxed">
                Daily attendance, continuous assessment, examination results, homework, and timetables.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
              <Users className="w-6 h-6 text-[#9A7222]" />
              <h2 className="mt-3 text-base font-semibold text-[#0B1F3A]">
                Verified Fee Receipts
              </h2>
              <p className="mt-1.5 text-sm text-[#4B5970] leading-relaxed">
                Transparent Ghana Cedi fee tracking with verified payment receipts and family history.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#0B1F3A]/10 bg-white py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5A677D]">
          <span>© {new Date().getFullYear()} {schoolName}. All rights reserved.</span>
          <span>Lionheart School Management · Ghana</span>
        </div>
      </footer>
    </div>
  );
};
