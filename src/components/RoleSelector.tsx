import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, BookOpenCheck, GraduationCap, Shield, Users } from 'lucide-react';
import type { LanguageCode, SchoolSettings, UserRole } from '../types';
import { getCopy } from '../i18n/translations';
import { SchoolCrest } from './SchoolCrest';

interface RoleSelectorProps {
  schoolSettings?: SchoolSettings | null;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  onSelectRole: (role: UserRole) => void;
  onBack: () => void;
}

const ROLE_CARDS: Array<{
  role: UserRole;
  icon: React.ComponentType<{ className?: string }>;
  accentBg: string;
  accentText: string;
}> = [
  {
    role: 'admin',
    icon: Shield,
    accentBg: 'bg-[#0B1F3A]',
    accentText: 'text-[#C89B3C]',
  },
  {
    role: 'teacher',
    icon: BookOpenCheck,
    accentBg: 'bg-[#163A66]',
    accentText: 'text-[#E5C16C]',
  },
  {
    role: 'parent',
    icon: Users,
    accentBg: 'bg-[#9A7222]',
    accentText: 'text-white',
  },
  {
    role: 'student',
    icon: GraduationCap,
    accentBg: 'bg-[#1E4476]',
    accentText: 'text-white',
  },
];

export const RoleSelector: React.FC<RoleSelectorProps> = ({
  schoolSettings,
  language,
  onLanguageChange,
  onSelectRole,
  onBack,
}) => {
  const t = getCopy(language);
  const schoolName = schoolSettings?.school_name || 'Lion of Judah International School';

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#0B1F3A] flex flex-col">
      <header className="w-full border-b border-[#0B1F3A]/10 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] inline-flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-[#0B1F3A] hover:bg-[#0B1F3A]/5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.backToWelcome}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onLanguageChange(language === 'en' ? 'tw' : 'en')}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#0B1F3A]/15 text-xs font-semibold text-[#0B1F3A] hover:bg-[#0B1F3A]/5 transition-colors cursor-pointer"
            >
              {language === 'en' ? 'Switch to Twi' : 'Switch to English'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col justify-center">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-10">
          <SchoolCrest crestUrl={schoolSettings?.crest_url} schoolName={schoolName} size="md" />
          <div>
            <p className="text-sm font-semibold text-[#9A7222]">{schoolName}</p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#0B1F3A] tracking-tight mt-0.5">
              {t.chooseAccount}
            </h1>
            <p className="text-sm sm:text-base text-[#4B5970] mt-1">{t.chooseAccountHint}</p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-5">
          {ROLE_CARDS.map((card, index) => {
            const Icon = card.icon;
            const roleCopy = t.roles[card.role];
            return (
              <motion.button
                key={card.role}
                type="button"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: index * 0.05, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => onSelectRole(card.role)}
                className="group text-left bg-white rounded-3xl border border-[#0B1F3A]/12 p-6 sm:p-8 hover:border-[#C89B3C] hover:shadow-md transition-all cursor-pointer flex flex-col justify-between min-h-[188px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C89B3C]"
              >
                <div className="flex items-start justify-between gap-4">
                  <div
                    className={`w-12 h-12 rounded-2xl ${card.accentBg} ${card.accentText} flex items-center justify-center shrink-0`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="w-10 h-10 rounded-full border border-[#0B1F3A]/10 flex items-center justify-center text-[#0B1F3A] group-hover:bg-[#0B1F3A] group-hover:text-white transition-colors">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>

                <div className="mt-6">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F3A]">
                    {roleCopy.title}
                  </h2>
                  <p className="mt-1.5 text-sm sm:text-base text-[#4B5970] leading-relaxed">
                    {roleCopy.desc}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      </main>
    </div>
  );
};
