import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CalendarCheck,
  ExternalLink,
  FileText,
  Home,
  Loader2,
  Megaphone,
  Settings,
} from 'lucide-react';
import type { LanguageCode, SchoolSettings, UserProfile } from '../../types';
import { apiRequest, ApiError, formatDate } from '../../utils/api';
import { DashboardShell, type NavTab } from '../DashboardShell';
import { SettingsView } from '../SettingsView';

interface StudentDashboardProps {
  token: string;
  profile: UserProfile;
  language: LanguageCode;
  schoolSettings?: SchoolSettings | null;
  onLanguageChange: (lang: LanguageCode) => void;
  onProfileUpdated: (p: UserProfile) => void;
  onLogout: () => void;
}

interface StudentData {
  student: {
    id: string;
    admission_number: string;
    first_name: string;
    last_name: string;
    classes?: {
      id: string;
      name: string;
      level: string;
      room?: string | null;
      class_teacher?: { full_name: string } | null;
    } | null;
  } | null;
  attendance: Array<{ id: string; date: string; status: string; remarks?: string | null }>;
  results: Array<{
    id: string;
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
    title: string;
    description: string;
    due_date: string;
    max_score?: number;
    subjects?: { name: string; code: string } | null;
    teacher?: { full_name: string } | null;
  }>;
  materials: Array<{
    id: string;
    title: string;
    description?: string | null;
    material_type: string;
    signed_file_url?: string | null;
    file_name?: string | null;
    subjects?: { name: string; code: string } | null;
  }>;
  timetable: Array<{
    id: string;
    day_of_week: string;
    start_time: string;
    end_time: string;
    room?: string | null;
    subjects?: { name: string; code: string } | null;
    teacher?: { full_name: string } | null;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    created_at: string;
    classes?: { name: string } | null;
  }>;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  token,
  profile,
  language,
  schoolSettings,
  onLanguageChange,
  onProfileUpdated,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [data, setData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const tabs: NavTab[] = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'homework', label: 'Homework', icon: BookOpen },
    { id: 'materials', label: 'Materials', icon: FileText },
    { id: 'results', label: 'Results', icon: Award },
    { id: 'timetable', label: 'Timetable', icon: Calendar },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'announcements', label: 'Notices', icon: Megaphone },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiRequest<StudentData>('/api/student/dashboard', { token })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Unable to load student portal.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const presentCount = (data?.attendance ?? []).filter((a) => a.status === 'present').length;
  const totalAtt = (data?.attendance ?? []).length;
  const avgScore =
    data && data.results.length > 0
      ? Math.round(
          data.results.reduce((s, r) => s + Number(r.total_score || 0), 0) / data.results.length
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
          <span>Loading your student workspace...</span>
        </div>
      ) : error ? (
        <div className="rounded-2xl bg-[#FEF2F2] border border-[#B91C1C]/20 p-5 text-sm text-[#991B1B]">
          {error}
        </div>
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
      ) : !data?.student ? (
        <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-8 text-center">
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
            Student Enrollment Pending
          </h2>
          <p className="mt-2 text-sm text-[#4B5970]">
            Your login account is active, but your student record has not been linked to a class yet.
            Please contact school administration.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {activeTab === 'overview' && (
            <>
              <div className="bg-white rounded-3xl border border-[#0B1F3A]/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#9A7222]">
                    {data.student.admission_number} · {data.student.classes?.name || 'Unassigned Class'}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#0B1F3A] mt-0.5">
                    {data.student.first_name} {data.student.last_name}
                  </h2>
                  {data.student.classes?.class_teacher && (
                    <p className="text-sm text-[#4B5970] mt-1">
                      Class Teacher: {data.student.classes.class_teacher.full_name}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">Academic Average</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0B1F3A]">
                    {avgScore !== null ? `${avgScore}%` : '—'}
                  </p>
                  <p className="mt-1 text-xs text-[#5A677D]">
                    {data.results.length} published result(s)
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">Homework Tasks</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0B1F3A]">
                    {data.assignments.length}
                  </p>
                  <p className="mt-1 text-xs text-[#5A677D]">Active class assignments</p>
                </div>
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">Attendance Record</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#15803D]">
                    {totalAtt > 0 ? `${presentCount}/${totalAtt}` : '—'}
                  </p>
                  <p className="mt-1 text-xs text-[#5A677D]">Days marked present</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
                <h3 className="font-display text-lg font-bold text-[#0B1F3A] mb-3">
                  Latest Announcements
                </h3>
                {data.announcements.length === 0 ? (
                  <p className="text-sm text-[#5A677D]">No announcements posted yet.</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {data.announcements.slice(0, 5).map((a) => (
                      <div key={a.id} className="py-3 first:pt-0 last:pb-0">
                        <p className="text-xs text-[#5A677D]">
                          {a.classes?.name || 'Whole School'} · {formatDate(a.created_at)}
                        </p>
                        <p className="text-sm font-bold text-[#0B1F3A] mt-0.5">{a.title}</p>
                        <p className="text-sm text-[#4B5970] mt-1">{a.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'homework' && (
            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
              <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">Homework</h2>
              {data.assignments.length === 0 ? (
                <p className="text-sm text-[#5A677D]">No homework has been posted for your class yet.</p>
              ) : (
                <div className="divide-y divide-[#0B1F3A]/10">
                  {data.assignments.map((hw) => (
                    <div key={hw.id} className="py-4 first:pt-0 last:pb-0">
                      <p className="text-xs font-semibold text-[#9A7222]">
                        {hw.subjects?.name} · Due {formatDate(hw.due_date)} ·{' '}
                        {hw.teacher?.full_name || 'Teacher'}
                      </p>
                      <h3 className="text-base font-bold text-[#0B1F3A] mt-0.5">{hw.title}</h3>
                      <p className="text-sm text-[#4B5970] mt-1 leading-relaxed">{hw.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'materials' && (
            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
              <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">
                Learning Materials
              </h2>
              {data.materials.length === 0 ? (
                <p className="text-sm text-[#5A677D]">No learning materials uploaded yet.</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {data.materials.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-[#0B1F3A]/10 p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#9A7222]">
                          {m.subjects?.name} · {m.material_type}
                        </p>
                        <h3 className="text-base font-bold text-[#0B1F3A] mt-0.5">{m.title}</h3>
                        {m.description && (
                          <p className="text-xs text-[#4B5970] mt-1">{m.description}</p>
                        )}
                      </div>
                      {m.signed_file_url && (
                        <a
                          href={m.signed_file_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-4 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#143058]"
                        >
                          <span>Open Material</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'results' && (
            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
              <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">
                Examination Results
              </h2>
              {data.results.length === 0 ? (
                <p className="text-sm text-[#5A677D]">No published examination results yet.</p>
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
                      {data.results.map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 pr-4 font-semibold text-[#0B1F3A]">
                            {r.subjects?.name}
                          </td>
                          <td className="py-3 pr-4 text-[#4B5970]">{r.term}</td>
                          <td className="py-3 pr-4 text-right tabular-nums">{r.ca_score}</td>
                          <td className="py-3 pr-4 text-right tabular-nums">{r.exam_score}</td>
                          <td className="py-3 pr-4 text-right font-bold tabular-nums">
                            {r.total_score}
                          </td>
                          <td className="py-3 font-semibold">
                            {r.grade} · {r.remarks}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'timetable' && (
            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
              <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">Class Timetable</h2>
              {data.timetable.length === 0 ? (
                <p className="text-sm text-[#5A677D]">No timetable periods scheduled yet.</p>
              ) : (
                <div className="divide-y divide-[#0B1F3A]/10">
                  {data.timetable.map((slot) => (
                    <div key={slot.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#9A7222]">{slot.day_of_week}</p>
                        <p className="text-sm font-bold text-[#0B1F3A]">
                          {slot.subjects?.name} · {slot.teacher?.full_name || 'Staff'}
                        </p>
                      </div>
                      <p className="text-xs font-mono-tabular text-[#4B5970]">
                        {slot.start_time.slice(0, 5)} – {slot.end_time.slice(0, 5)}
                        {slot.room ? ` · Room ${slot.room}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'attendance' && (
            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
              <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">
                Attendance History
              </h2>
              {data.attendance.length === 0 ? (
                <p className="text-sm text-[#5A677D]">No attendance entries recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#0B1F3A]/10">
                  {data.attendance.map((att) => (
                    <div key={att.id} className="py-3 flex items-center justify-between">
                      <span className="text-sm font-medium text-[#0B1F3A]">
                        {formatDate(att.date)}
                      </span>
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
          )}

          {activeTab === 'announcements' && (
            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
              <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">
                School Announcements
              </h2>
              {data.announcements.length === 0 ? (
                <p className="text-sm text-[#5A677D]">No announcements posted yet.</p>
              ) : (
                <div className="divide-y divide-[#0B1F3A]/10">
                  {data.announcements.map((a) => (
                    <div key={a.id} className="py-4 first:pt-0 last:pb-0">
                      <p className="text-xs text-[#5A677D]">
                        {a.classes?.name || 'Whole School'} · {formatDate(a.created_at)}
                      </p>
                      <h3 className="text-base font-bold text-[#0B1F3A] mt-0.5">{a.title}</h3>
                      <p className="text-sm text-[#4B5970] mt-1">{a.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
};
