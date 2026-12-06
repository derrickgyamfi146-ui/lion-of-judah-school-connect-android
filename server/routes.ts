import crypto from 'crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import {
  checkSchemaReady,
  createSupabaseAdminClient,
  createSupabaseAnonClient,
  getBootstrapCode,
  getMissingConfig,
  getPublishableKey,
  SUPABASE_URL,
} from './supabase.ts';

export type UserRole = 'admin' | 'teacher' | 'parent' | 'student';

export interface AuthenticatedProfile {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: UserRole;
  preferred_language: 'en' | 'tw';
  voice_enabled: boolean;
  voice_rate: number;
  notifications_enabled: boolean;
  is_active: boolean;
  avatar_url: string | null;
}

interface AuthedRequest extends Request {
  profile?: AuthenticatedProfile;
  accessToken?: string;
}

function timingSafeMatch(input: string, expected: string): boolean {
  const inputHash = crypto.createHash('sha256').update(input).digest();
  const expectedHash = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

function computeGrade(total: number): { grade: string; remarks: string } {
  if (total >= 80) return { grade: 'A1', remarks: 'Excellent' };
  if (total >= 70) return { grade: 'B2', remarks: 'Very Good' };
  if (total >= 65) return { grade: 'B3', remarks: 'Good' };
  if (total >= 60) return { grade: 'C4', remarks: 'Credit' };
  if (total >= 55) return { grade: 'C5', remarks: 'Credit' };
  if (total >= 50) return { grade: 'C6', remarks: 'Credit' };
  if (total >= 45) return { grade: 'D7', remarks: 'Pass' };
  if (total >= 40) return { grade: 'E8', remarks: 'Weak Pass' };
  return { grade: 'F9', remarks: 'Needs Support' };
}

function sanitizeSafeUrl(url: string | undefined | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    res.status(503).json({
      error: 'Backend database service is not configured yet.',
      missingConfig: getMissingConfig(),
    });
    return;
  }

  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  const { data: profile, error: profErr } = await admin
    .from('profiles')
    .select('*')
    .eq('id', userData.user.id)
    .single();

  if (profErr || !profile) {
    res.status(403).json({ error: 'Account profile not found.' });
    return;
  }

  if (!profile.is_active) {
    res.status(403).json({ error: 'This account has been deactivated by school administration.' });
    return;
  }

  req.profile = profile as AuthenticatedProfile;
  req.accessToken = token;
  next();
}

function requireRole(roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.profile || !roles.includes(req.profile.role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}

async function teacherHasClass(
  admin: NonNullable<ReturnType<typeof createSupabaseAdminClient>>,
  teacherId: string,
  classId: string
): Promise<boolean> {
  const [{ data: primaryClass }, { data: subjectClass }] = await Promise.all([
    admin.from('classes').select('id').eq('id', classId).eq('class_teacher_id', teacherId).maybeSingle(),
    admin
      .from('teacher_class_subjects')
      .select('id')
      .eq('class_id', classId)
      .eq('teacher_id', teacherId)
      .limit(1)
      .maybeSingle(),
  ]);
  return Boolean(primaryClass || subjectClass);
}

export function registerApiRoutes(app: Express) {
  // Public Health & Config Status (never exposes secrets!)
  app.get('/api/health', async (_req, res) => {
    const missingConfig = getMissingConfig();
    const admin = createSupabaseAdminClient();
    const schema = await checkSchemaReady(admin);
    let schoolSettings: Record<string, unknown> | null = null;
    if (admin && schema.ready) {
      const { data } = await admin
        .from('school_settings')
        .select('school_name, motto, country, contact_email, contact_phone, address, crest_url, admin_bootstrapped')
        .eq('id', 1)
        .maybeSingle();
      schoolSettings = data;
    }
    res.json({
      ok: missingConfig.length === 0 && schema.ready,
      supabaseUrl: SUPABASE_URL,
      publishableKeyConfigured: Boolean(getPublishableKey()),
      serviceRoleConfigured: Boolean(admin),
      bootstrapCodeConfigured: Boolean(getBootstrapCode()),
      missingConfig,
      schemaReady: schema.ready,
      schemaError: schema.ready ? null : schema.error,
      schoolSettings,
    });
  });

  app.get('/api/config/public', async (_req, res) => {
    const admin = createSupabaseAdminClient();
    let schoolSettings: Record<string, unknown> | null = null;
    if (admin) {
      const { data } = await admin
        .from('school_settings')
        .select('school_name, motto, country, contact_email, contact_phone, address, crest_url, admin_bootstrapped')
        .eq('id', 1)
        .maybeSingle();
      schoolSettings = data || null;
    }
    res.json({
      supabaseUrl: SUPABASE_URL,
      publishableKey: getPublishableKey() || null,
      configured: getMissingConfig().length === 0,
      missingConfig: getMissingConfig(),
      schoolSettings,
    });
  });

  // Check whether first-time admin setup is still open
  app.get('/api/auth/bootstrap-status', async (_req, res) => {
    const missingConfig = getMissingConfig();
    const admin = createSupabaseAdminClient();
    if (!admin) {
      res.json({
        configured: false,
        missingConfig,
        adminBootstrapped: false,
        schemaReady: false,
      });
      return;
    }

    const schema = await checkSchemaReady(admin);
    if (!schema.ready) {
      res.json({
        configured: missingConfig.length === 0,
        missingConfig,
        adminBootstrapped: false,
        schemaReady: false,
        schemaError: schema.error,
      });
      return;
    }

    const [{ data: settings }, { count: adminCount }] = await Promise.all([
      admin.from('school_settings').select('admin_bootstrapped').eq('id', 1).maybeSingle(),
      admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin'),
    ]);

    const alreadyClaimed = Boolean(settings?.admin_bootstrapped) || (adminCount ?? 0) > 0;
    res.json({
      configured: missingConfig.length === 0,
      missingConfig,
      adminBootstrapped: alreadyClaimed,
      schemaReady: true,
    });
  });

  // Single-Use First-Time Admin Bootstrap
  app.post('/api/auth/admin-bootstrap', async (req, res) => {
    const admin = createSupabaseAdminClient();
    const anon = createSupabaseAnonClient();
    const expectedCode = getBootstrapCode();

    if (!admin || !anon || !expectedCode) {
      res.status(503).json({
        error: 'Server configuration is incomplete. Ensure Supabase keys and ADMIN_BOOTSTRAP_CODE are set.',
        missingConfig: getMissingConfig(),
      });
      return;
    }

    const schema = await checkSchemaReady(admin);
    if (!schema.ready) {
      res.status(503).json({
        error: 'Database tables are not migrated yet. Apply supabase/migrations/001_lionheart_schema.sql in Supabase first.',
      });
      return;
    }

    const { fullName, email, password, setupCode } = req.body ?? {};
    if (
      typeof fullName !== 'string' ||
      fullName.trim().length < 2 ||
      typeof email !== 'string' ||
      !email.includes('@') ||
      typeof password !== 'string' ||
      password.length < 8 ||
      typeof setupCode !== 'string' ||
      !setupCode.trim()
    ) {
      res.status(400).json({
        error: 'Please enter your full name, a valid email, a password (at least 8 characters), and the setup code.',
      });
      return;
    }

    const [{ data: settings }, { count: adminCount }] = await Promise.all([
      admin.from('school_settings').select('admin_bootstrapped').eq('id', 1).maybeSingle(),
      admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin'),
    ]);

    if (settings?.admin_bootstrapped || (adminCount ?? 0) > 0) {
      res.status(403).json({
        error: 'Administrator setup has already been completed. The initial setup code is disabled.',
      });
      return;
    }

    if (!timingSafeMatch(setupCode.trim(), expectedCode)) {
      res.status(401).json({ error: 'Invalid initial administrator setup code.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName.trim(),
        role: 'admin',
      },
    });

    if (createErr || !created.user) {
      res.status(400).json({ error: createErr?.message || 'Unable to create administrator account.' });
      return;
    }

    const { error: profErr } = await admin.from('profiles').insert({
      id: created.user.id,
      email: normalizedEmail,
      full_name: fullName.trim(),
      role: 'admin',
      preferred_language: 'en',
      is_active: true,
    });

    if (profErr) {
      await admin.auth.admin.deleteUser(created.user.id);
      res.status(500).json({ error: 'Failed to save administrator profile: ' + profErr.message });
      return;
    }

    await admin
      .from('school_settings')
      .update({
        admin_bootstrapped: true,
        bootstrap_consumed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);

    const { data: signedIn, error: signInErr } = await anon.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (signInErr || !signedIn.session) {
      res.status(201).json({
        bootstrapped: true,
        requiresManualSignIn: true,
        message: 'Administrator account created. Please sign in with your new credentials.',
      });
      return;
    }

    const { data: profile } = await admin
      .from('profiles')
      .select('*')
      .eq('id', created.user.id)
      .single();

    res.status(201).json({
      bootstrapped: true,
      accessToken: signedIn.session.access_token,
      refreshToken: signedIn.session.refresh_token,
      profile,
    });
  });

  // Role-Enforced Login
  app.post('/api/auth/login', async (req, res) => {
    const anon = createSupabaseAnonClient();
    const admin = createSupabaseAdminClient();
    if (!anon || !admin) {
      res.status(503).json({
        error: 'Supabase credentials are not configured on the server yet.',
        missingConfig: getMissingConfig(),
      });
      return;
    }

    const { email, password, expectedRole } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      !email.includes('@') ||
      typeof password !== 'string' ||
      !password ||
      !['admin', 'teacher', 'parent', 'student'].includes(expectedRole)
    ) {
      res.status(400).json({ error: 'Valid email, password, and portal role are required.' });
      return;
    }

    const { data: authData, error: authErr } = await anon.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (authErr || !authData.session || !authData.user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    if (profErr || !profile) {
      res.status(403).json({ error: 'Account profile not found.' });
      return;
    }

    if (!profile.is_active) {
      res.status(403).json({ error: 'This account is currently deactivated. Contact school administration.' });
      return;
    }

    if (profile.role !== expectedRole) {
      res.status(403).json({
        error: `This account is registered under ${profile.role.toUpperCase()}. Please open the ${profile.role} portal to sign in.`,
      });
      return;
    }

    res.json({
      accessToken: authData.session.access_token,
      refreshToken: authData.session.refresh_token,
      profile,
    });
  });

  app.post('/api/auth/refresh', async (req, res) => {
    const anon = createSupabaseAnonClient();
    const admin = createSupabaseAdminClient();
    if (!anon || !admin) {
      res.status(503).json({ error: 'Supabase not configured.' });
      return;
    }
    const { refreshToken } = req.body ?? {};
    if (typeof refreshToken !== 'string' || !refreshToken) {
      res.status(400).json({ error: 'Refresh token required.' });
      return;
    }
    const { data, error } = await anon.auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session || !data.user) {
      res.status(401).json({ error: 'Session refresh failed.' });
      return;
    }
    const { data: profile } = await admin
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();
    if (!profile || !profile.is_active) {
      res.status(403).json({ error: 'Account inactive.' });
      return;
    }
    res.json({
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      profile,
    });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res) => {
    res.json({ profile: req.profile });
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const anon = createSupabaseAnonClient()!;
    const { currentPassword, newPassword } = req.body ?? {};

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }

    if (typeof currentPassword !== 'string' || !currentPassword) {
      res.status(400).json({ error: 'Please enter your current password.' });
      return;
    }

    const { error: verifyErr } = await anon.auth.signInWithPassword({
      email: req.profile!.email,
      password: currentPassword,
    });

    if (verifyErr) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const { error: updateErr } = await admin.auth.admin.updateUserById(req.profile!.id, {
      password: newPassword,
    });

    if (updateErr) {
      res.status(400).json({ error: updateErr.message });
      return;
    }

    res.json({ ok: true, message: 'Password updated successfully.' });
  });

  // ==========================================
  // SETTINGS & PROFILE (ALL AUTHENTICATED)
  // ==========================================
  app.patch('/api/settings/profile', requireAuth, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { fullName, phone, preferredLanguage, voiceEnabled, voiceRate, notificationsEnabled } =
      req.body ?? {};

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof fullName === 'string' && fullName.trim().length >= 2) {
      updates.full_name = fullName.trim();
    }
    if (typeof phone === 'string') updates.phone = phone.trim() || null;
    if (preferredLanguage === 'en' || preferredLanguage === 'tw') {
      updates.preferred_language = preferredLanguage;
    }
    if (typeof voiceEnabled === 'boolean') updates.voice_enabled = voiceEnabled;
    if (typeof voiceRate === 'number' && voiceRate >= 0.6 && voiceRate <= 1.4) {
      updates.voice_rate = voiceRate;
    }
    if (typeof notificationsEnabled === 'boolean') {
      updates.notifications_enabled = notificationsEnabled;
    }

    const { data, error } = await admin
      .from('profiles')
      .update(updates)
      .eq('id', req.profile!.id)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    if (req.profile!.role === 'parent' && updates.preferred_language) {
      await admin
        .from('parents')
        .update({ preferred_language: updates.preferred_language })
        .eq('profile_id', req.profile!.id);
    }

    res.json({ profile: data });
  });

  // ==========================================
  // COMMUNICATIONS & NOTIFICATIONS (SHARED)
  // ==========================================
  app.get('/api/communications/notifications', requireAuth, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from('notifications')
      .select('*')
      .eq('user_id', req.profile!.id)
      .order('created_at', { ascending: false })
      .limit(40);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ notifications: data ?? [] });
  });

  app.patch('/api/communications/notifications/read-all', requireAuth, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    await admin
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', req.profile!.id)
      .eq('is_read', false);
    res.json({ ok: true });
  });

  app.get('/api/communications/contacts', requireAuth, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const role = req.profile!.role;

    if (role === 'admin') {
      const { data } = await admin
        .from('profiles')
        .select('id, full_name, email, role')
        .neq('id', req.profile!.id)
        .eq('is_active', true)
        .order('full_name');
      res.json({ contacts: data ?? [] });
      return;
    }

    if (role === 'teacher') {
      // Teachers can message admins + parents of students in their assigned classes
      const [{ data: admins }, { data: classIdsRows }, { data: subClassRows }] = await Promise.all([
        admin.from('profiles').select('id, full_name, email, role').eq('role', 'admin').eq('is_active', true),
        admin.from('classes').select('id').eq('class_teacher_id', req.profile!.id),
        admin.from('teacher_class_subjects').select('class_id').eq('teacher_id', req.profile!.id),
      ]);
      const classIds = Array.from(
        new Set([
          ...(classIdsRows ?? []).map((r) => r.id),
          ...(subClassRows ?? []).map((r) => r.class_id),
        ])
      );
      let parentContacts: Array<{ id: string; full_name: string; email: string; role: string }> = [];
      if (classIds.length > 0) {
        const { data: students } = await admin
          .from('students')
          .select('id')
          .in('class_id', classIds);
        const studentIds = (students ?? []).map((s) => s.id);
        if (studentIds.length > 0) {
          const { data: links } = await admin
            .from('parent_students')
            .select('parents(profile_id, full_name, email)')
            .in('student_id', studentIds);
          const seen = new Set<string>();
          for (const row of links ?? []) {
            const p = (row as unknown as { parents?: { profile_id?: string; full_name: string; email: string } }).parents;
            if (p?.profile_id && !seen.has(p.profile_id)) {
              seen.add(p.profile_id);
              parentContacts.push({
                id: p.profile_id,
                full_name: p.full_name,
                email: p.email,
                role: 'parent',
              });
            }
          }
        }
      }
      res.json({ contacts: [...(admins ?? []), ...parentContacts] });
      return;
    }

    if (role === 'parent') {
      // Parents can message school admins + teachers of their linked children's classes
      const { data: admins } = await admin
        .from('profiles')
        .select('id, full_name, email, role')
        .eq('role', 'admin')
        .eq('is_active', true);

      const { data: parentRec } = await admin
        .from('parents')
        .select('id')
        .eq('profile_id', req.profile!.id)
        .maybeSingle();

      const teacherMap = new Map<string, { id: string; full_name: string; email: string; role: string }>();
      if (parentRec) {
        const { data: links } = await admin
          .from('parent_students')
          .select('students(class_id)')
          .eq('parent_id', parentRec.id);
        const classIds = Array.from(
          new Set(
            (links ?? [])
              .map((l) => (l as unknown as { students?: { class_id?: string } }).students?.class_id)
              .filter(Boolean) as string[]
          )
        );
        if (classIds.length > 0) {
          const [{ data: classes }, { data: tcs }] = await Promise.all([
            admin
              .from('classes')
              .select('class_teacher_id, profiles:class_teacher_id(id, full_name, email, role)')
              .in('id', classIds),
            admin
              .from('teacher_class_subjects')
              .select('teacher_id, profiles:teacher_id(id, full_name, email, role)')
              .in('class_id', classIds),
          ]);
          for (const c of classes ?? []) {
            const prof = (c as unknown as { profiles?: { id: string; full_name: string; email: string; role: string } }).profiles;
            if (prof) teacherMap.set(prof.id, prof);
          }
          for (const t of tcs ?? []) {
            const prof = (t as unknown as { profiles?: { id: string; full_name: string; email: string; role: string } }).profiles;
            if (prof) teacherMap.set(prof.id, prof);
          }
        }
      }

      res.json({ contacts: [...(admins ?? []), ...Array.from(teacherMap.values())] });
      return;
    }

    res.json({ contacts: [] });
  });

  app.get('/api/communications/messages', requireAuth, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const uid = req.profile!.id;

    const { data, error } = await admin
      .from('messages')
      .select(
        '*, sender:sender_id(id, full_name, role), recipient:recipient_id(id, full_name, role)'
      )
      .or(`sender_id.eq.${uid},recipient_id.eq.${uid}`)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    // Generate short-lived signed URLs for voice notes stored in Supabase Storage
    const messagesWithUrls = await Promise.all(
      (data ?? []).map(async (m) => {
        if (m.audio_url && !m.audio_url.startsWith('http')) {
          const { data: signed } = await admin.storage
            .from('voice-messages')
            .createSignedUrl(m.audio_url, 3600);
          return { ...m, signed_audio_url: signed?.signedUrl ?? null };
        }
        return { ...m, signed_audio_url: m.audio_url ?? null };
      })
    );

    res.json({ messages: messagesWithUrls });
  });

  app.post('/api/communications/messages', requireAuth, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { recipientId, studentId, subject, body, audioBase64, audioMimeType, audioDurationSec } =
      req.body ?? {};

    if (typeof recipientId !== 'string' || !recipientId) {
      res.status(400).json({ error: 'Please select a recipient.' });
      return;
    }

    const cleanBody = typeof body === 'string' ? body.trim() : '';
    let storedAudioPath: string | null = null;

    if (typeof audioBase64 === 'string' && audioBase64.length > 0) {
      if (audioBase64.length > 6_000_000) {
        res.status(400).json({ error: 'Voice message is too large (max ~4MB).' });
        return;
      }
      const rawBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
      const buffer = Buffer.from(rawBase64, 'base64');
      const ext = audioMimeType === 'audio/mp4' ? 'm4a' : audioMimeType === 'audio/ogg' ? 'ogg' : 'webm';
      const filePath = `${req.profile!.id}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
      const { error: uploadErr } = await admin.storage
        .from('voice-messages')
        .upload(filePath, buffer, {
          contentType: typeof audioMimeType === 'string' ? audioMimeType : 'audio/webm',
          upsert: false,
        });
      if (uploadErr) {
        res.status(500).json({ error: 'Could not upload voice message: ' + uploadErr.message });
        return;
      }
      storedAudioPath = filePath;
    }

    if (!cleanBody && !storedAudioPath) {
      res.status(400).json({ error: 'Please type a message or record a voice note.' });
      return;
    }

    const { data, error } = await admin
      .from('messages')
      .insert({
        sender_id: req.profile!.id,
        recipient_id: recipientId,
        student_id: typeof studentId === 'string' && studentId ? studentId : null,
        subject: typeof subject === 'string' && subject.trim() ? subject.trim() : null,
        body: cleanBody || null,
        audio_url: storedAudioPath,
        audio_duration_sec: typeof audioDurationSec === 'number' ? Math.round(audioDurationSec) : null,
      })
      .select('*, sender:sender_id(id, full_name, role), recipient:recipient_id(id, full_name, role)')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    await admin.from('notifications').insert({
      user_id: recipientId,
      title: storedAudioPath ? 'New Voice Message' : 'New Message',
      body: `${req.profile!.full_name} sent you a ${storedAudioPath ? 'voice message' : 'message'}.`,
      category: 'message',
      link_tab: 'messages',
    });

    res.status(201).json({ message: data });
  });

  app.patch('/api/communications/messages/:id/read', requireAuth, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    await admin
      .from('messages')
      .update({ is_read: true })
      .eq('id', req.params.id)
      .eq('recipient_id', req.profile!.id);
    res.json({ ok: true });
  });

  // ==========================================
  // ADMINISTRATION ROUTES
  // ==========================================
  const adminOnly = [requireAuth, requireRole(['admin'])];

  app.get('/api/admin/overview', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const [
      studentsRes,
      staffRes,
      parentsRes,
      classesRes,
      yearsRes,
      subjectsRes,
      feesRes,
      paymentsRes,
      announcementsRes,
    ] = await Promise.all([
      admin.from('students').select('id, is_active'),
      admin.from('staff_records').select('id, is_teacher, is_active'),
      admin.from('parents').select('id, is_active'),
      admin.from('classes').select('id, is_active'),
      admin.from('academic_years').select('*').order('start_date', { ascending: false }),
      admin.from('subjects').select('id'),
      admin.from('fees').select('amount_due, amount_paid, status'),
      admin.from('payments').select('amount, status'),
      admin.from('announcements').select('*').order('created_at', { ascending: false }).limit(10),
    ]);

    const students = studentsRes.data ?? [];
    const staff = staffRes.data ?? [];
    const fees = feesRes.data ?? [];
    const payments = paymentsRes.data ?? [];

    const totalFeesDue = fees.reduce((acc, f) => acc + Number(f.amount_due || 0), 0);
    const totalFeesCollected = fees.reduce((acc, f) => acc + Number(f.amount_paid || 0), 0);
    const pendingPayments = payments
      .filter((p) => p.status === 'pending')
      .reduce((acc, p) => acc + Number(p.amount || 0), 0);

    res.json({
      counts: {
        totalStudents: students.length,
        activeStudents: students.filter((s) => s.is_active).length,
        totalTeachers: staff.filter((s) => s.is_teacher && s.is_active).length,
        totalStaff: staff.filter((s) => s.is_active).length,
        totalParents: (parentsRes.data ?? []).filter((p) => p.is_active).length,
        totalClasses: (classesRes.data ?? []).filter((c) => c.is_active).length,
        totalSubjects: (subjectsRes.data ?? []).length,
      },
      finance: {
        totalFeesDue,
        totalFeesCollected,
        outstandingBalance: Math.max(0, totalFeesDue - totalFeesCollected),
        pendingPayments,
      },
      academicYears: yearsRes.data ?? [],
      recentAnnouncements: announcementsRes.data ?? [],
    });
  });

  // Academic Years
  app.get('/api/admin/academic-years', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from('academic_years')
      .select('*')
      .order('start_date', { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ academicYears: data ?? [] });
  });

  app.post('/api/admin/academic-years', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { name, term, startDate, endDate, isCurrent } = req.body ?? {};
    if (!name || !term || !startDate || !endDate) {
      res.status(400).json({ error: 'Name, term, start date, and end date are required.' });
      return;
    }
    if (isCurrent) {
      await admin.from('academic_years').update({ is_current: false }).neq('id', '00000000-0000-0000-0000-000000000000');
    }
    const { data, error } = await admin
      .from('academic_years')
      .insert({
        name: String(name).trim(),
        term: String(term).trim(),
        start_date: startDate,
        end_date: endDate,
        is_current: Boolean(isCurrent),
      })
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ academicYear: data });
  });

  app.patch('/api/admin/academic-years/:id/activate', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    await admin.from('academic_years').update({ is_current: false }).neq('id', req.params.id);
    const { data, error } = await admin
      .from('academic_years')
      .update({ is_current: true, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ academicYear: data });
  });

  // Classes & Subjects
  app.get('/api/admin/classes', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const [{ data: classes, error }, { data: subjects }, { data: assignments }, { data: teachers }] =
      await Promise.all([
        admin
          .from('classes')
          .select('*, academic_years(name, term), class_teacher:class_teacher_id(id, full_name)')
          .order('level')
          .order('name'),
        admin.from('subjects').select('*').order('name'),
        admin
          .from('teacher_class_subjects')
          .select('*, teacher:teacher_id(id, full_name), class:class_id(id, name), subject:subject_id(id, name, code)'),
        admin
          .from('profiles')
          .select('id, full_name, email, is_active')
          .eq('role', 'teacher')
          .order('full_name'),
      ]);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({
      classes: classes ?? [],
      subjects: subjects ?? [],
      teacherAssignments: assignments ?? [],
      teachers: teachers ?? [],
    });
  });

  app.post('/api/admin/classes', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { name, level, section, academicYearId, classTeacherId, room, capacity } = req.body ?? {};
    if (!name || !level) {
      res.status(400).json({ error: 'Class name and level are required.' });
      return;
    }
    const { data, error } = await admin
      .from('classes')
      .insert({
        name: String(name).trim(),
        level: String(level).trim(),
        section: section ? String(section).trim() : null,
        academic_year_id: academicYearId || null,
        class_teacher_id: classTeacherId || null,
        room: room ? String(room).trim() : null,
        capacity: Number(capacity) || 35,
      })
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ class: data });
  });

  app.patch('/api/admin/classes/:id', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { name, level, section, classTeacherId, room, capacity, isActive } = req.body ?? {};
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (name !== undefined) updates.name = String(name).trim();
    if (level !== undefined) updates.level = String(level).trim();
    if (section !== undefined) updates.section = section ? String(section).trim() : null;
    if (classTeacherId !== undefined) updates.class_teacher_id = classTeacherId || null;
    if (room !== undefined) updates.room = room ? String(room).trim() : null;
    if (capacity !== undefined) updates.capacity = Number(capacity) || 35;
    if (isActive !== undefined) updates.is_active = Boolean(isActive);

    const { data, error } = await admin
      .from('classes')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ class: data });
  });

  app.post('/api/admin/subjects', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { name, code, description } = req.body ?? {};
    if (!name || !code) {
      res.status(400).json({ error: 'Subject name and code are required.' });
      return;
    }
    const { data, error } = await admin
      .from('subjects')
      .insert({
        name: String(name).trim(),
        code: String(code).trim().toUpperCase(),
        description: description ? String(description).trim() : null,
      })
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ subject: data });
  });

  app.post('/api/admin/teacher-assignments', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { teacherId, classId, subjectId, academicYearId } = req.body ?? {};
    if (!teacherId || !classId || !subjectId) {
      res.status(400).json({ error: 'Teacher, class, and subject are required.' });
      return;
    }
    const { data, error } = await admin
      .from('teacher_class_subjects')
      .insert({
        teacher_id: teacherId,
        class_id: classId,
        subject_id: subjectId,
        academic_year_id: academicYearId || null,
      })
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ assignment: data });
  });

  app.delete('/api/admin/teacher-assignments/:id', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { error } = await admin.from('teacher_class_subjects').delete().eq('id', req.params.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  // Students Management
  app.get('/api/admin/students', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from('students')
      .select('*, classes(id, name, level), profiles(id, email, is_active)')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ students: data ?? [] });
  });

  app.post('/api/admin/students', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const {
      admissionNumber,
      firstName,
      lastName,
      otherNames,
      dateOfBirth,
      gender,
      classId,
      academicYearId,
      guardianName,
      guardianPhone,
      address,
      medicalNotes,
      portalEmail,
      portalPassword,
    } = req.body ?? {};

    if (!admissionNumber || !firstName || !lastName) {
      res.status(400).json({ error: 'Admission number, first name, and last name are required.' });
      return;
    }

    let profileId: string | null = null;
    if (portalEmail && portalPassword) {
      if (String(portalPassword).length < 8) {
        res.status(400).json({ error: 'Student portal password must be at least 8 characters.' });
        return;
      }
      const normalized = String(portalEmail).trim().toLowerCase();
      const { data: createdUser, error: uErr } = await admin.auth.admin.createUser({
        email: normalized,
        password: String(portalPassword),
        email_confirm: true,
        user_metadata: { full_name: `${firstName} ${lastName}`.trim(), role: 'student' },
      });
      if (uErr || !createdUser.user) {
        res.status(400).json({ error: uErr?.message || 'Unable to create student portal login.' });
        return;
      }
      profileId = createdUser.user.id;
      const { error: pErr } = await admin.from('profiles').insert({
        id: profileId,
        email: normalized,
        full_name: `${firstName} ${lastName}`.trim(),
        role: 'student',
        is_active: true,
      });
      if (pErr) {
        await admin.auth.admin.deleteUser(profileId);
        res.status(400).json({ error: pErr.message });
        return;
      }
    }

    const { data, error } = await admin
      .from('students')
      .insert({
        profile_id: profileId,
        admission_number: String(admissionNumber).trim().toUpperCase(),
        first_name: String(firstName).trim(),
        last_name: String(lastName).trim(),
        other_names: otherNames ? String(otherNames).trim() : null,
        date_of_birth: dateOfBirth || null,
        gender: gender === 'Male' || gender === 'Female' ? gender : null,
        class_id: classId || null,
        academic_year_id: academicYearId || null,
        guardian_name: guardianName ? String(guardianName).trim() : null,
        guardian_phone: guardianPhone ? String(guardianPhone).trim() : null,
        address: address ? String(address).trim() : null,
        medical_notes: medicalNotes ? String(medicalNotes).trim() : null,
      })
      .select('*, classes(id, name, level)')
      .single();

    if (error) {
      if (profileId) await admin.auth.admin.deleteUser(profileId);
      res.status(400).json({ error: error.message });
      return;
    }

    res.status(201).json({ student: data });
  });

  app.patch('/api/admin/students/:id', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const {
      firstName,
      lastName,
      otherNames,
      classId,
      guardianName,
      guardianPhone,
      address,
      medicalNotes,
      isActive,
    } = req.body ?? {};
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (firstName !== undefined) updates.first_name = String(firstName).trim();
    if (lastName !== undefined) updates.last_name = String(lastName).trim();
    if (otherNames !== undefined) updates.other_names = otherNames ? String(otherNames).trim() : null;
    if (classId !== undefined) updates.class_id = classId || null;
    if (guardianName !== undefined) updates.guardian_name = guardianName ? String(guardianName).trim() : null;
    if (guardianPhone !== undefined) updates.guardian_phone = guardianPhone ? String(guardianPhone).trim() : null;
    if (address !== undefined) updates.address = address ? String(address).trim() : null;
    if (medicalNotes !== undefined) updates.medical_notes = medicalNotes ? String(medicalNotes).trim() : null;
    if (isActive !== undefined) updates.is_active = Boolean(isActive);

    const { data, error } = await admin
      .from('students')
      .update(updates)
      .eq('id', req.params.id)
      .select('*, classes(id, name, level)')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    if (data?.profile_id && isActive !== undefined) {
      await admin.from('profiles').update({ is_active: Boolean(isActive) }).eq('id', data.profile_id);
    }
    res.json({ student: data });
  });

  // Teachers & Staff Management
  app.get('/api/admin/staff', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from('staff_records')
      .select('*, profiles(id, email, role, is_active)')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ staff: data ?? [] });
  });

  app.post('/api/admin/staff', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const {
      staffCode,
      fullName,
      email,
      phone,
      department,
      jobTitle,
      isTeacher,
      qualification,
      employmentDate,
      portalPassword,
    } = req.body ?? {};

    if (!staffCode || !fullName || !department || !jobTitle) {
      res.status(400).json({ error: 'Staff code, full name, department, and job title are required.' });
      return;
    }

    let profileId: string | null = null;
    if (isTeacher || (email && portalPassword)) {
      if (!email || !portalPassword || String(portalPassword).length < 8) {
        res.status(400).json({
          error: 'Teachers require a valid email and an initial password of at least 8 characters.',
        });
        return;
      }
      const normalized = String(email).trim().toLowerCase();
      const { data: createdUser, error: uErr } = await admin.auth.admin.createUser({
        email: normalized,
        password: String(portalPassword),
        email_confirm: true,
        user_metadata: { full_name: String(fullName).trim(), role: 'teacher' },
      });
      if (uErr || !createdUser.user) {
        res.status(400).json({ error: uErr?.message || 'Unable to create teacher account.' });
        return;
      }
      profileId = createdUser.user.id;
      const { error: pErr } = await admin.from('profiles').insert({
        id: profileId,
        email: normalized,
        full_name: String(fullName).trim(),
        phone: phone ? String(phone).trim() : null,
        role: 'teacher',
        is_active: true,
      });
      if (pErr) {
        await admin.auth.admin.deleteUser(profileId);
        res.status(400).json({ error: pErr.message });
        return;
      }
    }

    const { data, error } = await admin
      .from('staff_records')
      .insert({
        profile_id: profileId,
        staff_code: String(staffCode).trim().toUpperCase(),
        full_name: String(fullName).trim(),
        email: email ? String(email).trim().toLowerCase() : null,
        phone: phone ? String(phone).trim() : null,
        department: String(department).trim(),
        job_title: String(jobTitle).trim(),
        is_teacher: Boolean(isTeacher),
        qualification: qualification ? String(qualification).trim() : null,
        employment_date: employmentDate || null,
      })
      .select('*')
      .single();

    if (error) {
      if (profileId) await admin.auth.admin.deleteUser(profileId);
      res.status(400).json({ error: error.message });
      return;
    }

    res.status(201).json({ staff: data });
  });

  app.patch('/api/admin/staff/:id', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { isActive, department, jobTitle, phone } = req.body ?? {};
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (isActive !== undefined) updates.is_active = Boolean(isActive);
    if (department !== undefined) updates.department = String(department).trim();
    if (jobTitle !== undefined) updates.job_title = String(jobTitle).trim();
    if (phone !== undefined) updates.phone = phone ? String(phone).trim() : null;

    const { data, error } = await admin
      .from('staff_records')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    if (data?.profile_id && isActive !== undefined) {
      await admin.from('profiles').update({ is_active: Boolean(isActive) }).eq('id', data.profile_id);
    }
    res.json({ staff: data });
  });

  // Parents & Parent-Student Links
  app.get('/api/admin/parents', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from('parents')
      .select('*, parent_students(id, relationship, is_primary, students(id, admission_number, first_name, last_name, classes(name)))')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ parents: data ?? [] });
  });

  app.post('/api/admin/parents', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const {
      fullName,
      email,
      phone,
      occupation,
      address,
      preferredLanguage,
      password,
      studentIds,
      relationship,
    } = req.body ?? {};

    if (!fullName || !email || !phone || !password || String(password).length < 8) {
      res.status(400).json({
        error: 'Full name, email, phone, and password (at least 8 characters) are required.',
      });
      return;
    }

    const normalized = String(email).trim().toLowerCase();
    const { data: createdUser, error: uErr } = await admin.auth.admin.createUser({
      email: normalized,
      password: String(password),
      email_confirm: true,
      user_metadata: { full_name: String(fullName).trim(), role: 'parent' },
    });
    if (uErr || !createdUser.user) {
      res.status(400).json({ error: uErr?.message || 'Unable to create parent account.' });
      return;
    }

    const profileId = createdUser.user.id;
    const lang = preferredLanguage === 'tw' ? 'tw' : 'en';
    const { error: profErr } = await admin.from('profiles').insert({
      id: profileId,
      email: normalized,
      full_name: String(fullName).trim(),
      phone: String(phone).trim(),
      role: 'parent',
      preferred_language: lang,
      is_active: true,
    });
    if (profErr) {
      await admin.auth.admin.deleteUser(profileId);
      res.status(400).json({ error: profErr.message });
      return;
    }

    const { data: parent, error: parErr } = await admin
      .from('parents')
      .insert({
        profile_id: profileId,
        full_name: String(fullName).trim(),
        email: normalized,
        phone: String(phone).trim(),
        occupation: occupation ? String(occupation).trim() : null,
        address: address ? String(address).trim() : null,
        preferred_language: lang,
      })
      .select('*')
      .single();

    if (parErr || !parent) {
      await admin.auth.admin.deleteUser(profileId);
      res.status(400).json({ error: parErr?.message || 'Unable to save parent record.' });
      return;
    }

    if (Array.isArray(studentIds) && studentIds.length > 0) {
      await admin.from('parent_students').insert(
        studentIds.map((sid: string, idx: number) => ({
          parent_id: parent.id,
          student_id: sid,
          relationship: relationship || 'Parent',
          is_primary: idx === 0,
        }))
      );
    }

    res.status(201).json({ parent });
  });

  app.post('/api/admin/parent-links', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { parentId, studentId, relationship } = req.body ?? {};
    if (!parentId || !studentId) {
      res.status(400).json({ error: 'Parent and student are required.' });
      return;
    }
    const { data, error } = await admin
      .from('parent_students')
      .insert({
        parent_id: parentId,
        student_id: studentId,
        relationship: relationship || 'Parent',
      })
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ link: data });
  });

  app.patch('/api/admin/parents/:id', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { isActive } = req.body ?? {};
    const { data, error } = await admin
      .from('parents')
      .update({ is_active: Boolean(isActive), updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    if (data?.profile_id) {
      await admin.from('profiles').update({ is_active: Boolean(isActive) }).eq('id', data.profile_id);
    }
    res.json({ parent: data });
  });

  // Attendance Overview (Admin)
  app.get('/api/admin/attendance', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    let query = admin
      .from('attendance')
      .select('*, students(first_name, last_name, admission_number), classes(name)')
      .order('date', { ascending: false })
      .limit(200);

    if (typeof req.query.classId === 'string' && req.query.classId) {
      query = query.eq('class_id', req.query.classId);
    }
    if (typeof req.query.date === 'string' && req.query.date) {
      query = query.eq('date', req.query.date);
    }

    const { data, error } = await query;
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ attendance: data ?? [] });
  });

  // Examination Results & Homework Monitoring (Admin)
  app.get('/api/admin/results', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from('exam_results')
      .select('*, students(first_name, last_name, admission_number), classes(name), subjects(name, code)')
      .order('created_at', { ascending: false })
      .limit(250);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ results: data ?? [] });
  });

  app.patch('/api/admin/results/:id/publish', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { published } = req.body ?? {};
    const { data, error } = await admin
      .from('exam_results')
      .update({ published: Boolean(published), updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ result: data });
  });

  app.post('/api/admin/results/publish-class', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { classId, term, published } = req.body ?? {};
    if (!classId || !term) {
      res.status(400).json({ error: 'Class and term are required.' });
      return;
    }
    const { error } = await admin
      .from('exam_results')
      .update({ published: Boolean(published), updated_at: new Date().toISOString() })
      .eq('class_id', classId)
      .eq('term', term);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/assignments', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from('assignments')
      .select('*, classes(name), subjects(name, code), teacher:teacher_id(full_name)')
      .order('due_date', { ascending: false })
      .limit(150);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ assignments: data ?? [] });
  });

  // Fees & Payments (Verified financial operations)
  app.get('/api/admin/finance', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const [{ data: fees, error: feeErr }, { data: payments, error: payErr }] = await Promise.all([
      admin
        .from('fees')
        .select('*, students(id, admission_number, first_name, last_name, classes(name))')
        .order('created_at', { ascending: false }),
      admin
        .from('payments')
        .select('*, students(id, admission_number, first_name, last_name), fees(title, term)')
        .order('created_at', { ascending: false }),
    ]);

    if (feeErr || payErr) {
      res.status(500).json({ error: feeErr?.message || payErr?.message });
      return;
    }
    res.json({ fees: fees ?? [], payments: payments ?? [] });
  });

  app.post('/api/admin/fees', ...adminOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { studentId, classId, term, title, amountDue, dueDate, academicYearId } = req.body ?? {};
    const amount = Number(amountDue);
    if (!term || !title || Number.isNaN(amount) || amount <= 0 || !dueDate) {
      res.status(400).json({ error: 'Term, fee title, valid amount (GHS), and due date are required.' });
      return;
    }

    let targetStudentIds: string[] = [];
    if (studentId) {
      targetStudentIds = [studentId];
    } else if (classId) {
      const { data: classStudents } = await admin
        .from('students')
        .select('id')
        .eq('class_id', classId)
        .eq('is_active', true);
      targetStudentIds = (classStudents ?? []).map((s) => s.id);
    }

    if (targetStudentIds.length === 0) {
      res.status(400).json({ error: 'Select a student or a class with enrolled active students.' });
      return;
    }

    const rows = targetStudentIds.map((sid) => ({
      student_id: sid,
      academic_year_id: academicYearId || null,
      term: String(term).trim(),
      title: String(title).trim(),
      amount_due: amount,
      amount_paid: 0,
      currency: 'GHS',
      due_date: dueDate,
      status: 'unpaid',
      created_by: req.profile!.id,
    }));

    const { data, error } = await admin.from('fees').insert(rows).select('*');
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ fees: data ?? [], count: (data ?? []).length });
  });

  // Record payment (starts as 'pending' unless explicitly verified by admin with reference)
  app.post('/api/admin/payments', ...adminOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { feeId, amount, paymentMethod, referenceNumber, paymentDate, verifyNow, notes } =
      req.body ?? {};
    const numAmount = Number(amount);

    if (!feeId || Number.isNaN(numAmount) || numAmount <= 0 || !paymentMethod || !referenceNumber) {
      res.status(400).json({
        error: 'Fee invoice, positive payment amount, payment method, and reference number are required.',
      });
      return;
    }

    const { data: fee, error: feeErr } = await admin
      .from('fees')
      .select('*')
      .eq('id', feeId)
      .single();
    if (feeErr || !fee) {
      res.status(404).json({ error: 'Fee invoice not found.' });
      return;
    }

    const isVerified = Boolean(verifyNow);
    const receiptNumber = isVerified
      ? `LOJIS-RCP-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
      : null;

    const { data: payment, error: payErr } = await admin
      .from('payments')
      .insert({
        fee_id: fee.id,
        student_id: fee.student_id,
        amount: numAmount,
        currency: fee.currency || 'GHS',
        payment_method: String(paymentMethod).trim(),
        reference_number: String(referenceNumber).trim(),
        receipt_number: receiptNumber,
        payment_date: paymentDate || new Date().toISOString().slice(0, 10),
        status: isVerified ? 'verified' : 'pending',
        verified_by: isVerified ? req.profile!.id : null,
        verified_at: isVerified ? new Date().toISOString() : null,
        notes: notes ? String(notes).trim() : null,
      })
      .select('*')
      .single();

    if (payErr || !payment) {
      res.status(400).json({ error: payErr?.message || 'Unable to record payment.' });
      return;
    }

    if (isVerified) {
      const nextPaid = Number(fee.amount_paid || 0) + numAmount;
      const nextStatus = nextPaid >= Number(fee.amount_due) ? 'paid' : 'partial';
      await admin
        .from('fees')
        .update({ amount_paid: nextPaid, status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', fee.id);

      // Notify linked parents
      const { data: parentLinks } = await admin
        .from('parent_students')
        .select('parents(profile_id)')
        .eq('student_id', fee.student_id);
      for (const l of parentLinks ?? []) {
        const pid = (l as unknown as { parents?: { profile_id?: string } }).parents?.profile_id;
        if (pid) {
          await admin.from('notifications').insert({
            user_id: pid,
            title: 'Payment Verified',
            body: `GHS ${numAmount.toFixed(2)} received for ${fee.title}. Receipt: ${receiptNumber}`,
            category: 'finance',
            link_tab: 'fees',
          });
        }
      }
    }

    res.status(201).json({ payment });
  });

  app.post('/api/admin/payments/:id/verify', ...adminOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { action } = req.body ?? {};
    if (action !== 'verify' && action !== 'reject') {
      res.status(400).json({ error: 'Action must be verify or reject.' });
      return;
    }

    const { data: payment, error: pErr } = await admin
      .from('payments')
      .select('*, fees(*)')
      .eq('id', req.params.id)
      .single();
    if (pErr || !payment) {
      res.status(404).json({ error: 'Payment not found.' });
      return;
    }
    if (payment.status !== 'pending') {
      res.status(400).json({ error: 'Only pending payments can be verified or rejected.' });
      return;
    }

    if (action === 'reject') {
      const { data: updated } = await admin
        .from('payments')
        .update({
          status: 'rejected',
          verified_by: req.profile!.id,
          verified_at: new Date().toISOString(),
        })
        .eq('id', payment.id)
        .select('*')
        .single();
      res.json({ payment: updated });
      return;
    }

    const receiptNumber = `LOJIS-RCP-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const { data: updated, error: uErr } = await admin
      .from('payments')
      .update({
        status: 'verified',
        receipt_number: receiptNumber,
        verified_by: req.profile!.id,
        verified_at: new Date().toISOString(),
      })
      .eq('id', payment.id)
      .select('*')
      .single();
    if (uErr) {
      res.status(400).json({ error: uErr.message });
      return;
    }

    const fee = payment.fees;
    if (fee) {
      const nextPaid = Number(fee.amount_paid || 0) + Number(payment.amount || 0);
      const nextStatus = nextPaid >= Number(fee.amount_due) ? 'paid' : 'partial';
      await admin
        .from('fees')
        .update({ amount_paid: nextPaid, status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', fee.id);
    }

    res.json({ payment: updated });
  });

  // Timetables
  app.get('/api/admin/timetables', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from('timetables')
      .select('*, classes(name), subjects(name, code), teacher:teacher_id(full_name)')
      .order('day_of_week')
      .order('start_time');
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ timetables: data ?? [] });
  });

  app.post('/api/admin/timetables', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { classId, subjectId, teacherId, dayOfWeek, startTime, endTime, room } = req.body ?? {};
    if (!classId || !subjectId || !dayOfWeek || !startTime || !endTime) {
      res.status(400).json({ error: 'Class, subject, day, start time, and end time are required.' });
      return;
    }
    const { data, error } = await admin
      .from('timetables')
      .insert({
        class_id: classId,
        subject_id: subjectId,
        teacher_id: teacherId || null,
        day_of_week: dayOfWeek,
        start_time: startTime,
        end_time: endTime,
        room: room ? String(room).trim() : null,
      })
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ entry: data });
  });

  app.delete('/api/admin/timetables/:id', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    await admin.from('timetables').delete().eq('id', req.params.id);
    res.json({ ok: true });
  });

  // Announcements (Admin)
  app.get('/api/admin/announcements', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from('announcements')
      .select('*, classes(name), author:author_id(full_name)')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ announcements: data ?? [] });
  });

  app.post('/api/admin/announcements', ...adminOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { title, titleTw, body, bodyTw, scope, classId, isUrgent } = req.body ?? {};
    if (!title || !body) {
      res.status(400).json({ error: 'Title and message body are required.' });
      return;
    }
    const validScope = ['school', 'class', 'staff', 'parents'].includes(scope) ? scope : 'school';
    const { data, error } = await admin
      .from('announcements')
      .insert({
        title: String(title).trim(),
        title_tw: titleTw ? String(titleTw).trim() : null,
        body: String(body).trim(),
        body_tw: bodyTw ? String(bodyTw).trim() : null,
        scope: validScope,
        class_id: validScope === 'class' && classId ? classId : null,
        author_id: req.profile!.id,
        is_urgent: Boolean(isUrgent),
      })
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    // Fan out in-app notifications to active users matching scope
    let profileQuery = admin.from('profiles').select('id').eq('is_active', true).neq('id', req.profile!.id);
    if (validScope === 'parents') profileQuery = profileQuery.eq('role', 'parent');
    if (validScope === 'staff') profileQuery = profileQuery.in('role', ['teacher', 'admin']);
    const { data: targets } = await profileQuery;
    if (targets && targets.length > 0) {
      await admin.from('notifications').insert(
        targets.map((t) => ({
          user_id: t.id,
          title: String(title).trim(),
          body: String(body).trim().slice(0, 140),
          category: 'announcement',
          link_tab: 'announcements',
        }))
      );
    }

    res.status(201).json({ announcement: data });
  });

  // User Accounts & School Settings (Admin)
  app.get('/api/admin/users', ...adminOnly, async (_req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data, error } = await admin
      .from('profiles')
      .select('id, email, full_name, phone, role, preferred_language, is_active, created_at')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ users: data ?? [] });
  });

  app.patch('/api/admin/users/:id', ...adminOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    if (req.params.id === req.profile!.id && req.body?.isActive === false) {
      res.status(400).json({ error: 'You cannot deactivate your own active administrator account.' });
      return;
    }
    const { isActive, newPassword } = req.body ?? {};
    if (typeof newPassword === 'string' && newPassword.length > 0) {
      if (newPassword.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters.' });
        return;
      }
      const { error: pwErr } = await admin.auth.admin.updateUserById(req.params.id, {
        password: newPassword,
      });
      if (pwErr) {
        res.status(400).json({ error: pwErr.message });
        return;
      }
    }

    if (typeof isActive === 'boolean') {
      const { data, error } = await admin
        .from('profiles')
        .update({ is_active: isActive, updated_at: new Date().toISOString() })
        .eq('id', req.params.id)
        .select('*')
        .single();
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      res.json({ user: data });
      return;
    }

    res.json({ ok: true });
  });

  app.patch('/api/admin/school-settings', ...adminOnly, async (req, res) => {
    const admin = createSupabaseAdminClient()!;
    const { schoolName, motto, contactEmail, contactPhone, address, crestBase64, crestMimeType } =
      req.body ?? {};

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof schoolName === 'string' && schoolName.trim()) updates.school_name = schoolName.trim();
    if (typeof motto === 'string' && motto.trim()) updates.motto = motto.trim();
    if (typeof contactEmail === 'string') updates.contact_email = contactEmail.trim() || null;
    if (typeof contactPhone === 'string') updates.contact_phone = contactPhone.trim() || null;
    if (typeof address === 'string') updates.address = address.trim() || null;

    if (typeof crestBase64 === 'string' && crestBase64.length > 0) {
      const allowedMimes: Record<string, string> = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/webp': 'webp',
      };
      const ext = allowedMimes[crestMimeType];
      if (!ext) {
        res.status(400).json({ error: 'School crest must be a PNG, JPEG, or WebP image.' });
        return;
      }
      const raw = crestBase64.includes(',') ? crestBase64.split(',')[1] : crestBase64;
      const buffer = Buffer.from(raw, 'base64');
      const filePath = `crest-${Date.now()}.${ext}`;
      const { error: upErr } = await admin.storage
        .from('school-assets')
        .upload(filePath, buffer, { contentType: crestMimeType, upsert: true });
      if (upErr) {
        res.status(500).json({ error: 'Unable to upload crest: ' + upErr.message });
        return;
      }
      const { data: pub } = admin.storage.from('school-assets').getPublicUrl(filePath);
      updates.crest_url = pub.publicUrl;
    }

    const { data, error } = await admin
      .from('school_settings')
      .update(updates)
      .eq('id', 1)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ schoolSettings: data });
  });

  // ==========================================
  // TEACHER ROUTES (STRICTLY ASSIGNED CLASSES)
  // ==========================================
  const teacherOnly = [requireAuth, requireRole(['teacher'])];

  app.get('/api/teacher/dashboard', ...teacherOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const teacherId = req.profile!.id;

    const [{ data: homeroomClasses }, { data: subjectAssignments }] = await Promise.all([
      admin.from('classes').select('*').eq('class_teacher_id', teacherId).eq('is_active', true),
      admin
        .from('teacher_class_subjects')
        .select('*, classes(*), subjects(*)')
        .eq('teacher_id', teacherId),
    ]);

    const classMap = new Map<string, Record<string, unknown>>();
    for (const c of homeroomClasses ?? []) classMap.set(c.id, c);
    for (const sa of subjectAssignments ?? []) {
      const cls = (sa as unknown as { classes?: { id: string } }).classes;
      if (cls) classMap.set(cls.id, cls);
    }
    const assignedClassIds = Array.from(classMap.keys());

    if (assignedClassIds.length === 0) {
      const { data: schoolAnnouncements } = await admin
        .from('announcements')
        .select('*')
        .in('scope', ['school', 'staff'])
        .order('created_at', { ascending: false })
        .limit(20);
      res.json({
        classes: [],
        subjectAssignments: [],
        students: [],
        attendance: [],
        results: [],
        assignments: [],
        materials: [],
        timetable: [],
        announcements: schoolAnnouncements ?? [],
      });
      return;
    }

    const [
      studentsRes,
      attendanceRes,
      resultsRes,
      assignmentsRes,
      materialsRes,
      timetableRes,
      announcementsRes,
    ] = await Promise.all([
      admin
        .from('students')
        .select('*, classes(id, name)')
        .in('class_id', assignedClassIds)
        .eq('is_active', true)
        .order('last_name'),
      admin
        .from('attendance')
        .select('*, students(first_name, last_name, admission_number)')
        .in('class_id', assignedClassIds)
        .order('date', { ascending: false })
        .limit(150),
      admin
        .from('exam_results')
        .select('*, students(first_name, last_name, admission_number), subjects(name, code)')
        .in('class_id', assignedClassIds)
        .order('created_at', { ascending: false })
        .limit(200),
      admin
        .from('assignments')
        .select('*, classes(name), subjects(name, code)')
        .in('class_id', assignedClassIds)
        .order('due_date', { ascending: false }),
      admin
        .from('learning_materials')
        .select('*, classes(name), subjects(name, code)')
        .in('class_id', assignedClassIds)
        .order('created_at', { ascending: false }),
      admin
        .from('timetables')
        .select('*, classes(name), subjects(name, code)')
        .or(`teacher_id.eq.${teacherId},class_id.in.(${assignedClassIds.join(',')})`)
        .order('day_of_week')
        .order('start_time'),
      admin
        .from('announcements')
        .select('*, classes(name)')
        .or(`scope.in.(school,staff),class_id.in.(${assignedClassIds.join(',')})`)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    const materialsWithUrls = await Promise.all(
      (materialsRes.data ?? []).map(async (m) => {
        if (m.file_url && !m.file_url.startsWith('http')) {
          const { data: signed } = await admin.storage
            .from('learning-materials')
            .createSignedUrl(m.file_url, 3600);
          return { ...m, signed_file_url: signed?.signedUrl ?? null };
        }
        return { ...m, signed_file_url: m.file_url };
      })
    );

    res.json({
      classes: Array.from(classMap.values()),
      subjectAssignments: subjectAssignments ?? [],
      students: studentsRes.data ?? [],
      attendance: attendanceRes.data ?? [],
      results: resultsRes.data ?? [],
      assignments: assignmentsRes.data ?? [],
      materials: materialsWithUrls,
      timetable: timetableRes.data ?? [],
      announcements: announcementsRes.data ?? [],
    });
  });

  app.post('/api/teacher/attendance', ...teacherOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { classId, date, entries } = req.body ?? {};
    if (!classId || !date || !Array.isArray(entries) || entries.length === 0) {
      res.status(400).json({ error: 'Class, date, and attendance entries are required.' });
      return;
    }

    if (!(await teacherHasClass(admin, req.profile!.id, classId))) {
      res.status(403).json({ error: 'You are not assigned to this class.' });
      return;
    }

    const rows = entries
      .filter((e) => e.studentId && ['present', 'absent', 'late', 'excused'].includes(e.status))
      .map((e) => ({
        student_id: e.studentId,
        class_id: classId,
        date,
        status: e.status,
        remarks: e.remarks ? String(e.remarks).trim() : null,
        recorded_by: req.profile!.id,
        updated_at: new Date().toISOString(),
      }));

    const { error } = await admin.from('attendance').upsert(rows, { onConflict: 'student_id,date' });
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    res.json({ ok: true, savedCount: rows.length });
  });

  app.post('/api/teacher/results', ...teacherOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { studentId, classId, subjectId, term, caScore, examScore, published } = req.body ?? {};
    const ca = Number(caScore);
    const exam = Number(examScore);

    if (!studentId || !classId || !subjectId || !term) {
      res.status(400).json({ error: 'Student, class, subject, and term are required.' });
      return;
    }
    if (Number.isNaN(ca) || ca < 0 || ca > 40 || Number.isNaN(exam) || exam < 0 || exam > 60) {
      res.status(400).json({ error: 'Continuous assessment must be 0–40 and exam score 0–60.' });
      return;
    }

    if (!(await teacherHasClass(admin, req.profile!.id, classId))) {
      res.status(403).json({ error: 'You are not assigned to this class.' });
      return;
    }

    const { data: currentYear } = await admin
      .from('academic_years')
      .select('id')
      .eq('is_current', true)
      .maybeSingle();

    const { grade, remarks } = computeGrade(ca + exam);

    const { data, error } = await admin
      .from('exam_results')
      .upsert(
        {
          student_id: studentId,
          class_id: classId,
          subject_id: subjectId,
          academic_year_id: currentYear?.id || null,
          term: String(term).trim(),
          ca_score: ca,
          exam_score: exam,
          grade,
          remarks,
          published: Boolean(published),
          recorded_by: req.profile!.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'student_id,subject_id,academic_year_id,term' }
      )
      .select('*, students(first_name, last_name), subjects(name, code)')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ result: data });
  });

  app.post('/api/teacher/assignments', ...teacherOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { classId, subjectId, title, description, dueDate, maxScore } = req.body ?? {};
    if (!classId || !subjectId || !title || !description || !dueDate) {
      res.status(400).json({ error: 'Class, subject, title, description, and due date are required.' });
      return;
    }

    if (!(await teacherHasClass(admin, req.profile!.id, classId))) {
      res.status(403).json({ error: 'You are not assigned to this class.' });
      return;
    }

    const { data, error } = await admin
      .from('assignments')
      .insert({
        class_id: classId,
        subject_id: subjectId,
        teacher_id: req.profile!.id,
        title: String(title).trim(),
        description: String(description).trim(),
        due_date: dueDate,
        max_score: Number(maxScore) || 100,
      })
      .select('*, classes(name), subjects(name, code)')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    res.status(201).json({ assignment: data });
  });

  app.post('/api/teacher/materials', ...teacherOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { classId, subjectId, title, description, materialType, externalUrl, fileBase64, fileName, mimeType } =
      req.body ?? {};

    if (!classId || !subjectId || !title) {
      res.status(400).json({ error: 'Class, subject, and material title are required.' });
      return;
    }
    if (!(await teacherHasClass(admin, req.profile!.id, classId))) {
      res.status(403).json({ error: 'You are not assigned to this class.' });
      return;
    }

    let fileUrl = sanitizeSafeUrl(externalUrl);
    let storedFileName = fileName ? String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_') : null;

    if (typeof fileBase64 === 'string' && fileBase64.length > 0) {
      if (fileBase64.length > 10_000_000) {
        res.status(400).json({ error: 'Material file exceeds maximum allowed size (~7MB).' });
        return;
      }
      const raw = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
      const buffer = Buffer.from(raw, 'base64');
      const safeName = storedFileName || `material-${Date.now()}`;
      const path = `${classId}/${Date.now()}-${safeName}`;
      const { error: upErr } = await admin.storage
        .from('learning-materials')
        .upload(path, buffer, {
          contentType: typeof mimeType === 'string' ? mimeType : 'application/octet-stream',
        });
      if (upErr) {
        res.status(500).json({ error: 'Upload failed: ' + upErr.message });
        return;
      }
      fileUrl = path;
      storedFileName = safeName;
    }

    if (!fileUrl) {
      res.status(400).json({ error: 'Provide a valid https/http resource link or upload a file.' });
      return;
    }

    const { data, error } = await admin
      .from('learning_materials')
      .insert({
        class_id: classId,
        subject_id: subjectId,
        teacher_id: req.profile!.id,
        title: String(title).trim(),
        description: description ? String(description).trim() : null,
        material_type: materialType || 'document',
        file_url: fileUrl,
        file_name: storedFileName,
      })
      .select('*, classes(name), subjects(name, code)')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    res.status(201).json({ material: data });
  });

  app.post('/api/teacher/announcements', ...teacherOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { classId, title, titleTw, body, bodyTw, isUrgent } = req.body ?? {};
    if (!classId || !title || !body) {
      res.status(400).json({ error: 'Class, title, and message body are required.' });
      return;
    }
    if (!(await teacherHasClass(admin, req.profile!.id, classId))) {
      res.status(403).json({ error: 'You are not assigned to this class.' });
      return;
    }

    const { data, error } = await admin
      .from('announcements')
      .insert({
        title: String(title).trim(),
        title_tw: titleTw ? String(titleTw).trim() : null,
        body: String(body).trim(),
        body_tw: bodyTw ? String(bodyTw).trim() : null,
        scope: 'class',
        class_id: classId,
        author_id: req.profile!.id,
        is_urgent: Boolean(isUrgent),
      })
      .select('*, classes(name)')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }

    res.status(201).json({ announcement: data });
  });

  // ==========================================
  // PARENT ROUTES (LINKED CHILDREN ONLY)
  // ==========================================
  const parentOnly = [requireAuth, requireRole(['parent'])];

  app.get('/api/parent/dashboard', ...parentOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data: parentRec } = await admin
      .from('parents')
      .select('*')
      .eq('profile_id', req.profile!.id)
      .maybeSingle();

    if (!parentRec) {
      res.json({
        parent: null,
        children: [],
        attendance: [],
        results: [],
        assignments: [],
        fees: [],
        payments: [],
        announcements: [],
      });
      return;
    }

    const { data: links } = await admin
      .from('parent_students')
      .select('relationship, is_primary, students(*, classes(id, name, level, class_teacher_id, class_teacher:class_teacher_id(id, full_name)))')
      .eq('parent_id', parentRec.id);

    const children = (links ?? [])
      .map((l) => (l as unknown as { students?: Record<string, unknown>; relationship: string }).students)
      .filter(Boolean) as Array<{ id: string; class_id?: string | null }>;

    const childIds = children.map((c) => c.id);
    const classIds = Array.from(new Set(children.map((c) => c.class_id).filter(Boolean) as string[]));

    if (childIds.length === 0) {
      const { data: schoolAnnouncements } = await admin
        .from('announcements')
        .select('*')
        .in('scope', ['school', 'parents'])
        .order('created_at', { ascending: false })
        .limit(20);
      res.json({
        parent: parentRec,
        children: [],
        attendance: [],
        results: [],
        assignments: [],
        fees: [],
        payments: [],
        announcements: schoolAnnouncements ?? [],
      });
      return;
    }

    const [attendanceRes, resultsRes, assignmentsRes, feesRes, paymentsRes, announcementsRes] =
      await Promise.all([
        admin
          .from('attendance')
          .select('*')
          .in('student_id', childIds)
          .order('date', { ascending: false })
          .limit(120),
        admin
          .from('exam_results')
          .select('*, subjects(name, code)')
          .in('student_id', childIds)
          .eq('published', true)
          .order('created_at', { ascending: false }),
        classIds.length > 0
          ? admin
              .from('assignments')
              .select('*, subjects(name, code), classes(name)')
              .in('class_id', classIds)
              .order('due_date', { ascending: false })
          : Promise.resolve({ data: [] }),
        admin
          .from('fees')
          .select('*')
          .in('student_id', childIds)
          .order('due_date', { ascending: false }),
        admin
          .from('payments')
          .select('*, fees(title, term)')
          .in('student_id', childIds)
          .order('payment_date', { ascending: false }),
        admin
          .from('announcements')
          .select('*, classes(name)')
          .or(
            classIds.length > 0
              ? `scope.in.(school,parents),class_id.in.(${classIds.join(',')})`
              : 'scope.in.(school,parents)'
          )
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

    res.json({
      parent: parentRec,
      children,
      attendance: attendanceRes.data ?? [],
      results: resultsRes.data ?? [],
      assignments: assignmentsRes.data ?? [],
      fees: feesRes.data ?? [],
      payments: paymentsRes.data ?? [],
      announcements: announcementsRes.data ?? [],
    });
  });

  // ==========================================
  // STUDENT ROUTES (OWN RECORDS ONLY)
  // ==========================================
  const studentOnly = [requireAuth, requireRole(['student'])];

  app.get('/api/student/dashboard', ...studentOnly, async (req: AuthedRequest, res) => {
    const admin = createSupabaseAdminClient()!;
    const { data: student } = await admin
      .from('students')
      .select('*, classes(id, name, level, room, class_teacher:class_teacher_id(full_name))')
      .eq('profile_id', req.profile!.id)
      .maybeSingle();

    if (!student) {
      res.json({
        student: null,
        attendance: [],
        results: [],
        assignments: [],
        materials: [],
        timetable: [],
        announcements: [],
      });
      return;
    }

    const classId = student.class_id;
    const [attendanceRes, resultsRes, assignmentsRes, materialsRes, timetableRes, announcementsRes] =
      await Promise.all([
        admin
          .from('attendance')
          .select('*')
          .eq('student_id', student.id)
          .order('date', { ascending: false })
          .limit(90),
        admin
          .from('exam_results')
          .select('*, subjects(name, code)')
          .eq('student_id', student.id)
          .eq('published', true)
          .order('created_at', { ascending: false }),
        classId
          ? admin
              .from('assignments')
              .select('*, subjects(name, code), teacher:teacher_id(full_name)')
              .eq('class_id', classId)
              .order('due_date', { ascending: false })
          : Promise.resolve({ data: [] }),
        classId
          ? admin
              .from('learning_materials')
              .select('*, subjects(name, code), teacher:teacher_id(full_name)')
              .eq('class_id', classId)
              .order('created_at', { ascending: false })
          : Promise.resolve({ data: [] }),
        classId
          ? admin
              .from('timetables')
              .select('*, subjects(name, code), teacher:teacher_id(full_name)')
              .eq('class_id', classId)
              .order('day_of_week')
              .order('start_time')
          : Promise.resolve({ data: [] }),
        admin
          .from('announcements')
          .select('*, classes(name)')
          .or(classId ? `scope.eq.school,class_id.eq.${classId}` : 'scope.eq.school')
          .order('created_at', { ascending: false })
          .limit(30),
      ]);

    const materialsWithUrls = await Promise.all(
      (materialsRes.data ?? []).map(async (m) => {
        if (m.file_url && !m.file_url.startsWith('http')) {
          const { data: signed } = await admin.storage
            .from('learning-materials')
            .createSignedUrl(m.file_url, 3600);
          return { ...m, signed_file_url: signed?.signedUrl ?? null };
        }
        return { ...m, signed_file_url: m.file_url };
      })
    );

    res.json({
      student,
      attendance: attendanceRes.data ?? [],
      results: resultsRes.data ?? [],
      assignments: assignmentsRes.data ?? [],
      materials: materialsWithUrls,
      timetable: timetableRes.data ?? [],
      announcements: announcementsRes.data ?? [],
    });
  });
}
