/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState } from 'react';
import { AuthView } from './components/AuthView';
import { OfflineBanner } from './components/PWAInstallButton';
import { RoleSelector } from './components/RoleSelector';
import { WelcomeScreen } from './components/WelcomeScreen';
import { AdminDashboard } from './components/dashboards/AdminDashboard';
import { ParentDashboard } from './components/dashboards/ParentDashboard';
import { StudentDashboard } from './components/dashboards/StudentDashboard';
import { TeacherDashboard } from './components/dashboards/TeacherDashboard';
import type { BackendHealth, LanguageCode, SchoolSettings, UserProfile, UserRole } from './types';
import { apiRequest } from './utils/api';

type AppScreen = 'welcome' | 'roles' | 'auth' | 'dashboard';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('welcome');
  const [selectedRole, setSelectedRole] = useState<UserRole>('parent');
  const [language, setLanguage] = useState<LanguageCode>('en');

  // Session held in React memory (never stored in localStorage/sessionStorage)
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);

  useEffect(() => {
    apiRequest<BackendHealth>('/api/health')
      .then((res) => {
        setHealth(res);
        if (res.schoolSettings) {
          setSchoolSettings(res.schoolSettings);
        }
      })
      .catch(() => {
        // Handled gracefully in UI
      });
  }, []);

  const handleAuthenticated = (payload: {
    accessToken: string;
    refreshToken: string;
    profile: UserProfile;
  }) => {
    setAccessToken(payload.accessToken);
    setProfile(payload.profile);
    if (payload.profile.preferred_language) {
      setLanguage(payload.profile.preferred_language);
    }
    setScreen('dashboard');
  };

  const handleLogout = () => {
    setAccessToken(null);
    setProfile(null);
    setScreen('welcome');
  };

  return (
    <>
      {screen === 'welcome' && (
        <WelcomeScreen
          schoolSettings={schoolSettings}
          language={language}
          onLanguageChange={setLanguage}
          onGetStarted={() => setScreen('roles')}
          onQuickLogin={() => setScreen('roles')}
        />
      )}

      {screen === 'roles' && (
        <RoleSelector
          schoolSettings={schoolSettings}
          language={language}
          onLanguageChange={setLanguage}
          onSelectRole={(role) => {
            setSelectedRole(role);
            setScreen('auth');
          }}
          onBack={() => setScreen('welcome')}
        />
      )}

      {screen === 'auth' && (
        <AuthView
          role={selectedRole}
          language={language}
          schoolSettings={schoolSettings}
          health={health}
          onBack={() => setScreen('roles')}
          onAuthenticated={handleAuthenticated}
        />
      )}

      {screen === 'dashboard' && accessToken && profile && (
        <>
          {profile.role === 'admin' && (
            <AdminDashboard
              token={accessToken}
              profile={profile}
              language={language}
              schoolSettings={schoolSettings}
              onLanguageChange={setLanguage}
              onProfileUpdated={setProfile}
              onSchoolSettingsUpdated={setSchoolSettings}
              onLogout={handleLogout}
            />
          )}
          {profile.role === 'teacher' && (
            <TeacherDashboard
              token={accessToken}
              profile={profile}
              language={language}
              schoolSettings={schoolSettings}
              onLanguageChange={setLanguage}
              onProfileUpdated={setProfile}
              onLogout={handleLogout}
            />
          )}
          {profile.role === 'parent' && (
            <ParentDashboard
              token={accessToken}
              profile={profile}
              language={language}
              schoolSettings={schoolSettings}
              onLanguageChange={setLanguage}
              onProfileUpdated={setProfile}
              onLogout={handleLogout}
            />
          )}
          {profile.role === 'student' && (
            <StudentDashboard
              token={accessToken}
              profile={profile}
              language={language}
              schoolSettings={schoolSettings}
              onLanguageChange={setLanguage}
              onProfileUpdated={setProfile}
              onLogout={handleLogout}
            />
          )}
        </>
      )}

      <OfflineBanner />
    </>
  );
}
