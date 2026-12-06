import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck,
  CreditCard,
  GraduationCap,
  Home,
  Loader2,
  Megaphone,
  MessageSquare,
  Settings,
  Shield,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import type { LanguageCode, SchoolSettings, UserProfile } from '../../types';
import { apiRequest, ApiError, formatDate, formatGHS } from '../../utils/api';
import { CommunicationsView } from '../CommunicationsView';
import { DashboardShell, type NavTab } from '../DashboardShell';
import { SettingsView } from '../SettingsView';
import { AdminFinanceSection } from './AdminFinanceSection';

interface AdminDashboardProps {
  token: string;
  profile: UserProfile;
  language: LanguageCode;
  schoolSettings?: SchoolSettings | null;
  onLanguageChange: (lang: LanguageCode) => void;
  onProfileUpdated: (p: UserProfile) => void;
  onSchoolSettingsUpdated: (s: SchoolSettings) => void;
  onLogout: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  token,
  profile,
  language,
  schoolSettings,
  onLanguageChange,
  onProfileUpdated,
  onSchoolSettingsUpdated,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Core datasets
  const [overview, setOverview] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [parents, setParents] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [teacherAssignments, setTeacherAssignments] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [academicYears, setAcademicYears] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [fees, setFees] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [timetables, setTimetables] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);

  // Search & filters
  const [studentSearch, setStudentSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('');
  const [attClassFilter, setAttClassFilter] = useState('');

  // Form states
  const [stuForm, setStuForm] = useState({
    admissionNumber: '',
    firstName: '',
    lastName: '',
    gender: 'Female',
    dateOfBirth: '',
    classId: '',
    guardianName: '',
    guardianPhone: '',
    portalEmail: '',
    portalPassword: '',
  });
  const [staffForm, setStaffForm] = useState({
    staffCode: '',
    fullName: '',
    email: '',
    phone: '',
    department: 'Academics',
    jobTitle: 'Class Teacher',
    isTeacher: true,
    qualification: '',
    portalPassword: '',
  });
  const [parentForm, setParentForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    occupation: '',
    preferredLanguage: 'en',
    password: '',
    studentId: '',
    relationship: 'Parent',
  });
  const [linkForm, setLinkForm] = useState({ parentId: '', studentId: '', relationship: 'Parent' });
  const [classForm, setClassForm] = useState({
    name: '',
    level: 'Primary',
    room: '',
    classTeacherId: '',
    capacity: '35',
  });
  const [subjectForm, setSubjectForm] = useState({ name: '', code: '' });
  const [assignForm, setAssignForm] = useState({ teacherId: '', classId: '', subjectId: '' });
  const [yearForm, setYearForm] = useState({
    name: '2026/2027',
    term: 'Term 1',
    startDate: '',
    endDate: '',
    isCurrent: true,
  });
  const [ttForm, setTtForm] = useState({
    classId: '',
    subjectId: '',
    teacherId: '',
    dayOfWeek: 'Monday',
    startTime: '08:00',
    endTime: '09:00',
    room: '',
  });
  const [annForm, setAnnForm] = useState({
    title: '',
    titleTw: '',
    body: '',
    bodyTw: '',
    scope: 'school',
    classId: '',
    isUrgent: false,
  });
  const [schoolForm, setSchoolForm] = useState({
    schoolName: schoolSettings?.school_name || 'Lion of Judah International School',
    motto: schoolSettings?.motto || 'Connecting our school, parents, teachers and students.',
    contactEmail: schoolSettings?.contact_email || '',
    contactPhone: schoolSettings?.contact_phone || '',
    address: schoolSettings?.address || '',
    crestBase64: '',
    crestMimeType: '',
  });

  const tabs: NavTab[] = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'students', label: 'Students', icon: GraduationCap },
    { id: 'staff', label: 'Staff & Teachers', icon: UserCheck },
    { id: 'parents', label: 'Parents', icon: Users },
    { id: 'classes', label: 'Classes & Years', icon: Building2 },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'results', label: 'Results & Work', icon: Award },
    { id: 'finance', label: 'Fees & Reports', icon: CreditCard },
    { id: 'timetable', label: 'Timetable', icon: Calendar },
    { id: 'announcements', label: 'Announcements', icon: Megaphone },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'users', label: 'Users & Crest', icon: Shield },
    { id: 'settings', label: 'My Settings', icon: Settings },
  ];

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [
        ovRes,
        stuRes,
        stfRes,
        parRes,
        clsRes,
        yrRes,
        attRes,
        resRes,
        hwRes,
        finRes,
        ttRes,
        annRes,
        usrRes,
      ] = await Promise.all([
        apiRequest<any>('/api/admin/overview', { token }),
        apiRequest<{ students: any[] }>('/api/admin/students', { token }),
        apiRequest<{ staff: any[] }>('/api/admin/staff', { token }),
        apiRequest<{ parents: any[] }>('/api/admin/parents', { token }),
        apiRequest<any>('/api/admin/classes', { token }),
        apiRequest<{ academicYears: any[] }>('/api/admin/academic-years', { token }),
        apiRequest<{ attendance: any[] }>('/api/admin/attendance', { token }),
        apiRequest<{ results: any[] }>('/api/admin/results', { token }),
        apiRequest<{ assignments: any[] }>('/api/admin/assignments', { token }),
        apiRequest<{ fees: any[]; payments: any[] }>('/api/admin/finance', { token }),
        apiRequest<{ timetables: any[] }>('/api/admin/timetables', { token }),
        apiRequest<{ announcements: any[] }>('/api/admin/announcements', { token }),
        apiRequest<{ users: any[] }>('/api/admin/users', { token }),
      ]);

      setOverview(ovRes);
      setStudents(stuRes.students);
      setStaff(stfRes.staff);
      setParents(parRes.parents);
      setClasses(clsRes.classes);
      setSubjects(clsRes.subjects);
      setTeacherAssignments(clsRes.teacherAssignments);
      setTeachers(clsRes.teachers);
      setAcademicYears(yrRes.academicYears);
      setAttendance(attRes.attendance);
      setResults(resRes.results);
      setAssignments(hwRes.assignments);
      setFees(finRes.fees);
      setPayments(finRes.payments);
      setTimetables(ttRes.timetables);
      setAnnouncements(annRes.announcements);
      setUsers(usrRes.users);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load administration data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [token]);

  const runAction = async (fn: () => Promise<void>, successMessage: string) => {
    setError(null);
    setFeedback(null);
    try {
      await fn();
      setFeedback(successMessage);
      await loadAll();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Operation failed.');
    }
  };

  const filteredStudents = students.filter((s) => {
    const matchesClass = !studentClassFilter || s.class_id === studentClassFilter;
    const q = studentSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      `${s.first_name} ${s.last_name} ${s.admission_number} ${s.guardian_name || ''}`
        .toLowerCase()
        .includes(q);
    return matchesClass && matchesSearch;
  });

  const filteredAttendance = attendance.filter(
    (a) => !attClassFilter || a.class_id === attClassFilter
  );

  const handleCrestFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setSchoolForm((prev) => ({
          ...prev,
          crestBase64: reader.result as string,
          crestMimeType: file.type,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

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
      {loading && !overview ? (
        <div className="py-20 flex items-center justify-center gap-2 text-sm text-[#4B5970]">
          <Loader2 className="w-5 h-5 animate-spin text-[#0B1F3A]" />
          <span>Loading school administration console...</span>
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

          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">Students</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0B1F3A]">
                    {overview?.counts?.totalStudents ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#5A677D]">
                    {overview?.counts?.activeStudents ?? 0} active
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">Teachers &amp; Staff</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0B1F3A]">
                    {overview?.counts?.totalStaff ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#5A677D]">
                    {overview?.counts?.totalTeachers ?? 0} teaching staff
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">Parents &amp; Classes</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0B1F3A]">
                    {overview?.counts?.totalParents ?? 0} / {overview?.counts?.totalClasses ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#5A677D]">
                    {overview?.counts?.totalSubjects ?? 0} subjects configured
                  </p>
                </div>
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <p className="text-xs text-[#5A677D]">Verified Fee Collection</p>
                  <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#15803D]">
                    {formatGHS(overview?.finance?.totalFeesCollected ?? 0)}
                  </p>
                  <p className="mt-1 text-xs text-[#B91C1C]">
                    Outstanding: {formatGHS(overview?.finance?.outstandingBalance ?? 0)}
                  </p>
                </div>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
                  <h2 className="font-display text-lg font-bold text-[#0B1F3A] mb-3">
                    Quick Setup Checklist
                  </h2>
                  <div className="space-y-2.5 text-sm text-[#3E4C63]">
                    <p>1. Set up your current Academic Year &amp; Term in Classes &amp; Years.</p>
                    <p>2. Create Classes and Subjects, then register Teachers &amp; Staff.</p>
                    <p>3. Register Students and link Parents so families can view progress.</p>
                    <p>4. Issue term School Fees and verify incoming payments.</p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
                  <h2 className="font-display text-lg font-bold text-[#0B1F3A] mb-3">
                    Recent Announcements
                  </h2>
                  {announcements.length === 0 ? (
                    <p className="text-sm text-[#5A677D]">No announcements published yet.</p>
                  ) : (
                    <div className="divide-y divide-[#0B1F3A]/10">
                      {announcements.slice(0, 4).map((a) => (
                        <div key={a.id} className="py-2.5 first:pt-0 last:pb-0">
                          <p className="text-xs text-[#5A677D]">
                            {a.scope} · {formatDate(a.created_at)}
                          </p>
                          <p className="text-sm font-semibold text-[#0B1F3A]">{a.title}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STUDENTS */}
          {activeTab === 'students' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest('/api/admin/students', {
                      method: 'POST',
                      token,
                      body: stuForm,
                    });
                    setStuForm({
                      admissionNumber: '',
                      firstName: '',
                      lastName: '',
                      gender: 'Female',
                      dateOfBirth: '',
                      classId: '',
                      guardianName: '',
                      guardianPhone: '',
                      portalEmail: '',
                      portalPassword: '',
                    });
                  }, 'Student registered successfully.');
                }}
                className="lg:col-span-4 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-3"
              >
                <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                  Register New Student
                </h2>
                <input
                  type="text"
                  required
                  placeholder="Admission No. (e.g. LOJIS-2026-001)"
                  value={stuForm.admissionNumber}
                  onChange={(e) => setStuForm({ ...stuForm, admissionNumber: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm font-mono"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="First name"
                    value={stuForm.firstName}
                    onChange={(e) => setStuForm({ ...stuForm, firstName: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Last name"
                    value={stuForm.lastName}
                    onChange={(e) => setStuForm({ ...stuForm, lastName: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={stuForm.gender}
                    onChange={(e) => setStuForm({ ...stuForm, gender: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                  <input
                    type="date"
                    value={stuForm.dateOfBirth}
                    onChange={(e) => setStuForm({ ...stuForm, dateOfBirth: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
                <select
                  value={stuForm.classId}
                  onChange={(e) => setStuForm({ ...stuForm, classId: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                >
                  <option value="">Assign Class (optional)</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Guardian Name"
                  value={stuForm.guardianName}
                  onChange={(e) => setStuForm({ ...stuForm, guardianName: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <input
                  type="tel"
                  placeholder="Guardian Phone"
                  value={stuForm.guardianPhone}
                  onChange={(e) => setStuForm({ ...stuForm, guardianPhone: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <div className="pt-2 border-t border-[#0B1F3A]/10 space-y-2">
                  <p className="text-xs font-semibold text-[#5A677D]">
                    Optional Student Portal Login
                  </p>
                  <input
                    type="email"
                    placeholder="Student Portal Email"
                    value={stuForm.portalEmail}
                    onChange={(e) => setStuForm({ ...stuForm, portalEmail: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                  <input
                    type="password"
                    placeholder="Initial Password (8+ chars)"
                    value={stuForm.portalPassword}
                    onChange={(e) => setStuForm({ ...stuForm, portalPassword: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                >
                  Register Student
                </button>
              </form>

              <div className="lg:col-span-8 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                    Student Directory ({filteredStudents.length})
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="search"
                      placeholder="Search name or ID..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      className="min-h-[40px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                    />
                    <select
                      value={studentClassFilter}
                      onChange={(e) => setStudentClassFilter(e.target.value)}
                      className="min-h-[40px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                    >
                      <option value="">All Classes</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredStudents.length === 0 ? (
                  <p className="text-sm text-[#5A677D] py-10 text-center">
                    No student records yet. Use the registration form to enroll your first student.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#0B1F3A]/10 text-left text-xs text-[#5A677D]">
                          <th className="py-2 pr-3">ID</th>
                          <th className="py-2 pr-3">Name</th>
                          <th className="py-2 pr-3">Class</th>
                          <th className="py-2 pr-3">Guardian</th>
                          <th className="py-2">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#0B1F3A]/10">
                        {filteredStudents.map((s) => (
                          <tr key={s.id}>
                            <td className="py-2.5 pr-3 font-mono text-xs">{s.admission_number}</td>
                            <td className="py-2.5 pr-3 font-semibold">
                              {s.first_name} {s.last_name}
                            </td>
                            <td className="py-2.5 pr-3 text-[#4B5970]">
                              {s.classes?.name || 'Unassigned'}
                            </td>
                            <td className="py-2.5 pr-3 text-xs text-[#5A677D]">
                              {s.guardian_name || '—'} {s.guardian_phone ? `· ${s.guardian_phone}` : ''}
                            </td>
                            <td className="py-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(
                                    () =>
                                      apiRequest(`/api/admin/students/${s.id}`, {
                                        method: 'PATCH',
                                        token,
                                        body: { isActive: !s.is_active },
                                      }),
                                    `Student ${s.is_active ? 'deactivated' : 'reactivated'}.`
                                  )
                                }
                                className={`text-xs font-semibold cursor-pointer ${
                                  s.is_active ? 'text-[#B91C1C]' : 'text-[#15803D]'
                                }`}
                              >
                                {s.is_active ? 'Deactivate' : 'Activate'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STAFF & TEACHERS */}
          {activeTab === 'staff' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest('/api/admin/staff', {
                      method: 'POST',
                      token,
                      body: staffForm,
                    });
                    setStaffForm({
                      staffCode: '',
                      fullName: '',
                      email: '',
                      phone: '',
                      department: 'Academics',
                      jobTitle: 'Class Teacher',
                      isTeacher: true,
                      qualification: '',
                      portalPassword: '',
                    });
                  }, 'Staff record created.');
                }}
                className="lg:col-span-4 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-3"
              >
                <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                  Add Teacher or Staff
                </h2>
                <input
                  type="text"
                  required
                  placeholder="Staff Code (e.g. STF-001)"
                  value={staffForm.staffCode}
                  onChange={(e) => setStaffForm({ ...staffForm, staffCode: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={staffForm.fullName}
                  onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Department"
                  value={staffForm.department}
                  onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="Job Title"
                  value={staffForm.jobTitle}
                  onChange={(e) => setStaffForm({ ...staffForm, jobTitle: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={staffForm.phone}
                  onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={staffForm.isTeacher}
                    onChange={(e) => setStaffForm({ ...staffForm, isTeacher: e.target.checked })}
                    className="w-4 h-4 accent-[#0B1F3A]"
                  />
                  <span>Create Teacher Portal Login</span>
                </label>
                <input
                  type="email"
                  required={staffForm.isTeacher}
                  placeholder="Email Address"
                  value={staffForm.email}
                  onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <input
                  type="password"
                  required={staffForm.isTeacher}
                  placeholder="Initial Password (8+ chars)"
                  value={staffForm.portalPassword}
                  onChange={(e) => setStaffForm({ ...staffForm, portalPassword: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                >
                  Save Staff Member
                </button>
              </form>

              <div className="lg:col-span-8 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                <h2 className="font-display text-lg font-bold text-[#0B1F3A] mb-4">
                  Teachers &amp; Staff Directory ({staff.length})
                </h2>
                {staff.length === 0 ? (
                  <p className="text-sm text-[#5A677D] py-10 text-center">
                    No teachers or staff added yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {staff.map((st) => (
                      <div key={st.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#0B1F3A]">
                            {st.full_name}{' '}
                            <span className="font-mono text-xs text-[#9A7222]">({st.staff_code})</span>
                          </p>
                          <p className="text-xs text-[#5A677D]">
                            {st.job_title} · {st.department} {st.is_teacher ? '· Teacher Portal' : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              () =>
                                apiRequest(`/api/admin/staff/${st.id}`, {
                                  method: 'PATCH',
                                  token,
                                  body: { isActive: !st.is_active },
                                }),
                              `Staff member ${st.is_active ? 'deactivated' : 'activated'}.`
                            )
                          }
                          className={`text-xs font-semibold cursor-pointer ${
                            st.is_active ? 'text-[#B91C1C]' : 'text-[#15803D]'
                          }`}
                        >
                          {st.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PARENTS */}
          {activeTab === 'parents' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 space-y-5">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(async () => {
                      await apiRequest('/api/admin/parents', {
                        method: 'POST',
                        token,
                        body: {
                          ...parentForm,
                          studentIds: parentForm.studentId ? [parentForm.studentId] : [],
                        },
                      });
                      setParentForm({
                        fullName: '',
                        email: '',
                        phone: '',
                        occupation: '',
                        preferredLanguage: 'en',
                        password: '',
                        studentId: '',
                        relationship: 'Parent',
                      });
                    }, 'Parent account created.');
                  }}
                  className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-3"
                >
                  <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                    Register Parent Account
                  </h2>
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={parentForm.fullName}
                    onChange={(e) => setParentForm({ ...parentForm, fullName: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Email Address"
                    value={parentForm.email}
                    onChange={(e) => setParentForm({ ...parentForm, email: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                  <input
                    type="tel"
                    required
                    placeholder="Phone (+233...)"
                    value={parentForm.phone}
                    onChange={(e) => setParentForm({ ...parentForm, phone: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                  <select
                    value={parentForm.preferredLanguage}
                    onChange={(e) =>
                      setParentForm({ ...parentForm, preferredLanguage: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="en">Preferred Language: English</option>
                    <option value="tw">Preferred Language: Twi (Asante)</option>
                  </select>
                  <select
                    value={parentForm.studentId}
                    onChange={(e) => setParentForm({ ...parentForm, studentId: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="">Link Student (optional)</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.first_name} {s.last_name} ({s.admission_number})
                      </option>
                    ))}
                  </select>
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Initial Password (8+ chars)"
                    value={parentForm.password}
                    onChange={(e) => setParentForm({ ...parentForm, password: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                  >
                    Create Parent Account
                  </button>
                </form>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(
                      () => apiRequest('/api/admin/parent-links', { method: 'POST', token, body: linkForm }),
                      'Student linked to parent.'
                    );
                  }}
                  className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-3"
                >
                  <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                    Link Additional Child
                  </h3>
                  <select
                    required
                    value={linkForm.parentId}
                    onChange={(e) => setLinkForm({ ...linkForm, parentId: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="">Select Parent</option>
                    {parents.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name}
                      </option>
                    ))}
                  </select>
                  <select
                    required
                    value={linkForm.studentId}
                    onChange={(e) => setLinkForm({ ...linkForm, studentId: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="">Select Student</option>
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.first_name} {s.last_name} ({s.admission_number})
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl border border-[#0B1F3A] text-[#0B1F3A] text-sm font-semibold cursor-pointer"
                  >
                    Link Child
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                <h2 className="font-display text-lg font-bold text-[#0B1F3A] mb-4">
                  Parent Records ({parents.length})
                </h2>
                {parents.length === 0 ? (
                  <p className="text-sm text-[#5A677D] py-10 text-center">No parent records yet.</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {parents.map((p) => (
                      <div key={p.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-[#0B1F3A]">{p.full_name}</p>
                          <p className="text-xs text-[#5A677D]">
                            {p.email} · {p.phone} · Language: {p.preferred_language === 'tw' ? 'Twi' : 'English'}
                          </p>
                          <p className="text-xs text-[#9A7222] mt-0.5">
                            Children:{' '}
                            {(p.parent_students ?? []).length > 0
                              ? p.parent_students
                                  .map(
                                    (ps: any) =>
                                      `${ps.students?.first_name || ''} ${ps.students?.last_name || ''}`
                                  )
                                  .join(', ')
                              : 'None linked'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              () =>
                                apiRequest(`/api/admin/parents/${p.id}`, {
                                  method: 'PATCH',
                                  token,
                                  body: { isActive: !p.is_active },
                                }),
                              `Parent ${p.is_active ? 'deactivated' : 'activated'}.`
                            )
                          }
                          className={`text-xs font-semibold cursor-pointer ${
                            p.is_active ? 'text-[#B91C1C]' : 'text-[#15803D]'
                          }`}
                        >
                          {p.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CLASSES, SUBJECTS & ACADEMIC YEARS */}
          {activeTab === 'classes' && (
            <div className="space-y-6">
              <div className="grid lg:grid-cols-3 gap-6">
                {/* Academic Year Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(
                      () => apiRequest('/api/admin/academic-years', { method: 'POST', token, body: yearForm }),
                      'Academic year created.'
                    );
                  }}
                  className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-3"
                >
                  <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Academic Year</h2>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 2026/2027"
                    value={yearForm.name}
                    onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                  <select
                    value={yearForm.term}
                    onChange={(e) => setYearForm({ ...yearForm, term: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="Term 1">Term 1</option>
                    <option value="Term 2">Term 2</option>
                    <option value="Term 3">Term 3</option>
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      required
                      value={yearForm.startDate}
                      onChange={(e) => setYearForm({ ...yearForm, startDate: e.target.value })}
                      className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#0B1F3A]/20 text-xs"
                    />
                    <input
                      type="date"
                      required
                      value={yearForm.endDate}
                      onChange={(e) => setYearForm({ ...yearForm, endDate: e.target.value })}
                      className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#0B1F3A]/20 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                  >
                    Add Academic Year
                  </button>
                  <div className="pt-2 space-y-1.5">
                    {academicYears.map((y) => (
                      <div key={y.id} className="flex items-center justify-between text-xs">
                        <span>
                          {y.name} · {y.term}
                        </span>
                        {y.is_current ? (
                          <span className="font-semibold text-[#15803D]">Current</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                () =>
                                  apiRequest(`/api/admin/academic-years/${y.id}/activate`, {
                                    method: 'PATCH',
                                    token,
                                  }),
                                'Active academic year updated.'
                              )
                            }
                            className="font-semibold text-[#0B1F3A] underline cursor-pointer"
                          >
                            Set Current
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </form>

                {/* Create Class */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAction(async () => {
                      await apiRequest('/api/admin/classes', {
                        method: 'POST',
                        token,
                        body: classForm,
                      });
                      setClassForm({ ...classForm, name: '', room: '' });
                    }, 'Class created.');
                  }}
                  className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-3"
                >
                  <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Create Class</h2>
                  <input
                    type="text"
                    required
                    placeholder="Class Name (e.g. Grade 4 Gold)"
                    value={classForm.name}
                    onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                  <select
                    value={classForm.level}
                    onChange={(e) => setClassForm({ ...classForm, level: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="Creche / Nursery">Creche / Nursery</option>
                    <option value="Kindergarten">Kindergarten</option>
                    <option value="Primary">Primary</option>
                    <option value="JHS">Junior High (JHS)</option>
                  </select>
                  <select
                    value={classForm.classTeacherId}
                    onChange={(e) => setClassForm({ ...classForm, classTeacherId: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="">Class Teacher (optional)</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.full_name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Room (e.g. Block B-02)"
                    value={classForm.room}
                    onChange={(e) => setClassForm({ ...classForm, room: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                  <button
                    type="submit"
                    className="w-full min-h-[42px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                  >
                    Create Class
                  </button>
                </form>

                {/* Create Subject & Assign Teacher */}
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runAction(async () => {
                        await apiRequest('/api/admin/subjects', {
                          method: 'POST',
                          token,
                          body: subjectForm,
                        });
                        setSubjectForm({ name: '', code: '' });
                      }, 'Subject added.');
                    }}
                    className="space-y-2.5"
                  >
                    <h2 className="font-display text-lg font-bold text-[#0B1F3A]">Add Subject</h2>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        required
                        placeholder="Subject Name"
                        value={subjectForm.name}
                        onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                        className="col-span-2 min-h-[40px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Code"
                        value={subjectForm.code}
                        onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
                        className="min-h-[40px] px-2.5 rounded-xl border border-[#0B1F3A]/20 text-sm font-mono uppercase"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full min-h-[40px] rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold cursor-pointer"
                    >
                      Save Subject
                    </button>
                  </form>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      runAction(
                        () =>
                          apiRequest('/api/admin/teacher-assignments', {
                            method: 'POST',
                            token,
                            body: assignForm,
                          }),
                        'Teacher assigned to class and subject.'
                      );
                    }}
                    className="pt-3 border-t border-[#0B1F3A]/10 space-y-2"
                  >
                    <h3 className="text-sm font-bold text-[#0B1F3A]">Assign Teacher to Subject</h3>
                    <select
                      required
                      value={assignForm.teacherId}
                      onChange={(e) => setAssignForm({ ...assignForm, teacherId: e.target.value })}
                      className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#0B1F3A]/20 text-xs"
                    >
                      <option value="">Select Teacher</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.full_name}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        required
                        value={assignForm.classId}
                        onChange={(e) => setAssignForm({ ...assignForm, classId: e.target.value })}
                        className="min-h-[38px] px-2 rounded-lg border border-[#0B1F3A]/20 text-xs"
                      >
                        <option value="">Class</option>
                        {classes.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <select
                        required
                        value={assignForm.subjectId}
                        onChange={(e) => setAssignForm({ ...assignForm, subjectId: e.target.value })}
                        className="min-h-[38px] px-2 rounded-lg border border-[#0B1F3A]/20 text-xs"
                      >
                        <option value="">Subject</option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="w-full min-h-[38px] rounded-xl border border-[#0B1F3A] text-[#0B1F3A] text-xs font-semibold cursor-pointer"
                    >
                      Assign Teacher
                    </button>
                  </form>
                </div>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <h3 className="font-display text-lg font-bold text-[#0B1F3A] mb-3">
                    Classes ({classes.length})
                  </h3>
                  {classes.length === 0 ? (
                    <p className="text-sm text-[#5A677D]">No classes created yet.</p>
                  ) : (
                    <div className="divide-y divide-[#0B1F3A]/10">
                      {classes.map((c) => (
                        <div key={c.id} className="py-2.5 flex justify-between text-sm">
                          <div>
                            <p className="font-semibold text-[#0B1F3A]">{c.name}</p>
                            <p className="text-xs text-[#5A677D]">
                              {c.level} · Teacher: {c.class_teacher?.full_name || 'Unassigned'}
                            </p>
                          </div>
                          <span className="text-xs text-[#5A677D]">{c.room || '—'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                  <h3 className="font-display text-lg font-bold text-[#0B1F3A] mb-3">
                    Subject Assignments ({teacherAssignments.length})
                  </h3>
                  {teacherAssignments.length === 0 ? (
                    <p className="text-sm text-[#5A677D]">No subject assignments yet.</p>
                  ) : (
                    <div className="divide-y divide-[#0B1F3A]/10">
                      {teacherAssignments.map((ta) => (
                        <div key={ta.id} className="py-2.5 flex items-center justify-between text-sm">
                          <div>
                            <p className="font-semibold text-[#0B1F3A]">
                              {ta.teacher?.full_name} — {ta.subjects?.name}
                            </p>
                            <p className="text-xs text-[#5A677D]">{ta.class?.name}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                () =>
                                  apiRequest(`/api/admin/teacher-assignments/${ta.id}`, {
                                    method: 'DELETE',
                                    token,
                                  }),
                                'Assignment removed.'
                              )
                            }
                            className="text-[#B91C1C] p-1.5 cursor-pointer"
                            aria-label="Remove assignment"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ATTENDANCE OVERVIEW */}
          {activeTab === 'attendance' && (
            <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
                  School Attendance Overview
                </h2>
                <select
                  value={attClassFilter}
                  onChange={(e) => setAttClassFilter(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                >
                  <option value="">All Classes</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              {filteredAttendance.length === 0 ? (
                <p className="text-sm text-[#5A677D] py-8 text-center">
                  No attendance entries recorded yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#0B1F3A]/10 text-left text-xs text-[#5A677D]">
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Student</th>
                        <th className="py-2 pr-3">Class</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#0B1F3A]/10">
                      {filteredAttendance.map((a) => (
                        <tr key={a.id}>
                          <td className="py-2.5 pr-3 font-mono text-xs">{formatDate(a.date)}</td>
                          <td className="py-2.5 pr-3 font-medium">
                            {a.students?.first_name} {a.students?.last_name}
                          </td>
                          <td className="py-2.5 pr-3 text-[#4B5970]">{a.classes?.name}</td>
                          <td className="py-2.5 capitalize font-semibold">{a.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* RESULTS & HOMEWORK MONITORING */}
          {activeTab === 'results' && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
                <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">
                  Examination Results
                </h2>
                {results.length === 0 ? (
                  <p className="text-sm text-[#5A677D]">No examination scores uploaded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#0B1F3A]/10 text-left text-xs text-[#5A677D]">
                          <th className="py-2 pr-3">Student</th>
                          <th className="py-2 pr-3">Class</th>
                          <th className="py-2 pr-3">Subject</th>
                          <th className="py-2 pr-3 text-right">Total</th>
                          <th className="py-2 pr-3">Grade</th>
                          <th className="py-2">Visibility</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#0B1F3A]/10">
                        {results.map((r) => (
                          <tr key={r.id}>
                            <td className="py-2.5 pr-3 font-medium">
                              {r.students?.first_name} {r.students?.last_name}
                            </td>
                            <td className="py-2.5 pr-3 text-[#4B5970]">{r.classes?.name}</td>
                            <td className="py-2.5 pr-3">{r.subjects?.name}</td>
                            <td className="py-2.5 pr-3 text-right font-mono-tabular font-bold">
                              {r.total_score}
                            </td>
                            <td className="py-2.5 pr-3 font-semibold">{r.grade}</td>
                            <td className="py-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  runAction(
                                    () =>
                                      apiRequest(`/api/admin/results/${r.id}/publish`, {
                                        method: 'PATCH',
                                        token,
                                        body: { published: !r.published },
                                      }),
                                    `Result ${r.published ? 'hidden' : 'published'}.`
                                  )
                                }
                                className={`text-xs font-semibold cursor-pointer ${
                                  r.published ? 'text-[#15803D]' : 'text-[#B45309]'
                                }`}
                              >
                                {r.published ? 'Published' : 'Unpublished (Publish)'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <BookOpen className="w-5 h-5 text-[#9A7222]" />
                  <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
                    Homework Monitoring
                  </h2>
                </div>
                {assignments.length === 0 ? (
                  <p className="text-sm text-[#5A677D]">No homework posted across classes yet.</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {assignments.map((hw) => (
                      <div key={hw.id} className="py-3 flex flex-wrap justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-[#9A7222]">
                            {hw.classes?.name} · {hw.subjects?.name} · {hw.teacher?.full_name}
                          </p>
                          <p className="text-sm font-bold text-[#0B1F3A]">{hw.title}</p>
                        </div>
                        <span className="text-xs text-[#5A677D]">Due {formatDate(hw.due_date)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* FINANCE */}
          {activeTab === 'finance' && (
            <AdminFinanceSection
              token={token}
              students={students}
              classes={classes}
              fees={fees}
              payments={payments}
              onRefresh={loadAll}
            />
          )}

          {/* TIMETABLE */}
          {activeTab === 'timetable' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(
                    () => apiRequest('/api/admin/timetables', { method: 'POST', token, body: ttForm }),
                    'Timetable slot added.'
                  );
                }}
                className="lg:col-span-4 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-3"
              >
                <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                  Schedule Timetable Period
                </h2>
                <select
                  required
                  value={ttForm.classId}
                  onChange={(e) => setTtForm({ ...ttForm, classId: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                >
                  <option value="">Select Class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={ttForm.subjectId}
                  onChange={(e) => setTtForm({ ...ttForm, subjectId: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                >
                  <option value="">Select Subject</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={ttForm.teacherId}
                  onChange={(e) => setTtForm({ ...ttForm, teacherId: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                >
                  <option value="">Select Teacher</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </select>
                <select
                  value={ttForm.dayOfWeek}
                  onChange={(e) => setTtForm({ ...ttForm, dayOfWeek: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                >
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="time"
                    required
                    value={ttForm.startTime}
                    onChange={(e) => setTtForm({ ...ttForm, startTime: e.target.value })}
                    className="min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                  <input
                    type="time"
                    required
                    value={ttForm.endTime}
                    onChange={(e) => setTtForm({ ...ttForm, endTime: e.target.value })}
                    className="min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Room"
                  value={ttForm.room}
                  onChange={(e) => setTtForm({ ...ttForm, room: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                >
                  Add Period
                </button>
              </form>

              <div className="lg:col-span-8 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                <h2 className="font-display text-lg font-bold text-[#0B1F3A] mb-4">
                  Master School Timetable
                </h2>
                {timetables.length === 0 ? (
                  <p className="text-sm text-[#5A677D] py-8 text-center">
                    No timetable periods created yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {timetables.map((slot) => (
                      <div key={slot.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-[#9A7222]">
                            {slot.day_of_week} · {slot.start_time.slice(0, 5)}–{slot.end_time.slice(0, 5)}
                          </p>
                          <p className="text-sm font-bold text-[#0B1F3A]">
                            {slot.classes?.name} — {slot.subjects?.name}
                          </p>
                          <p className="text-xs text-[#5A677D]">
                            {slot.teacher?.full_name || 'Unassigned'} {slot.room ? `· Room ${slot.room}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              () =>
                                apiRequest(`/api/admin/timetables/${slot.id}`, {
                                  method: 'DELETE',
                                  token,
                                }),
                              'Timetable period removed.'
                            )
                          }
                          className="text-[#B91C1C] p-2 cursor-pointer"
                          aria-label="Delete timetable entry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ANNOUNCEMENTS */}
          {activeTab === 'announcements' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    await apiRequest('/api/admin/announcements', {
                      method: 'POST',
                      token,
                      body: annForm,
                    });
                    setAnnForm({
                      title: '',
                      titleTw: '',
                      body: '',
                      bodyTw: '',
                      scope: 'school',
                      classId: '',
                      isUrgent: false,
                    });
                  }, 'Announcement published and notifications delivered.');
                }}
                className="lg:col-span-5 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-3"
              >
                <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                  Publish School Announcement
                </h2>
                <select
                  value={annForm.scope}
                  onChange={(e) => setAnnForm({ ...annForm, scope: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                >
                  <option value="school">Whole School</option>
                  <option value="parents">Parents Only</option>
                  <option value="staff">Teachers &amp; Staff Only</option>
                  <option value="class">Specific Class</option>
                </select>
                {annForm.scope === 'class' && (
                  <select
                    required
                    value={annForm.classId}
                    onChange={(e) => setAnnForm({ ...annForm, classId: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                  >
                    <option value="">Select Class</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  required
                  placeholder="Title (English)"
                  value={annForm.title}
                  onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Announcement message (English)"
                  value={annForm.body}
                  onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <input
                  type="text"
                  placeholder="Title in Twi (optional)"
                  value={annForm.titleTw}
                  onChange={(e) => setAnnForm({ ...annForm, titleTw: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <textarea
                  rows={2}
                  placeholder="Message in Twi (optional)"
                  value={annForm.bodyTw}
                  onChange={(e) => setAnnForm({ ...annForm, bodyTw: e.target.value })}
                  className="w-full p-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={annForm.isUrgent}
                    onChange={(e) => setAnnForm({ ...annForm, isUrgent: e.target.checked })}
                    className="w-4 h-4 accent-[#0B1F3A]"
                  />
                  <span>Mark as Urgent Notice</span>
                </label>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                >
                  Send Announcement
                </button>
              </form>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                <h2 className="font-display text-lg font-bold text-[#0B1F3A] mb-4">
                  Published Announcements
                </h2>
                {announcements.length === 0 ? (
                  <p className="text-sm text-[#5A677D] py-8 text-center">No announcements yet.</p>
                ) : (
                  <div className="divide-y divide-[#0B1F3A]/10">
                    {announcements.map((a) => (
                      <div key={a.id} className="py-3.5 first:pt-0 last:pb-0">
                        <p className="text-xs text-[#9A7222] font-semibold">
                          {a.scope} {a.classes?.name ? `· ${a.classes.name}` : ''} ·{' '}
                          {formatDate(a.created_at)}
                        </p>
                        <p className="text-base font-bold text-[#0B1F3A] mt-0.5">{a.title}</p>
                        <p className="text-sm text-[#4B5970] mt-1">{a.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* USER ACCOUNTS & SCHOOL CREST / SETTINGS */}
          {activeTab === 'users' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAction(async () => {
                    const res = await apiRequest<{ schoolSettings: SchoolSettings }>(
                      '/api/admin/school-settings',
                      { method: 'PATCH', token, body: schoolForm }
                    );
                    onSchoolSettingsUpdated(res.schoolSettings);
                    setSchoolForm((prev) => ({ ...prev, crestBase64: '', crestMimeType: '' }));
                  }, 'School identity and crest updated.');
                }}
                className="lg:col-span-5 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 space-y-3"
              >
                <h2 className="font-display text-lg font-bold text-[#0B1F3A]">
                  School Identity &amp; Official Crest
                </h2>
                <input
                  type="text"
                  required
                  value={schoolForm.schoolName}
                  onChange={(e) => setSchoolForm({ ...schoolForm, schoolName: e.target.value })}
                  placeholder="School Name"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <input
                  type="text"
                  value={schoolForm.motto}
                  onChange={(e) => setSchoolForm({ ...schoolForm, motto: e.target.value })}
                  placeholder="Motto"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <input
                  type="email"
                  value={schoolForm.contactEmail}
                  onChange={(e) => setSchoolForm({ ...schoolForm, contactEmail: e.target.value })}
                  placeholder="School Office Email"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <input
                  type="tel"
                  value={schoolForm.contactPhone}
                  onChange={(e) => setSchoolForm({ ...schoolForm, contactPhone: e.target.value })}
                  placeholder="School Office Phone"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <input
                  type="text"
                  value={schoolForm.address}
                  onChange={(e) => setSchoolForm({ ...schoolForm, address: e.target.value })}
                  placeholder="Campus Address (Ghana)"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#0B1F3A]/20 text-sm"
                />
                <div className="pt-2">
                  <label className="block text-xs font-semibold text-[#0B1F3A] mb-1.5">
                    Replace Official School Crest (PNG, JPG, WebP)
                  </label>
                  <label className="min-h-[44px] px-4 rounded-xl border border-dashed border-[#0B1F3A]/30 flex items-center gap-2 text-xs font-semibold text-[#0B1F3A] cursor-pointer hover:bg-[#FAF8F3]">
                    <Upload className="w-4 h-4 text-[#9A7222]" />
                    <span>
                      {schoolForm.crestBase64 ? 'New crest image selected' : 'Upload Official Crest'}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleCrestFile}
                      className="hidden"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold cursor-pointer"
                >
                  Save School Settings
                </button>
              </form>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5">
                <h2 className="font-display text-lg font-bold text-[#0B1F3A] mb-4">
                  User Account Management ({users.length})
                </h2>
                <div className="divide-y divide-[#0B1F3A]/10">
                  {users.map((u) => (
                    <div key={u.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0B1F3A]">
                          {u.full_name}{' '}
                          <span className="text-xs font-semibold text-[#9A7222] capitalize">
                            · {u.role}
                          </span>
                        </p>
                        <p className="text-xs text-[#5A677D]">{u.email}</p>
                      </div>
                      {u.id !== profile.id && (
                        <button
                          type="button"
                          onClick={() =>
                            runAction(
                              () =>
                                apiRequest(`/api/admin/users/${u.id}`, {
                                  method: 'PATCH',
                                  token,
                                  body: { isActive: !u.is_active },
                                }),
                              `Account ${u.is_active ? 'deactivated' : 'activated'}.`
                            )
                          }
                          className={`text-xs font-semibold cursor-pointer ${
                            u.is_active ? 'text-[#B91C1C]' : 'text-[#15803D]'
                          }`}
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardShell>
  );
};
