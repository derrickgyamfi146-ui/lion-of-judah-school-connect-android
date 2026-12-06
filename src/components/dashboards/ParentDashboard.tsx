import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  CreditCard,
  Home,
  Loader2,
  Megaphone,
  MessageSquare,
  Settings,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LanguageCode, SchoolSettings, UserProfile } from '../../types';
import { getCopy } from '../../i18n/translations';
import { apiRequest, ApiError, formatDate, formatGHS } from '../../utils/api';
import { speakText, stopSpeaking } from '../../utils/voice';
import { CommunicationsView } from '../CommunicationsView';
import { DashboardShell, type NavTab } from '../DashboardShell';
import { SettingsView } from '../SettingsView';

interface ParentDashboardProps {
  token: string;
  profile: UserProfile;
  language: LanguageCode;
  schoolSettings?: SchoolSettings | null;
  onLanguageChange: (lang: LanguageCode) => void;
  onProfileUpdated: (p: UserProfile) => void;
  onLogout: () => void;
}

interface ParentData {
  parent: Record<string, unknown> | null;
  children: Array<{
    id: string;
    admission_number: string;
    first_name: string;
    last_name: string;
    classes?: {
      id: string;
      name: string;
      level: string;
      class_teacher?: { id: string; full_name: string } | null;
    } | null;
  }>;
  attendance: Array<{
    id: string;
    student_id: string;
    date: string;
    status: 'present' | 'absent' | 'late' | 'excused';
    remarks?: string | null;
  }>;
  results: Array<{
    id: string;
    student_id: string;
    term: string;
    ca_score: number;
    exam_score: number;
    total_score: number;
    grade: string;
    remarks?: string | null;
    subjects?: { name: string; code: string } | null;
  }>;
  assignments: Array<{
    id: string;
    class_id: string;
    title: string;
    description: string;
    due_date: string;
    subjects?: { name: string } | null;
  }>;
  fees: Array<{
    id: string;
    student_id: string;
    term: string;
    title: string;
    amount_due: number;
    amount_paid: number;
    due_date: string;
    status: string;
  }>;
  payments: Array<{
    id: string;
    student_id: string;
    amount: number;
    payment_method: string;
    reference_number: string;
    receipt_number?: string | null;
    payment_date: string;
    status: 'pending' | 'verified' | 'rejected';
    fees?: { title: string; term: string } | null;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    title_tw?: string | null;
    body: string;
    body_tw?: string | null;
    is_urgent: boolean;
    created_at: string;
    classes?: { name: string } | null;
  }>;
}

export const ParentDashboard: React.FC<ParentDashboardProps> = ({
  token,
  profile,
  language,
  schoolSettings,
  onLanguageChange,
  onProfileUpdated,
  onLogout,
}) => {
  const t = getCopy(language).parentPortal;
  const [activeTab, setActiveTab] = useState('home');
  const [data, setData] = useState<ParentData | null>(null);
  const [selectedChildId, setSelectedChildId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const tabs: NavTab[] = [
    { id: 'home', label: t.tabs.home, icon: Home },
    { id: 'academics', label: t.tabs.academics, icon: Award },
    { id: 'fees', label: t.tabs.fees, icon: CreditCard },
    { id: 'messages', label: t.tabs.messages, icon: MessageSquare },
    { id: 'settings', label: t.tabs.settings, icon: Settings },
  ];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiRequest<ParentData>('/api/parent/dashboard', { token })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        if (res.children.length > 0) {
          setSelectedChildId(res.children[0].id);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load parent dashboard.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      stopSpeaking();
    };
  }, [token]);

  const toggleSpeak = (key: string, text: string) => {
    if (speakingKey === key) {
      stopSpeaking();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(key);
    speakText(text, {
      rate: profile.voice_rate || 0.92,
      onEnd: () => setSpeakingKey(null),
      onError: () => setSpeakingKey(null),
    });
  };

  const ListenButton: React.FC<{ speakKey: string; text: string }> = ({ speakKey, text }) => {
    if (!profile.voice_enabled) return null;
    const active = speakingKey === speakKey;
    return (
      <button
        type="button"
        onClick={() => toggleSpeak(speakKey, text)}
        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
          active
            ? 'bg-[#B91C1C] text-white'
            : 'bg-[#FAF8F3] border border-[#0B1F3A]/15 text-[#0B1F3A] hover:bg-[#0B1F3A]/5'
        }`}
      >
        {active ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#9A7222]" />}
        <span>{active ? t.stopReading : t.listen}</span>
      </button>
    );
  };

  const selectedChild =
    data?.children.find((c) => c.id === selectedChildId) || data?.children[0] || null;

  const childAttendance = (data?.attendance ?? []).filter(
    (a) => !selectedChild || a.student_id === selectedChild.id
  );
  const childResults = (data?.results ?? []).filter(
    (r) => !selectedChild || r.student_id === selectedChild.id
  );
  const childAssignments = (data?.assignments ?? []).filter(
    (hw) => !selectedChild?.classes?.id || hw.class_id === selectedChild.classes.id
  );
  const childFees = (data?.fees ?? []).filter(
    (f) => !selectedChild || f.student_id === selectedChild.id
  );
  const childPayments = (data?.payments ?? []).filter(
    (p) => !selectedChild || p.student_id === selectedChild.id
  );

  const presentCount = childAttendance.filter((a) => a.status === 'present').length;
  const absentCount = childAttendance.filter((a) => a.status === 'absent').length;
  const lateCount = childAttendance.filter((a) => a.status === 'late').length;

  const totalDue = childFees.reduce((s, f) => s + Number(f.amount_due || 0), 0);
  const totalPaid = childFees.reduce((s, f) => s + Number(f.amount_paid || 0), 0);
  const balance = Math.max(0, totalDue - totalPaid);

  const avgScore =
    childResults.length > 0
      ? Math.round(
          childResults.reduce((s, r) => s + Number(r.total_score || 0), 0) / childResults.length
        )
      : null;

  return (
    <DashboardShell
      profile={profile}
      token={token}
      schoolSettings={schoolSettings}
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      language={language}
      onLanguageChange={onLanguageChange}
      onLogout={onLogout}
    >
      {loading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-sm text-[#4B5970]">
          <Loader2 className="w-5 h-5 animate-spin text-[#0B1F3A]" />
          <span>Loading your family portal...</span>
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-[#FEF2F2] border border-[#B91C1C]/20 p-5 text-sm text-[#991B1B]">
          {error}
        </div>
      ) : activeTab === 'messages' ? (
        <CommunicationsView
          token={token}
          profile={profile}
          language={language}
          voiceRate={profile.voice_rate}
        />
      ) : activeTab === 'settings' ? (
        <SettingsView
          token={token}
          profile={profile}
          language={language}
          schoolSettings={schoolSettings}
          onLanguageChange={onLanguageChange}
          onProfileUpdated={onProfileUpdated}
          onLogout={onLogout}
        />
      ) : (
        <div className="space-y-6">
          {/* Simple Top Greeting + Voice Guidance */}
          <div className="bg-white rounded-3xl border border-[#0B1F3A]/10 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F3A]">
                {t.greeting}, {profile.full_name}
              </h2>
              <p className="mt-1 text-sm sm:text-base text-[#4B5970]">{t.simpleGuide}</p>
            </div>
            <ListenButton
              speakKey="welcome-summary"
              text={
                selectedChild
                  ? `Hello ${profile.full_name}. Viewing ${selectedChild.first_name} ${selectedChild.last_name}. Attendance: ${presentCount} days present, ${absentCount} days absent. Outstanding school fees balance is ${balance} Ghana Cedis.`
                  : `Hello ${profile.full_name}. ${t.noChildren}`
              }
            />
          </div>

          {/* Child Selector */}
          <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
            <p className="text-xs font-semibold text-[#9A7222] mb-3">{t.myChildren}</p>
            {!data?.children.length ? (
              <p className="text-sm text-[#4B5970]">{t.noChildren}</p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {data.children.map((child) => {
                  const selected = selectedChild?.id === child.id;
                  return (
                    <button
                      key={child.id}
                      type="button"
                      onClick={() => setSelectedChildId(child.id)}
                      className={`min-h-[52px] px-4 py-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                          : 'bg-[#FAF8F3] text-[#0B1F3A] border-[#0B1F3A]/15 hover:border-[#C89B3C]'
                      }`}
                    >
                      <p className="text-sm font-bold">
                        {child.first_name} {child.last_name}
                      </p>
                      <p className={`text-xs ${selected ? 'text-[#E5C16C]' : 'text-[#5A677D]'}`}>
                        {child.classes?.name || 'Class unassigned'} · {child.admission_number}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* HOME TAB */}
          {activeTab === 'home' && (
            <div className="space-y-6">
              {/* 3 Clear, Large-Print Summary Cards */}
              <div className="grid sm:grid-cols-3 gap-5">
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CalendarCheck className="w-5 h-5 text-[#15803D]" />
                      <h3 className="font-semibold text-[#0B1F3A]">{t.attendance}</h3>
                    </div>
                    <ListenButton
                      speakKey="att-card"
                      text={`Attendance for ${selectedChild?.first_name || 'your child'}: ${presentCount} days present, ${lateCount} days late, ${absentCount} days absent.`}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 text-center">
                    <div className="rounded-xl bg-[#F0FDF4] p-2.5">
                      <p className="text-xl font-bold text-[#15803D] tabular-nums">{presentCount}</p>
                      <p className="text-[11px] font-medium text-[#166534]">{t.presentDays}</p>
                    </div>
                    <div className="rounded-xl bg-[#FFFBEB] p-2.5">
                      <p className="text-xl font-bold text-[#B45309] tabular-nums">{lateCount}</p>
                      <p className="text-[11px] font-medium text-[#92400E]">{t.lateDays}</p>
                    </div>
                    <div className="rounded-xl bg-[#FEF2F2] p-2.5">
                      <p className="text-xl font-bold text-[#B91C1C] tabular-nums">{absentCount}</p>
                      <p className="text-[11px] font-medium text-[#991B1B]">{t.absentDays}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CreditCard className="w-5 h-5 text-[#9A7222]" />
                      <h3 className="font-semibold text-[#0B1F3A]">{t.fees}</h3>
                    </div>
                    <ListenButton
                      speakKey="fee-card"
                      text={
                        balance === 0
                          ? `School fees are fully paid. Total paid is ${totalPaid} Ghana Cedis.`
                          : `School fees outstanding balance is ${balance} Ghana Cedis. Total paid so far is ${totalPaid} Ghana Cedis.`
                      }
                    />
                  </div>
                  <div>
                    <p className="text-xs text-[#5A677D]">{t.balance}</p>
                    <p
                      className={`mt-1 text-2xl font-bold font-mono-tabular ${
                        balance > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                      }`}
                    >
                      {formatGHS(balance)}
                    </p>
                    <p className="mt-1 text-xs text-[#4B5970]">
                      {balance === 0 && totalDue > 0 ? t.allCleared : `${t.totalPaid}: ${formatGHS(totalPaid)}`}
                    </p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Award className="w-5 h-5 text-[#0B1F3A]" />
                      <h3 className="font-semibold text-[#0B1F3A]">{t.results}</h3>
                    </div>
                    <ListenButton
                      speakKey="res-card"
                      text={
                        avgScore !== null
                          ? `Average examination score is ${avgScore} percent across ${childResults.length} published subjects.`
                          : t.noResults
                      }
                    />
                  </div>
                  <div>
                    <p className="text-xs text-[#5A677D]">Published Average</p>
                    <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0B1F3A]">
                      {avgScore !== null ? `${avgScore}%` : '—'}
                    </p>
                    <p className="mt-1 text-xs text-[#4B5970]">
                      {childResults.length} subject result(s) published
                    </p>
                  </div>
                </div>
              </div>

              {/* School Announcements */}
              <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 sm:p-6">
                <div className="flex items-center gap-2.5 mb-4">
                  <Megaphone className="w-5 h-5 text-[#9A7222]" />
                  <h3 className="font-display text-xl font-bold text-[#0B1F3A]">{t.announcements}</h3>
                </div>

                {!data?.announcements.length ? (
                  <p className="text-sm text-[#5A677D] py-4">{t.noAnnouncements}</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {data.announcements.map((ann) => {
                      const title = language === 'tw' && ann.title_tw ? ann.title_tw : ann.title;
                      const body = language === 'tw' && ann.body_tw ? ann.body_tw : ann.body;
                      return (
                        <div key={ann.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-xs text-[#5A677D]">
                                {ann.classes?.name || 'Whole School'} · {formatDate(ann.created_at)}
                                {ann.is_urgent ? ' · Important Notice' : ''}
                              </p>
                              <h4 className="text-base font-bold text-[#0B1F3A] mt-0.5">{title}</h4>
                            </div>
                            <ListenButton speakKey={`ann-${ann.id}`} text={`${title}. ${body}`} />
                          </div>
                          <p className="text-sm sm:text-base text-[#3E4C63] leading-relaxed">{body}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ACADEMICS & ATTENDANCE TAB */}
          {activeTab === 'academics' && (
            <div className="space-y-6">
              {/* Published Results */}
              <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h3 className="font-display text-xl font-bold text-[#0B1F3A]">{t.results}</h3>
                  {childResults.length > 0 && (
                    <ListenButton
                      speakKey="all-results"
                      text={childResults
                        .map(
                          (r) =>
                            `${r.subjects?.name || 'Subject'}: ${r.total_score} percent, grade ${r.grade}`
                        )
                        .join('. ')}
                    />
                  )}
                </div>
                {childResults.length === 0 ? (
                  <p className="text-sm text-[#5A677D]">{t.noResults}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#0B1F3A]/10 text-left text-xs text-[#5A677D]">
                          <th className="py-2.5 pr-4">Subject</th>
                          <th className="py-2.5 pr-4">Term</th>
                          <th className="py-2.5 pr-4 text-right">CA (40)</th>
                          <th className="py-2.5 pr-4 text-right">Exam (60)</th>
                          <th className="py-2.5 pr-4 text-right">Total</th>
                          <th className="py-2.5">Grade</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#0B1F3A]/10">
                        {childResults.map((r) => (
                          <tr key={r.id}>
                            <td className="py-3 pr-4 font-semibold text-[#0B1F3A]">
                              {r.subjects?.name || 'Subject'}
                            </td>
                            <td className="py-3 pr-4 text-[#4B5970]">{r.term}</td>
                            <td className="py-3 pr-4 text-right tabular-nums">{r.ca_score}</td>
                            <td className="py-3 pr-4 text-right tabular-nums">{r.exam_score}</td>
                            <td className="py-3 pr-4 text-right font-bold tabular-nums">
                              {r.total_score}
                            </td>
                            <td className="py-3 font-semibold text-[#0B1F3A]">
                              {r.grade} · {r.remarks}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Homework */}
              <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 sm:p-6">
                <div className="flex items-center gap-2.5 mb-4">
                  <BookOpen className="w-5 h-5 text-[#9A7222]" />
                  <h3 className="font-display text-xl font-bold text-[#0B1F3A]">{t.homework}</h3>
                </div>
                {childAssignments.length === 0 ? (
                  <p className="text-sm text-[#5A677D]">{t.noHomework}</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {childAssignments.map((hw) => (
                      <div key={hw.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[#9A7222]">
                            {hw.subjects?.name} · {t.due}: {formatDate(hw.due_date)}
                          </p>
                          <p className="text-base font-bold text-[#0B1F3A]">{hw.title}</p>
                          <p className="text-sm text-[#4B5970] mt-0.5">{hw.description}</p>
                        </div>
                        <ListenButton
                          speakKey={`hw-${hw.id}`}
                          text={`Homework for ${hw.subjects?.name || 'class'}: ${hw.title}. ${hw.description}. Due on ${formatDate(hw.due_date)}.`}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Daily Attendance Log */}
              <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 sm:p-6">
                <div className="flex items-center gap-2.5 mb-4">
                  <UserCheck className="w-5 h-5 text-[#15803D]" />
                  <h3 className="font-display text-xl font-bold text-[#0B1F3A]">{t.attendance}</h3>
                </div>
                {childAttendance.length === 0 ? (
                  <p className="text-sm text-[#5A677D]">{t.noAttendance}</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {childAttendance.slice(0, 20).map((att) => (
                      <div key={att.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-[#0B1F3A]">
                            {formatDate(att.date)}
                          </p>
                          {att.remarks && <p className="text-xs text-[#5A677D]">{att.remarks}</p>}
                        </div>
                        <span
                          className={`text-xs font-bold capitalize ${
                            att.status === 'present'
                              ? 'text-[#15803D]'
                              : att.status === 'late'
                              ? 'text-[#B45309]'
                              : 'text-[#B91C1C]'
                          }`}
                        >
                          {att.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* FEES & VERIFIED PAYMENT HISTORY TAB */}
          {activeTab === 'fees' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">{t.totalDue}</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0B1F3A]">
                    {formatGHS(totalDue)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">{t.totalPaid}</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#15803D]">
                    {formatGHS(totalPaid)}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">{t.balance}</p>
                  <p
                    className={`mt-1 text-2xl font-bold font-mono-tabular ${
                      balance > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                    }`}
                  >
                    {formatGHS(balance)}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 sm:p-6">
                <h3 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">{t.fees}</h3>
                {childFees.length === 0 ? (
                  <p className="text-sm text-[#5A677D]">{t.noFees}</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {childFees.map((f) => {
                      const rem = Math.max(0, Number(f.amount_due) - Number(f.amount_paid));
                      return (
                        <div key={f.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <p className="text-xs text-[#5A677D]">
                              {f.term} · {t.due}: {formatDate(f.due_date)}
                            </p>
                            <p className="text-base font-bold text-[#0B1F3A]">{f.title}</p>
                            <p className="text-xs text-[#4B5970]">
                              Billed: {formatGHS(f.amount_due)} · Paid: {formatGHS(f.amount_paid)}
                            </p>
                          </div>
                          <div className="text-left sm:text-right">
                            <p
                              className={`text-base font-bold font-mono-tabular ${
                                rem > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'
                              }`}
                            >
                              {rem > 0 ? `${formatGHS(rem)} left` : 'Paid in full'}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 sm:p-6">
                <h3 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">
                  {t.paymentHistory}
                </h3>
                {childPayments.length === 0 ? (
                  <p className="text-sm text-[#5A677D]">{t.noPayments}</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {childPayments.map((p) => (
                      <div key={p.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#0B1F3A]">
                            {p.fees?.title || 'School Fee Payment'} · {formatGHS(p.amount)}
                          </p>
                          <p className="text-xs text-[#5A677D]">
                            {formatDate(p.payment_date)} · {p.payment_method} · Ref:{' '}
                            <span className="font-mono">{p.reference_number}</span>
                          </p>
                        </div>
                        <div className="text-left sm:text-right">
                          <span
                            className={`text-xs font-bold ${
                              p.status === 'verified'
                                ? 'text-[#15803D]'
                                : p.status === 'pending'
                                ? 'text-[#B45309]'
                                : 'text-[#B91C1C]'
                            }`}
                          >
                            {p.status === 'verified'
                              ? `${t.verified}${p.receipt_number ? ` · ${p.receipt_number}` : ''}`
                              : p.status === 'pending'
                              ? t.pending
                              : t.rejected}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
};
