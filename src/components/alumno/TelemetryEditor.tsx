'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Upload,
  FileText,
  Trash2,
  Send,
  Save,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Code2,
  Activity,
  CheckCircle2,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { SubmissionFileAttachment } from '@/lib/files/extractText';

export interface CognitiveTelemetryData {
  active_editing_seconds: number;
  keystroke_count: number;
  paste_events_count: number;
  massive_paste_alerts: Array<{
    timestamp: string;
    char_count: number;
    snippet_preview: string;
  }>;
  focus_loss_count: number;
  snapshots_count: number;
}

interface TelemetryEditorProps {
  assignmentId: string;
  studentId: string;
  isDeadlineExpired: boolean;
  initialSubmission?: {
    id: string;
    status: string;
    content_text: string;
    file_attachments: SubmissionFileAttachment[];
    telemetry: CognitiveTelemetryData;
  } | null;
  onSubmissionCompleted?: (submissionId: string) => void;
}

const ALLOWED_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.py',
  '.java',
  '.cpp',
  '.c',
  '.js',
  '.ts',
  '.txt',
  '.md',
];

export function TelemetryEditor({
  assignmentId,
  studentId,
  isDeadlineExpired,
  initialSubmission,
  onSubmissionCompleted,
}: TelemetryEditorProps) {
  const supabase = createSupabaseBrowserClient();

  const [submissionId, setSubmissionId] = useState<string | null>(
    initialSubmission?.id || null
  );
  const [status, setStatus] = useState<string>(
    initialSubmission?.status || 'borrador'
  );
  const [contentText, setContentText] = useState<string>(
    initialSubmission?.content_text || ''
  );
  const [attachments, setAttachments] = useState<SubmissionFileAttachment[]>(
    initialSubmission?.file_attachments || []
  );
  const [isCodeMode, setIsCodeMode] = useState(false);

  const [telemetry, setTelemetry] = useState<CognitiveTelemetryData>(
    initialSubmission?.telemetry || {
      active_editing_seconds: 0,
      keystroke_count: 0,
      paste_events_count: 0,
      massive_paste_alerts: [],
      focus_loss_count: 0,
      snapshots_count: 0,
    }
  );

  const [isUploading, setIsUploading] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSubmittingFinal, setIsSubmittingFinal] = useState(false);
  const [submitProgressStage, setSubmitProgressStage] = useState<
    null | { step: 1 | 2 | 3; label: string }
  >(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'info' | 'warning' | 'error' | 'success';
    text: string;
  } | null>(null);

  // Referencia para saber si el alumno estuvo escribiendo activamente en los últimos 15 segundos
  const lastActivityTimestampRef = useRef<number>(0);
  const isEditorFocusedRef = useRef<boolean>(false);

  const isLocked =
    isDeadlineExpired ||
    status === 'entregado' ||
    status === 'evaluando_ia' ||
    status === 'revision_docente' ||
    status === 'publicado';

  // Contador silencioso de tiempo activo de edición (se incrementa cada segundo si hay actividad reciente)
  useEffect(() => {
    if (isLocked) return;

    const timer = setInterval(() => {
      const now = Date.now();
      const recentlyActive = now - lastActivityTimestampRef.current < 15000;
      if (isEditorFocusedRef.current && recentlyActive) {
        setTelemetry((prev) => ({
          ...prev,
          active_editing_seconds: prev.active_editing_seconds + 1,
        }));
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isLocked]);

  // Guardar borrador en Supabase
  const saveDraftToDatabase = useCallback(
    async (
      currentText: string,
      currentFiles: SubmissionFileAttachment[],
      currentTelemetry: CognitiveTelemetryData,
      silent = false
    ) => {
      if (isLocked) return null;
      if (!silent) setIsSavingDraft(true);

      try {
        const updatedTelemetry: CognitiveTelemetryData = {
          ...currentTelemetry,
          snapshots_count: (currentTelemetry.snapshots_count || 0) + 1,
        };

        const { data, error } = await supabase
          .from('submissions')
          .upsert(
            {
              ...(submissionId ? { id: submissionId } : {}),
              assignment_id: assignmentId,
              student_id: studentId,
              status: 'borrador',
              content_text: currentText,
              file_attachments: currentFiles,
              telemetry: updatedTelemetry,
            },
            { onConflict: 'assignment_id,student_id' }
          )
          .select('id')
          .single();

        if (error) throw error;

        if (data?.id) {
          setSubmissionId(data.id);
        }
        setTelemetry(updatedTelemetry);
        setLastSavedAt(new Date().toLocaleTimeString());
        return data?.id || submissionId;
      } catch (err) {
        if (!silent) {
          setStatusMessage({
            type: 'error',
            text:
              err instanceof Error
                ? err.message
                : 'No se pudo guardar el borrador.',
          });
        }
        return null;
      } finally {
        if (!silent) setIsSavingDraft(false);
      }
    },
    [assignmentId, isLocked, studentId, submissionId, supabase]
  );

  // Auto-guardado cada 30 segundos si hubo cambios
  useEffect(() => {
    if (isLocked) return;
    const interval = setInterval(() => {
      if (Date.now() - lastActivityTimestampRef.current < 30000) {
        saveDraftToDatabase(contentText, attachments, telemetry, true);
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [attachments, contentText, isLocked, saveDraftToDatabase, telemetry]);

  // Captura de pulsaciones de teclado
  const handleKeyDown = () => {
    if (isLocked) return;
    lastActivityTimestampRef.current = Date.now();
    setTelemetry((prev) => ({
      ...prev,
      keystroke_count: prev.keystroke_count + 1,
    }));
  };

  // Detector de Pegado Masivo (> 250 caracteres de golpe) sin bloquear la entrega
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (isLocked) return;
    lastActivityTimestampRef.current = Date.now();
    const pastedText = e.clipboardData.getData('text') || '';
    const charCount = pastedText.length;

    setTelemetry((prev) => {
      const nextMassiveAlerts =
        charCount > 250
          ? [
              ...prev.massive_paste_alerts,
              {
                timestamp: new Date().toISOString(),
                char_count: charCount,
                snippet_preview: pastedText.slice(0, 140),
              },
            ]
          : prev.massive_paste_alerts;

      return {
        ...prev,
        paste_events_count: prev.paste_events_count + 1,
        massive_paste_alerts: nextMassiveAlerts,
      };
    });

    if (charCount > 250) {
      setStatusMessage({
        type: 'warning',
        text: `Aviso de Trazabilidad: Se registró un pegado de bloque extenso (${charCount} caracteres). Tu entrega no se bloqueará, pero te recomendamos documentar tus fuentes o decisiones propias.`,
      });
    }
  };

  // Subida de múltiples archivos (.pdf, .docx, .py, .java, .cpp, .txt) a Supabase Storage
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isLocked || !e.target.files || e.target.files.length === 0) return;

    setIsUploading(true);
    setStatusMessage(null);

    const files = Array.from(e.target.files);
    const uploadedList: SubmissionFileAttachment[] = [...attachments];

    try {
      for (const file of files) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const storagePath = `${studentId}/${assignmentId}/${Date.now()}_${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from('submissions')
          .upload(storagePath, file, { upsert: true });

        if (uploadError) throw uploadError;

        uploadedList.push({
          name: file.name,
          storage_path: storagePath,
          mime_type: file.type || 'application/octet-stream',
          size_bytes: file.size,
        });
      }

      setAttachments(uploadedList);
      await saveDraftToDatabase(contentText, uploadedList, telemetry, true);
      setStatusMessage({
        type: 'info',
        text: 'Archivos adjuntados y sincronizados en tu borrador.',
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Error al subir archivos a Supabase Storage.',
      });
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveAttachment = async (index: number) => {
    if (isLocked) return;
    const target = attachments[index];
    if (target?.storage_path) {
      await supabase.storage.from('submissions').remove([target.storage_path]);
    }
    const nextFiles = attachments.filter((_, idx) => idx !== index);
    setAttachments(nextFiles);
    await saveDraftToDatabase(contentText, nextFiles, telemetry, true);
  };

  // Entregar Tarea Definitiva y Disparar Pipeline Automatizado (/api/ai/evaluate-submission)
  const handleFinalSubmit = async () => {
    if (isLocked) return;

    if (contentText.trim().length < 10 && attachments.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'Debes redactar tu respuesta en el editor o adjuntar al menos un archivo antes de entregar.',
      });
      return;
    }

    setIsSubmittingFinal(true);
    setStatusMessage(null);
    setSubmitProgressStage({
      step: 1,
      label: '1/3 Guardando entrega y telemetría cognitiva...',
    });

    try {
      const { data: savedRow, error: submitErr } = await supabase
        .from('submissions')
        .upsert(
          {
            ...(submissionId ? { id: submissionId } : {}),
            assignment_id: assignmentId,
            student_id: studentId,
            status: 'entregado',
            content_text: contentText,
            file_attachments: attachments,
            telemetry,
            submitted_at: new Date().toISOString(),
          },
          { onConflict: 'assignment_id,student_id' }
        )
        .select('id')
        .single();

      if (submitErr || !savedRow) throw submitErr;

      setSubmissionId(savedRow.id);
      setStatus('entregado');

      setSubmitProgressStage({
        step: 2,
        label:
          '2/3 Analizando trazabilidad, similitud y rúbrica con Gemini en paralelo...',
      });

      // Disparar automáticamente el Pipeline de Evaluación con IA (Pasos A, B, C y D en paralelo)
      const evalResp = await fetch('/api/ai/evaluate-submission', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId: savedRow.id }),
      });

      setSubmitProgressStage({
        step: 3,
        label: '3/3 ¡Listo! Entrega y evaluación preliminar registradas.',
      });

      if (evalResp.ok) {
        setStatus('revision_docente');
        setStatusMessage({
          type: 'success',
          text: '¡Tarea entregada! El motor de IA ha procesado la evaluación preliminar y fue enviada a tu docente para revisión final.',
        });
      } else {
        setStatusMessage({
          type: 'success',
          text: '¡Tarea entregada correctamente dentro del plazo!',
        });
      }

      onSubmissionCompleted?.(savedRow.id);
    } catch (err) {
      setSubmitProgressStage(null);
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo completar la entrega.',
      });
    } finally {
      setIsSubmittingFinal(false);
    }
  };

  const activeMinutes = Math.floor(telemetry.active_editing_seconds / 60);
  const activeRemSeconds = telemetry.active_editing_seconds % 60;

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      {/* Barra Superior de Telemetría Transparente para el Alumno */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-indigo-600" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Espacio de Trabajo con Trazabilidad Cognitiva
            </h3>
            <p className="text-xs text-slate-500">
              Tu progreso y tiempo activo se registran para respaldar tu autoría intelectual.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            <Activity className="h-3.5 w-3.5 text-indigo-600" />
            Tiempo activo: {activeMinutes}m {activeRemSeconds}s
          </span>

          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            Pulsaciones: {telemetry.keystroke_count}
          </span>

          {telemetry.massive_paste_alerts.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 font-semibold text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              Pegados extensos: {telemetry.massive_paste_alerts.length}
            </span>
          )}

          <button
            type="button"
            onClick={() => setIsCodeMode((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-semibold transition ${
              isCodeMode
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            {isCodeMode ? 'Modo Código' : 'Modo Texto'}
          </button>
        </div>
      </div>

      {/* Indicador de progreso por etapas (1/3 -> 2/3 -> 3/3) */}
      {submitProgressStage && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 p-4">
          <div className="flex items-center justify-between text-xs font-bold text-indigo-950">
            <span className="inline-flex items-center gap-2">
              {submitProgressStage.step < 3 ? (
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              )}
              {submitProgressStage.label}
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-indigo-700 shadow-sm">
              Paso {submitProgressStage.step} de 3
            </span>
          </div>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-indigo-200/70">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${(submitProgressStage.step / 3) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Mensajes de estado o alertas de pegado masivo */}
      {statusMessage && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs font-medium ${
            statusMessage.type === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : statusMessage.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : statusMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-indigo-200 bg-indigo-50 text-indigo-900'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Editor Integrado con Captura de Telemetría */}
      <div>
        <div className="flex items-center justify-between">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
            Redacción / Código Fuente del Alumno
          </label>
          {lastSavedAt && (
            <span className="text-[11px] text-slate-400">
              Borrador guardado a las {lastSavedAt}
            </span>
          )}
        </div>

        <textarea
          rows={13}
          disabled={isLocked}
          value={contentText}
          onFocus={() => {
            isEditorFocusedRef.current = true;
            lastActivityTimestampRef.current = Date.now();
          }}
          onBlur={() => {
            isEditorFocusedRef.current = false;
            setTelemetry((prev) => ({
              ...prev,
              focus_loss_count: prev.focus_loss_count + 1,
            }));
          }}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onChange={(e) => {
            lastActivityTimestampRef.current = Date.now();
            setContentText(e.target.value);
          }}
          placeholder={
            isLocked
              ? 'El editor se encuentra bloqueado porque la entrega fue enviada o la fecha límite expiró.'
              : 'Desarrolla aquí tu solución, código o ensayo documentando tus decisiones de diseño...'
          }
          className={`mt-2 w-full rounded-xl border border-slate-200 p-4 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 ${
            isCodeMode
              ? 'bg-slate-950 font-mono text-emerald-300 placeholder:text-slate-600'
              : 'bg-slate-50/40 text-slate-800'
          }`}
        />
      </div>

      {/* Zona de Subida de Archivos (.pdf, .docx, .py, .java, .cpp, .txt) */}
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold text-slate-800">
              Archivos Adjuntos (PDF, DOCX, Python, Java, C++, JS/TS, TXT)
            </p>
            <p className="text-[11px] text-slate-500">
              El motor de IA extraerá y evaluará tanto tu redacción en el editor como el contenido de tus archivos.
            </p>
          </div>

          {!isLocked && (
            <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-indigo-700 shadow-sm ring-1 ring-slate-200 hover:bg-indigo-50">
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>Subir Archivos</span>
              <input
                type="file"
                multiple
                accept={ALLOWED_EXTENSIONS.join(',')}
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          )}
        </div>

        {attachments.length > 0 && (
          <div className="mt-3 divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white">
            {attachments.map((file, idx) => (
              <div
                key={`${file.storage_path}-${idx}`}
                className="flex items-center justify-between px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2 truncate">
                  <FileText className="h-4 w-4 shrink-0 text-indigo-600" />
                  <span className="truncate font-semibold text-slate-800">
                    {file.name}
                  </span>
                  <span className="text-slate-400">
                    ({(file.size_bytes / 1024).toFixed(1)} KB)
                  </span>
                </div>

                {!isLocked && (
                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(idx)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Quitar archivo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Botones de Acción (Guardar Borrador / Entregar Tarea) */}
      {!isLocked && (
        <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            disabled={isSavingDraft || isSubmittingFinal}
            onClick={() =>
              saveDraftToDatabase(contentText, attachments, telemetry, false)
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:text-sm"
          >
            {isSavingDraft ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Guardar Borrador
          </button>

          <button
            type="button"
            disabled={isSubmittingFinal}
            onClick={handleFinalSubmit}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 sm:text-sm"
          >
            {isSubmittingFinal ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Entregar Tarea
          </button>
        </div>
      )}
    </div>
  );
}
