import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CalendarCheck,
  FileUp,
  Home,
  Loader2,
  Megaphone,
  MessageSquare,
  Save,
  Settings,
  Users,
} from 'lucide-react';
import type { LanguageCode, SchoolSettings, UserProfile } from '../../types';
import { apiRequest, ApiError, formatDate } from '../../utils/api';
import { CommunicationsView } from '../CommunicationsView';
import { DashboardShell, type NavTab } from '../DashboardShell';
import { SettingsView } from '../SettingsView';

interface TeacherDashboardProps {
  token: string;
  profile: UserProfile;
  language: LanguageCode;
  schoolSettings?: SchoolSettings | null;
  onLanguageChange: (lang: LanguageCode) => void;
  onProfileUpdated: (p: UserProfile) => void;
  onLogout: () => void;
}

interface TeacherData {
  classes: Array<{ id: string; name: string; level: string; room?: string | null }>;
  subjectAssignments: Array<{
    id: string;
    class_id: string;
    subject_id: string;
    classes?: { id: string; name: string };
    subjects?: { id: string; name: string; code: string };
  }>;
  students: Array<{
    id: string;
    admission_number: string;
    first_name: string;
    last_name: string;
    class_id: string;
    classes?: { id: string; name: string } | null;
  }>;
  attendance: Array<{
    id: string;
    student_id: string;
    class_id: string;
    date: string;
    status: string;
    students?: { first_name: string; last_name: string; admission_number: string } | null;
  }>;
  results: Array<{
    id: string;
    student_id: string;
    class_id: string;
    term: string;
    ca_score: number;
    exam_score: number;
    total_score: number;
    grade: string;
    published: boolean;
    students?: { first_name: string; last_name: string } | null;
    subjects?: { name: string; code: string } | null;
  }>;
  assignments: Array<{
    id: string;
    title: string;
    description: string;
    due_date: string;
    classes?: { name: string } | null;
    subjects?: { name: string } | null;
  }>;
  materials: Array<{
    id: string;
    title: string;
    material_type: string;
    signed_file_url?: string | null;
    classes?: { name: string } | null;
    subjects?: { name: string } | null;
  }>;
  timetable: Array<{
    id: string;
    day_of_week: string;
    start_time: string;
    end_time: string;
    room?: string | null;
    classes?: { name: string } | null;
    subjects?: { name: string } | null;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    body: string;
    created_at: string;
    classes?: { name: string } | null;
  }>;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  token,
  profile,
  language,
  schoolSettings,
  onLanguageChange,
  onProfileUpdated,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [data, setData] = useState<TeacherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Attendance form state
  const [attClassId, setAttClassId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attMap, setAttMap] = useState<Record<string, 'present' | 'absent' | 'late' | 'excused'>>({});
  const [savingAtt, setSavingAtt] = useState(false);

  // Results upload state
  const [resClassId, setResClassId] = useState('');
  const [resStudentId, setResStudentId] = useState('');
  const [resSubjectId, setResSubjectId] = useState('');
  const [resTerm, setResTerm] = useState('Term 1');
  const [caScore, setCaScore] = useState('25');
  const [examScore, setExamScore] = useState('45');
  const [resPublished, setResPublished] = useState(true);
  const [savingRes, setSavingRes] = useState(false);

  // Homework state
  const [hwClassId, setHwClassId] = useState('');
  const [hwSubjectId, setHwSubjectId] = useState('');
  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDueDate, setHwDueDate] = useState('');
  const [savingHw, setSavingHw] = useState(false);

  // Material upload state
  const [matClassId, setMatClassId] = useState('');
  const [matSubjectId, setMatSubjectId] = useState('');
  const [matTitle, setMatTitle] = useState('');
  const [matType, setMatType] = useState('document');
  const [matExternalUrl, setMatExternalUrl] = useState('');
  const [matFile, setMatFile] = useState<{ base64: string; name: string; mime: string } | null>(null);
  const [savingMat, setSavingMat] = useState(false);

  // Class announcement state
  const [annClassId, setAnnClassId] = useState('');
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [savingAnn, setSavingAnn] = useState(false);

  const tabs: NavTab[] = [
    { id: 'overview', label: 'Classes', icon: Home },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'results', label: 'Scores', icon: Award },
    { id: 'homework', label: 'Homework', icon: BookOpen },
    { id: 'materials', label: 'Materials', icon: FileUp },
    { id: 'announcements', label: 'Notices', icon: Megaphone },
    { id: 'messages', label: 'Parents', icon: MessageSquare },
    { id: 'timetable', label: 'Timetable', icon: Calendar },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<TeacherData>('/api/teacher/dashboard', { token });
      setData(res);
      const firstClass = res.classes[0]?.id || '';
      if (!attClassId && firstClass) setAttClassId(firstClass);
      if (!resClassId && firstClass) setResClassId(firstClass);
      if (!hwClassId && firstClass) setHwClassId(firstClass);
      if (!matClassId && firstClass) setMatClassId(firstClass);
      if (!annClassId && firstClass) setAnnClassId(firstClass);
      const firstSubject = res.subjectAssignments[0]?.subject_id || '';
      if (!resSubjectId && firstSubject) setResSubjectId(firstSubject);
      if (!hwSubjectId && firstSubject) setHwSubjectId(firstSubject);
      if (!matSubjectId && firstSubject) setMatSubjectId(firstSubject);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load teacher portal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [token]);

  const classStudentsForAtt = (data?.students ?? []).filter((s) => s.class_id === attClassId);
  const classStudentsForRes = (data?.students ?? []).filter((s) => s.class_id === resClassId);

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attClassId || classStudentsForAtt.length === 0) return;
    setSavingAtt(true);
    setFeedback(null);
    setError(null);
    try {
      const entries = classStudentsForAtt.map((s) => ({
        studentId: s.id,
        status: attMap[s.id] || 'present',
      }));
      await apiRequest('/api/teacher/attendance', {
        method: 'POST',
        token,
        body: { classId: attClassId, date: attDate, entries },
      });
      setFeedback(`Attendance saved for ${entries.length} student(s).`);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save attendance.');
    } finally {
      setSavingAtt(false);
    }
  };

  const handleSaveResult = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRes(true);
    setFeedback(null);
    setError(null);
    try {
      await apiRequest('/api/teacher/results', {
        method: 'POST',
        token,
        body: {
          studentId: resStudentId,
          classId: resClassId,
          subjectId: resSubjectId,
          term: resTerm,
          caScore: Number(caScore),
          examScore: Number(examScore),
          published: resPublished,
        },
      });
      setFeedback('Assessment and examination score saved.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save score.');
    } finally {
      setSavingRes(false);
    }
  };

  const handleCreateHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingHw(true);
    setFeedback(null);
    setError(null);
    try {
      await apiRequest('/api/teacher/assignments', {
        method: 'POST',
        token,
        body: {
          classId: hwClassId,
          subjectId: hwSubjectId,
          title: hwTitle,
          description: hwDesc,
          dueDate: hwDueDate,
        },
      });
      setHwTitle('');
      setHwDesc('');
      setFeedback('Homework posted to class.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to post homework.');
    } finally {
      setSavingHw(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setMatFile({ base64: reader.result, name: file.name, mime: file.type });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMat(true);
    setFeedback(null);
    setError(null);
    try {
      await apiRequest('/api/teacher/materials', {
        method: 'POST',
        token,
        body: {
          classId: matClassId,
          subjectId: matSubjectId,
          title: matTitle,
          materialType: matType,
          externalUrl: matExternalUrl || undefined,
          fileBase64: matFile?.base64,
          fileName: matFile?.name,
          mimeType: matFile?.mime,
        },
      });
      setMatTitle('');
      setMatExternalUrl('');
      setMatFile(null);
      setFeedback('Learning material uploaded.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to upload material.');
    } finally {
      setSavingMat(false);
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAnn(true);
    setFeedback(null);
    setError(null);
    try {
      await apiRequest('/api/teacher/announcements', {
        method: 'POST',
        token,
        body: { classId: annClassId, title: annTitle, body: annBody },
      });
      setAnnTitle('');
      setAnnBody('');
      setFeedback('Class announcement sent.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to post announcement.');
    } finally {
      setSavingAnn(false);
    }
  };

  const availableSubjects = Array.from(
    new Map(
      (data?.subjectAssignments ?? [])
        .filter((sa) => sa.subjects)
        .map((sa) => [sa.subjects!.id, sa.subjects!])
    ).values()
  );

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
          <span>Loading teacher workspace...</span>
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
          {error && (
            <div className="rounded-2xl bg-[#FEF2F2] border border-[#B91C1C]/20 p-4 text-sm text-[#991B1B]">
              {error}
            </div>
          )}
          {feedback && (
            <div className="rounded-2xl bg-[#F0FDF4] border border-[#15803D]/20 p-4 text-sm text-[#166534]">
              {feedback}
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">Assigned Classes</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0B1F3A]">
                    {data?.classes.length || 0}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">Registered Students</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0B1F3A]">
                    {data?.students.length || 0}
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">Subject Assignments</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0B1F3A]">
                    {data?.subjectAssignments.length || 0}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
                <div className="flex items-center gap-2.5 mb-4">
                  <Users className="w-5 h-5 text-[#9A7222]" />
                  <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
                    My Assigned Classes &amp; Students
                  </h2>
                </div>
                {!data?.classes.length ? (
                  <p className="text-sm text-[#5A677D]">
                    No classes have been assigned to you yet. Ask school administration to assign your
                    classes and subjects.
                  </p>
                ) : (
                  <div className="space-y-5">
                    {data.classes.map((cls) => {
                      const studentsInClass = data.students.filter((s) => s.class_id === cls.id);
                      return (
                        <div
                          key={cls.id}
                          className="rounded-2xl border border-[#0B1F3A]/10 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="text-base font-bold text-[#0B1F3A]">{cls.name}</h3>
                              <p className="text-xs text-[#5A677D]">
                                {cls.level} {cls.room ? `· Room ${cls.room}` : ''}
                              </p>
                            </div>
                            <span className="text-xs font-mono-tabular font-semibold text-[#9A7222]">
                              {studentsInClass.length} student(s)
                            </span>
                          </div>
                          {studentsInClass.length === 0 ? (
                            <p className="text-xs text-[#5A677D]">No students enrolled in this class yet.</p>
                          ) : (
                            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {studentsInClass.map((st) => (
                                <div
                                  key={st.id}
                                  className="px-3 py-2 rounded-xl bg-[#FAF8F3] text-xs flex items-center justify-between"
                                >
                                  <span className="font-semibold text-[#0B1F3A]">
                                    {st.first_name} {st.last_name}
                                  </span>
                                  <span className="font-mono text-[#5A677D]">{st.admission_number}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'attendance' && (
            <form
              onSubmit={handleSaveAttendance}
              className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6 space-y-5"
            >
              <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Record Attendance</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5">Class</label>
                  <select
                    value={attClassId}
                    onChange={(e) => setAttClassId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    {(data?.classes ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">Date</label>
                  <input
                    type="date"
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
              </div>

              {classStudentsForAtt.length === 0 ? (
                <p className="text-sm text-[#5A677D]">No students found in the selected class.</p>
              ) : (
                <div className="divide-y divide-[#0B1F3A]/10">
                  {classStudentsForAtt.map((s) => {
                    const current = attMap[s.id] || 'present';
                    return (
                      <div
                        key={s.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#0B1F3A]">
                            {s.first_name} {s.last_name}
                          </p>
                          <p className="text-xs font-mono text-[#5A677D]">{s.admission_number}</p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {(['present', 'absent', 'late', 'excused'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => setAttMap((prev) => ({ ...prev, [s.id]: st }))}
                              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                                current === st
                                  ? 'bg-[#0B1F3A] text-white'
                                  : 'bg-[#FAF8F3] border border-[#0B1F3A]/15 text-[#4B5970]'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                type="submit"
                disabled={savingAtt || classStudentsForAtt.length === 0}
                className="min-h-[44px] px-6 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {savingAtt ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save Class Attendance</span>
              </button>
            </form>
          )}

          {activeTab === 'results' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSaveResult}
                className="lg:col-span-5 bg-white rounded-2xl border border-[#0B1F3A]/10 p-6 space-y-4"
              >
                <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
                  Upload CA &amp; Exam Score
                </h2>

                <div>
                  <label className="block text-sm font-medium mb-1">Class</label>
                  <select
                    value={resClassId}
                    onChange={(e) => {
                      setResClassId(e.target.value);
                      setResStudentId('');
                    }}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    {(data?.classes ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Student</label>
                  <select
                    required
                    value={resStudentId}
                    onChange={(e) => setResStudentId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="">Select student</option>
                    {classStudentsForRes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.first_name} {s.last_name} ({s.admission_number})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Subject</label>
                  <select
                    required
                    value={resSubjectId}
                    onChange={(e) => setResSubjectId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="">Select subject</option>
                    {availableSubjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name} ({sub.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Term</label>
                    <select
                      value={resTerm}
                      onChange={(e) => setResTerm(e.target.value)}
                      className="w-full min-h-[44px] px-2.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                    >
                      <option value="Term 1">Term 1</option>
                      <option value="Term 2">Term 2</option>
                      <option value="Term 3">Term 3</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">CA (0–40)</label>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      required
                      value={caScore}
                      onChange={(e) => setCaScore(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Exam (0–60)</label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      required
                      value={examScore}
                      onChange={(e) => setExamScore(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm tabular-nums"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resPublished}
                    onChange={(e) => setResPublished(e.target.checked)}
                    className="w-4 h-4 accent-[#0B1F3A]"
                  />
                  <span>Publish immediately to parents &amp; student</span>
                </label>

                <button
                  type="submit"
                  disabled={savingRes}
                  className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                >
                  {savingRes ? 'Saving...' : 'Save Score'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
                <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">
                  Class Performance &amp; Recorded Scores
                </h2>
                {!data?.results.length ? (
                  <p className="text-sm text-[#5A677D]">No assessment or exam scores uploaded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#0B1F3A]/10 text-left text-xs text-[#5A677D]">
                          <th className="py-2 pr-3">Student</th>
                          <th className="py-2 pr-3">Subject</th>
                          <th className="py-2 pr-3 text-right">CA</th>
                          <th className="py-2 pr-3 text-right">Exam</th>
                          <th className="py-2 pr-3 text-right">Total</th>
                          <th className="py-2">Grade</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#0B1F3A]/10">
                        {data.results.map((r) => (
                          <tr key={r.id}>
                            <td className="py-2.5 pr-3 font-medium">
                              {r.students?.first_name} {r.students?.last_name}
                            </td>
                            <td className="py-2.5 pr-3 text-[#4B5970]">{r.subjects?.name}</td>
                            <td className="py-2.5 pr-3 text-right tabular-nums">{r.ca_score}</td>
                            <td className="py-2.5 pr-3 text-right tabular-nums">{r.exam_score}</td>
                            <td className="py-2.5 pr-3 text-right font-bold tabular-nums">
                              {r.total_score}
                            </td>
                            <td className="py-2.5 font-semibold">{r.grade}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'homework' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleCreateHomework}
                className="lg:col-span-5 bg-white rounded-2xl border border-[#0B1F3A]/10 p-6 space-y-4"
              >
                <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Create Homework</h2>
                <div>
                  <label className="block text-sm font-medium mb-1">Class</label>
                  <select
                    required
                    value={hwClassId}
                    onChange={(e) => setHwClassId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    {(data?.classes ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Subject</label>
                  <select
                    required
                    value={hwSubjectId}
                    onChange={(e) => setHwSubjectId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="">Select subject</option>
                    {availableSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={hwTitle}
                    onChange={(e) => setHwTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Instructions</label>
                  <textarea
                    rows={3}
                    required
                    value={hwDesc}
                    onChange={(e) => setHwDesc(e.target.value)}
                    className="w-full p-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={hwDueDate}
                    onChange={(e) => setHwDueDate(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingHw}
                  className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                >
                  {savingHw ? 'Posting...' : 'Post Homework'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
                <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">
                  Posted Assignments
                </h2>
                {!data?.assignments.length ? (
                  <p className="text-sm text-[#5A677D]">No homework posted yet.</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {data.assignments.map((hw) => (
                      <div key={hw.id} className="py-3.5 first:pt-0 last:pb-0">
                        <p className="text-xs font-semibold text-[#9A7222]">
                          {hw.classes?.name} · {hw.subjects?.name} · Due {formatDate(hw.due_date)}
                        </p>
                        <p className="text-base font-bold text-[#0B1F3A] mt-0.5">{hw.title}</p>
                        <p className="text-sm text-[#4B5970] mt-1">{hw.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'materials' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleUploadMaterial}
                className="lg:col-span-5 bg-white rounded-2xl border border-[#0B1F3A]/10 p-6 space-y-4"
              >
                <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
                  Upload Learning Material
                </h2>
                <div>
                  <label className="block text-sm font-medium mb-1">Class</label>
                  <select
                    required
                    value={matClassId}
                    onChange={(e) => setMatClassId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    {(data?.classes ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Subject</label>
                  <select
                    required
                    value={matSubjectId}
                    onChange={(e) => setMatSubjectId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="">Select subject</option>
                    {availableSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={matTitle}
                    onChange={(e) => setMatTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Type</label>
                  <select
                    value={matType}
                    onChange={(e) => setMatType(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="document">Document / Notes</option>
                    <option value="worksheet">Worksheet</option>
                    <option value="video">Video Resource</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Upload File (PDF, Doc, Image)</label>
                  <input
                    type="file"
                    onChange={handleFileChange}
                    className="w-full text-xs text-[#4B5970] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#FAF8F3] file:font-semibold file:text-[#0B1F3A]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Or External Link (https://)</label>
                  <input
                    type="url"
                    value={matExternalUrl}
                    onChange={(e) => setMatExternalUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingMat}
                  className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                >
                  {savingMat ? 'Uploading...' : 'Upload Material'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
                <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">
                  Uploaded Materials
                </h2>
                {!data?.materials.length ? (
                  <p className="text-sm text-[#5A677D]">No learning materials uploaded yet.</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {data.materials.map((m) => (
                      <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-[#9A7222]">
                            {m.classes?.name} · {m.subjects?.name}
                          </p>
                          <p className="text-sm font-bold text-[#0B1F3A]">{m.title}</p>
                        </div>
                        {m.signed_file_url && (
                          <a
                            href={m.signed_file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-semibold text-[#0B1F3A] underline"
                          >
                            Open
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'announcements' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={handlePostAnnouncement}
                className="lg:col-span-5 bg-white rounded-2xl border border-[#0B1F3A]/10 p-6 space-y-4"
              >
                <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
                  Send Class Announcement
                </h2>
                <div>
                  <label className="block text-sm font-medium mb-1">Class</label>
                  <select
                    required
                    value={annClassId}
                    onChange={(e) => setAnnClassId(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    {(data?.classes ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Title</label>
                  <input
                    type="text"
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Announcement</label>
                  <textarea
                    rows={4}
                    required
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    className="w-full p-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingAnn}
                  className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                >
                  {savingAnn ? 'Sending...' : 'Post Announcement'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
                <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">
                  Recent Notices
                </h2>
                {!data?.announcements.length ? (
                  <p className="text-sm text-[#5A677D]">No notices posted yet.</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {data.announcements.map((a) => (
                      <div key={a.id} className="py-3.5 first:pt-0 last:pb-0">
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
            </div>
          )}

          {activeTab === 'timetable' && (
            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
              <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">
                Teaching Timetable
              </h2>
              {!data?.timetable.length ? (
                <p className="text-sm text-[#5A677D]">No teaching timetable periods scheduled yet.</p>
              ) : (
                <div className="divide-y divide-[#0B1F3A]/10">
                  {data.timetable.map((slot) => (
                    <div key={slot.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#9A7222]">{slot.day_of_week}</p>
                        <p className="text-sm font-bold text-[#0B1F3A]">
                          {slot.classes?.name} · {slot.subjects?.name}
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
        </div>
      )}
    </DashboardShell>
  );
};
