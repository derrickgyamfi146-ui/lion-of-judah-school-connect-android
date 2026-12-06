import React, { useEffect, useRef, useState } from 'react';
import { Loader2, MessageSquare, Mic, Send, Square, Trash2, Volume2, VolumeX } from 'lucide-react';
import type { ContactPerson, LanguageCode, MessageItem, UserProfile } from '../types';
import { getCopy } from '../i18n/translations';
import { apiRequest, ApiError, formatDate } from '../utils/api';
import { speakText, stopSpeaking } from '../utils/voice';

interface CommunicationsViewProps {
  token: string;
  profile: UserProfile;
  language: LanguageCode;
  voiceRate?: number;
}

export const CommunicationsView: React.FC<CommunicationsViewProps> = ({
  token,
  profile,
  language,
  voiceRate = 0.95,
}) => {
  const t = getCopy(language);
  const [contacts, setContacts] = useState<ContactPerson[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [recipientId, setRecipientId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioMime, setAudioMime] = useState<string>('audio/webm');
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, mRes] = await Promise.all([
        apiRequest<{ contacts: ContactPerson[] }>('/api/communications/contacts', { token }),
        apiRequest<{ messages: MessageItem[] }>('/api/communications/messages', { token }),
      ]);
      setContacts(cRes.contacts);
      setMessages(mRes.messages);
      if (cRes.contacts.length > 0 && !recipientId) {
        setRecipientId(cRes.contacts[0].id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load messages.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    return () => {
      stopSpeaking();
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [token]);

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Voice recording is not supported on this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];
      setAudioMime(mimeType);
      setRecordSeconds(0);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const preview = URL.createObjectURL(blob);
        setAudioPreviewUrl(preview);

        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setAudioBase64(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Microphone permission is needed to record a voice message.');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
  };

  const clearAudio = () => {
    if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    setAudioPreviewUrl(null);
    setAudioBase64(null);
    setRecordSeconds(0);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    if (!recipientId) {
      setError('Please select a recipient.');
      return;
    }
    setSending(true);
    try {
      await apiRequest('/api/communications/messages', {
        method: 'POST',
        token,
        body: {
          recipientId,
          subject: subject.trim() || null,
          body: body.trim() || null,
          audioBase64,
          audioMimeType: audioMime,
          audioDurationSec: audioBase64 ? recordSeconds : null,
        },
      });
      setSubject('');
      setBody('');
      clearAudio();
      setStatusMsg('Message delivered.');
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleSpeak = (msg: MessageItem) => {
    if (speakingId === msg.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    const senderName = msg.sender?.full_name || 'School';
    const text = `Message from ${senderName}. ${msg.subject ? msg.subject + '. ' : ''}${msg.body || ''}`;
    setSpeakingId(msg.id);
    speakText(text, {
      rate: voiceRate,
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      {/* Compose Message & Voice Note */}
      <div className="lg:col-span-5">
        <form
          onSubmit={handleSend}
          className="bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 sm:p-6 space-y-4"
        >
          <h2 className="font-display text-xl font-bold text-[#0B1F3A]">
            {t.parentPortal.contactSchool}
          </h2>

          {error && (
            <div className="rounded-xl bg-[#FEF2F2] border border-[#B91C1C]/20 p-3 text-xs text-[#991B1B]">
              {error}
            </div>
          )}
          {statusMsg && (
            <div className="rounded-xl bg-[#F0FDF4] border border-[#15803D]/20 p-3 text-xs text-[#166534]">
              {statusMsg}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
              {t.parentPortal.selectRecipient}
            </label>
            <select
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
              disabled={contacts.length === 0}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 bg-white text-sm"
            >
              {contacts.length === 0 ? (
                <option value="">No authorized contacts available yet</option>
              ) : (
                contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.role})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">
              Subject (optional)
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Homework question or absence notice"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#0B1F3A]/20 bg-white text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#0B1F3A] mb-1.5">Message</label>
            <textarea
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={t.parentPortal.typeMessage}
              className="w-full p-3.5 rounded-xl border border-[#0B1F3A]/20 bg-white text-sm resize-y"
            />
          </div>

          {/* Voice Note Recorder */}
          <div className="rounded-2xl bg-[#FAF8F3] border border-[#0B1F3A]/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0B1F3A]">Voice Message</span>
              {recording && (
                <span className="text-xs font-mono-tabular font-semibold text-[#B91C1C]">
                  Recording {recordSeconds}s
                </span>
              )}
            </div>

            {!audioPreviewUrl ? (
              <button
                type="button"
                onClick={recording ? stopRecording : startRecording}
                className={`w-full min-h-[48px] rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  recording
                    ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                    : 'bg-white border border-[#0B1F3A]/20 text-[#0B1F3A] hover:bg-[#0B1F3A]/5'
                }`}
              >
                {recording ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>{t.parentPortal.stopRecording}</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 text-[#9A7222]" />
                    <span>{t.parentPortal.recordVoice}</span>
                  </>
                )}
              </button>
            ) : (
              <div className="space-y-2">
                <audio controls src={audioPreviewUrl} className="w-full h-10" />
                <button
                  type="button"
                  onClick={clearAudio}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove voice recording
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={sending || contacts.length === 0}
            className="w-full min-h-[48px] rounded-2xl bg-[#0B1F3A] text-white font-semibold text-sm hover:bg-[#143058] disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{t.parentPortal.send}</span>
          </button>
        </form>
      </div>

      {/* Message History */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-[#0B1F3A]/10 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[#0B1F3A] mb-4">Message History</h2>

        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#5A677D]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading messages...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="py-12 text-center">
            <MessageSquare className="w-9 h-9 text-[#0B1F3A]/20 mx-auto" />
            <p className="mt-3 text-sm font-semibold text-[#0B1F3A]">No messages yet</p>
            <p className="mt-1 text-xs text-[#5A677D]">
              Sent and received text or voice messages will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#0B1F3A]/10">
            {messages.map((m) => {
              const isSent = m.sender_id === profile.id;
              const partnerName = isSent
                ? `To ${m.recipient?.full_name || 'Recipient'}`
                : `From ${m.sender?.full_name || 'Sender'}`;
              return (
                <div key={m.id} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A677D]">
                    <span className="font-semibold text-[#0B1F3A]">
                      {partnerName} · {isSent ? m.recipient?.role : m.sender?.role}
                    </span>
                    <span>{formatDate(m.created_at)}</span>
                  </div>
                  {m.subject && <p className="text-sm font-semibold text-[#0B1F3A]">{m.subject}</p>}
                  {m.body && <p className="text-sm text-[#3E4C63] leading-relaxed">{m.body}</p>}
                  {m.signed_audio_url && (
                    <div className="pt-1">
                      <audio controls src={m.signed_audio_url} className="w-full max-w-sm h-10" />
                    </div>
                  )}
                  {m.body && (
                    <div>
                      <button
                        type="button"
                        onClick={() => handleToggleSpeak(m)}
                        className="min-h-[36px] px-3 py-1 rounded-lg bg-[#FAF8F3] border border-[#0B1F3A]/15 text-xs font-semibold text-[#0B1F3A] inline-flex items-center gap-1.5 hover:bg-[#0B1F3A]/5 cursor-pointer"
                      >
                        {speakingId === m.id ? (
                          <>
                            <VolumeX className="w-3.5 h-3.5 text-[#B91C1C]" />
                            <span>{t.parentPortal.stopReading}</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5 text-[#9A7222]" />
                            <span>{t.parentPortal.listen}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
