export type UserRole = 'admin' | 'teacher' | 'parent' | 'student';
export type LanguageCode = 'en' | 'tw';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  preferred_language: LanguageCode;
  voice_enabled: boolean;
  voice_rate: number;
  notifications_enabled: boolean;
  is_active: boolean;
  avatar_url: string | null;
}

export interface SchoolSettings {
  school_name: string;
  motto: string;
  country: string;
  contact_email?: string | null;
  contact_phone?: string | null;
  address?: string | null;
  crest_url?: string | null;
  admin_bootstrapped?: boolean;
}

export interface BackendHealth {
  ok: boolean;
  supabaseUrl: string;
  publishableKeyConfigured: boolean;
  serviceRoleConfigured: boolean;
  bootstrapCodeConfigured: boolean;
  missingConfig: string[];
  schemaReady: boolean;
  schemaError?: string | null;
  schoolSettings?: SchoolSettings | null;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  body: string;
  category: string;
  is_read: boolean;
  link_tab?: string | null;
  created_at: string;
}

export interface MessageItem {
  id: string;
  sender_id: string;
  recipient_id: string;
  student_id?: string | null;
  subject?: string | null;
  body?: string | null;
  audio_url?: string | null;
  signed_audio_url?: string | null;
  audio_duration_sec?: number | null;
  is_read: boolean;
  created_at: string;
  sender?: { id: string; full_name: string; role: UserRole };
  recipient?: { id: string; full_name: string; role: UserRole };
}

export interface ContactPerson {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
}
