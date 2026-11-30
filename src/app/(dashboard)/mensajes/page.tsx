'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
  MessageSquare,
  Send,
  Users,
  BookOpen,
  Loader2,
  CheckCheck,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';

interface CourseContactOption {
  courseId: string;
  courseTitle: string;
  courseCode: string;
  contactId: string;
  contactName: string;
  contactRole: 'docente' | 'alumno';
  contactStudentId?: string | null;
}

interface CourseMessageRow {
  id: string;
  course_id: string;
  sender_id: string;
  recipient_id: string;
  subject: string | null;
  content: string;
  is_read: boolean;
  created_at: string;
}

export default function MensajesAcademicosPage() {
  const supabase = createSupabaseBrowserClient();

  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [role, setRole] = useState<'docente' | 'alumno'>('alumno');

  const [contacts, setContacts] = useState<CourseContactOption[]>([]);
  const [selectedContact, setSelectedContact] =
    useState<CourseContactOption | null>(null);
  const [messages, setMessages] = useState<CourseMessageRow[]>([]);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);

  const loadContactsAndRole = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    setCurrentUserId(user.id);

    const { data: prof } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    const userRole: 'docente' | 'alumno' =
      prof?.role === 'docente' || user.user_metadata?.role === 'docente'
        ? 'docente'
        : 'alumno';
    setRole(userRole);

    if (userRole === 'docente') {
      // Para el docente: listar todos los alumnos inscritos en sus materias
      const { data: teacherCourses } = await supabase
        .from('courses')
        .select(
          `
          id,
          title,
          course_code,
          course_enrollments (
            student_id,
            profiles:student_id (
              id,
              full_name,
              student_id
            )
          )
        `
        )
        .eq('teacher_id', user.id);

      const list: CourseContactOption[] = [];
      (teacherCourses || []).forEach((c: Record<string, unknown>) => {
        const enrolls = Array.isArray(c.course_enrollments)
          ? c.course_enrollments
          : [];
        enrolls.forEach((en: Record<string, unknown>) => {
          const stProf = Array.isArray(en.profiles)
            ? en.profiles[0]
            : (en.profiles as
                | { id?: string; full_name?: string; student_id?: string }
                | undefined);
          if (stProf?.id) {
            list.push({
              courseId: String(c.id),
              courseTitle: String(c.title),
              courseCode: String(c.course_code || 'SCD-1008'),
              contactId: String(stProf.id),
              contactName: String(stProf.full_name || 'Alumno'),
              contactRole: 'alumno',
              contactStudentId: stProf.student_id || null,
            });
          }
        });
      });

      setContacts(list);
      if (list.length > 0) setSelectedContact(list[0]);
    } else {
      // Para el alumno: listar los docentes titulares de sus materias inscritas
      const { data: studentCourses } = await supabase
        .from('courses')
        .select(
          `
          id,
          title,
          course_code,
          teacher_id,
          profiles:teacher_id (
            id,
            full_name
          )
        `
        );

      const list: CourseContactOption[] = [];
      (studentCourses || []).forEach((c: Record<string, unknown>) => {
        const tProf = Array.isArray(c.profiles)
          ? c.profiles[0]
          : (c.profiles as { id?: string; full_name?: string } | undefined);

        list.push({
          courseId: String(c.id),
          courseTitle: String(c.title),
          courseCode: String(c.course_code || 'SCD-1008'),
          contactId: String(c.teacher_id),
          contactName: String(tProf?.full_name || 'Docente Titular'),
          contactRole: 'docente',
        });
      });

      setContacts(list);
      if (list.length > 0) setSelectedContact(list[0]);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadContactsAndRole();
  }, [loadContactsAndRole]);

  const loadThreadMessages = useCallback(async () => {
    if (!selectedContact || !currentUserId) return;

    const { data } = await supabase
      .from('course_messages')
      .select('*')
      .eq('course_id', selectedContact.courseId)
      .or(
        `and(sender_id.eq.${currentUserId},recipient_id.eq.${selectedContact.contactId}),and(sender_id.eq.${selectedContact.contactId},recipient_id.eq.${currentUserId})`
      )
      .order('created_at', { ascending: true });

    if (data) {
      setMessages(data as CourseMessageRow[]);
      // Marcar como leídos los recibidos
      const unreadIds = data
        .filter((m) => m.recipient_id === currentUserId && !m.is_read)
        .map((m) => m.id);
      if (unreadIds.length > 0) {
        await supabase
          .from('course_messages')
          .update({ is_read: true })
          .in('id', unreadIds);
      }
    }
  }, [currentUserId, selectedContact, supabase]);

  useEffect(() => {
    loadThreadMessages();
    const interval = setInterval(loadThreadMessages, 10000);
    return () => clearInterval(interval);
  }, [loadThreadMessages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedContact || !currentUserId || !messageText.trim() || sending)
      return;

    setSending(true);
    try {
      const { data: inserted, error } = await supabase
        .from('course_messages')
        .insert({
          course_id: selectedContact.courseId,
          sender_id: currentUserId,
          recipient_id: selectedContact.contactId,
          content: messageText.trim(),
        })
        .select()
        .single();

      if (!error && inserted) {
        setMessages((prev) => [...prev, inserted as CourseMessageRow]);
        setMessageText('');
      }
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-20 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200/70 lg:col-span-4" />
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200/70 lg:col-span-8" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          {
            label: role === 'docente' ? 'Portal Docente' : 'Portal Alumno',
            href: role === 'docente' ? '/docente' : '/alumno',
          },
          { label: 'Mensajería Académica' },
        ]}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
          <MessageSquare className="h-3.5 w-3.5" />
          Comunicación Directa Docente – Alumno
        </span>
        <h1 className="mt-1.5 text-2xl font-bold text-slate-900">
          Centro de Mensajería Académica
        </h1>
        <p className="text-xs text-slate-500 sm:text-sm">
          Resuelve dudas sobre criterios de rúbrica, segundas oportunidades o retroalimentación de entregas en tus asignaturas.
        </p>
      </div>

      {contacts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 text-sm font-bold text-slate-800">
            Aún no hay conversaciones disponibles
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {role === 'docente'
              ? 'Cuando los alumnos se inscriban a tus asignaturas con su código de 6 caracteres, aparecerán aquí para enviarles mensajes directos.'
              : 'Únete a una asignatura con el código de 6 caracteres para escribirle directamente a tu docente titular.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Columna Izquierda: Lista de Contactos por Materia */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-4">
            <h2 className="border-b border-slate-100 pb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              {role === 'docente'
                ? 'Alumnos por Asignatura'
                : 'Docentes Titulares por Asignatura'}
            </h2>

            <div className="mt-3 max-h-[520px] space-y-2 overflow-y-auto pr-1">
              {contacts.map((c) => {
                const isSelected =
                  selectedContact?.courseId === c.courseId &&
                  selectedContact?.contactId === c.contactId;

                return (
                  <button
                    key={`${c.courseId}-${c.contactId}`}
                    type="button"
                    onClick={() => setSelectedContact(c)}
                    className={`flex w-full flex-col rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-indigo-950 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                        {c.courseCode}
                      </span>
                      {c.contactStudentId && (
                        <span className="font-mono text-[11px] font-extrabold text-indigo-700">
                          {c.contactStudentId}
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs font-bold text-slate-900 sm:text-sm">
                      {c.contactName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {c.courseTitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Columna Derecha: Hilo de Mensajes */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-8">
            {selectedContact ? (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">
                        {selectedContact.contactName}
                      </h3>
                      {selectedContact.contactStudentId && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-700">
                          No. Control: {selectedContact.contactStudentId}
                        </span>
                      )}
                    </div>
                    <p className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                      {selectedContact.courseCode} •{' '}
                      {selectedContact.courseTitle}
                    </p>
                  </div>
                </div>

                {/* Lista de Mensajes */}
                <div className="my-4 h-96 space-y-3 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50/60 p-4">
                  {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center">
                      <MessageSquare className="h-8 w-8 text-slate-300" />
                      <p className="mt-2 text-xs font-semibold text-slate-600">
                        Inicia la conversación académica con{' '}
                        {selectedContact.contactName}
                      </p>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.sender_id === currentUserId;
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            isMine ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div
                            className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm ${
                              isMine
                                ? 'bg-indigo-600 text-white'
                                : 'border border-slate-200 bg-white text-slate-800'
                            }`}
                          >
                            <p className="whitespace-pre-line">{msg.content}</p>
                          </div>
                          <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-400">
                            <span>
                              {new Date(msg.created_at).toLocaleString()}
                            </span>
                            {isMine && (
                              <CheckCheck
                                className={`h-3 w-3 ${
                                  msg.is_read
                                    ? 'text-indigo-600'
                                    : 'text-slate-300'
                                }`}
                              />
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Formulario de Envío */}
                <form
                  onSubmit={handleSendMessage}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={`Escribe un mensaje académico para ${selectedContact.contactName}...`}
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={sending || !messageText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 sm:text-sm"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Enviar
                  </button>
                </form>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
