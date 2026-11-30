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
  EyeOff,
  GitCommitHorizontal,
  RefreshCw,
  HardDrive,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { SubmissionFileAttachment } from '@/lib/files/extractText';

export interface EvolutionSnapshotItem {
  timestamp: string;
  stage_label: string;
  char_count: number;
  active_seconds: number;
  pasted_chars: number;
  typed_ratio: number;
  excerpt: string;
}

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
  // Campos de Telemetría Forense Avanzada (Anti-Evasión de Umbrales)
  tab_switch_count?: number;
  outside_window_seconds?: number;
  total_pasted_chars?: number;
  total_typed_chars?: number;
  typed_ratio?: number;
  evolution_snapshots?: EvolutionSnapshotItem[];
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
    attempt_number?: number;
    allow_resubmission?: boolean;
    previous_attempts_history?: Array<Record<string, unknown>>;
  } | null;
  previousEvaluationSummary?: {
    final_score: number | null;
    teacher_general_feedback: string | null;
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

function computeTypedRatio(typed: number, pasted: number): number {
  const total = typed + pasted;
  if (total <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((typed / total) * 100)));
}

export function TelemetryEditor({
  assignmentId,
  studentId,
  isDeadlineExpired,
  initialSubmission,
  previousEvaluationSummary,
  onSubmissionCompleted,
}: TelemetryEditorProps) {
  const supabase = createSupabaseBrowserClient();

  const [submissionId, setSubmissionId] = useState<string | null>(
    initialSubmission?.id || null
  );
  const [status, setStatus] = useState<string>(
    initialSubmission?.status || 'borrador'
  );
  const [attemptNumber, setAttemptNumber] = useState<number>(
    initialSubmission?.attempt_number || 1
  );
  const [allowResubmission, setAllowResubmission] = useState<boolean>(
    Boolean(initialSubmission?.allow_resubmission)
  );
  const [contentText, setContentText] = useState<string>(
    initialSubmission?.content_text || ''
  );
  const [attachments, setAttachments] = useState<SubmissionFileAttachment[]>(
    initialSubmission?.file_attachments || []
  );
  const [isCodeMode, setIsCodeMode] = useState(false);

  const [telemetry, setTelemetry] = useState<CognitiveTelemetryData>(() => {
    const base = initialSubmission?.telemetry;
    return {
      active_editing_seconds: base?.active_editing_seconds || 0,
      keystroke_count: base?.keystroke_count || 0,
      paste_events_count: base?.paste_events_count || 0,
      massive_paste_alerts: base?.massive_paste_alerts || [],
      focus_loss_count: base?.focus_loss_count || 0,
      snapshots_count: base?.snapshots_count || 0,
      tab_switch_count: base?.tab_switch_count || 0,
      outside_window_seconds: base?.outside_window_seconds || 0,
      total_pasted_chars: base?.total_pasted_chars || 0,
      total_typed_chars: base?.total_typed_chars || 0,
      typed_ratio:
        typeof base?.typed_ratio === 'number' ? base.typed_ratio : 100,
      evolution_snapshots: base?.evolution_snapshots || [],
    };
  });

  const [isUploading, setIsUploading] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSubmittingFinal, setIsSubmittingFinal] = useState(false);
  const [isRetryingAi, setIsRetryingAi] = useState(false);
  const [needsAiRetry, setNeedsAiRetry] = useState(false);
  const [localDraftRestored, setLocalDraftRestored] = useState(false);
  const [submitProgressStage, setSubmitProgressStage] = useState<
    null | { step: 1 | 2 | 3; label: string }
  >(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'info' | 'warning' | 'error' | 'success';
    text: string;
  } | null>(null);

  const lastActivityTimestampRef = useRef<number>(0);
  const isEditorFocusedRef = useRef<boolean>(false);
  const blurStartTimestampRef = useRef<number | null>(null);
  const lastSnapshotCharCountRef = useRef<number>(
    (initialSubmission?.content_text || '').length
  );

  const isLocked =
    !allowResubmission &&
    (isDeadlineExpired ||
      status === 'entregado' ||
      status === 'evaluando_ia' ||
      status === 'revision_docente' ||
      status === 'publicado');

  // Clave única en localStorage por alumno, tarea y número de intento
  const effectiveAttemptForStorage = allowResubmission
    ? attemptNumber + 1
    : attemptNumber;
  const localStorageKey =
    studentId && assignmentId
      ? `classia_draft_${studentId}_${assignmentId}_${effectiveAttemptForStorage}`
      : null;

  // 0. Restaurar borrador y telemetría desde localStorage al montar si hubo recarga o desconexión
  useEffect(() => {
    if (!localStorageKey || isLocked) return;
    try {
      const raw = window.localStorage.getItem(localStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        contentText?: string;
        telemetry?: CognitiveTelemetryData;
        savedAt?: string;
      };

      if (parsed && parsed.telemetry) {
        const localSec = parsed.telemetry.active_editing_seconds || 0;
        const dbSec = initialSubmission?.telemetry?.active_editing_seconds || 0;
        const hasNewerText =
          typeof parsed.contentText === 'string' &&
          parsed.contentText.length > 0 &&
          parsed.contentText !== (initialSubmission?.content_text || '');

        if (localSec >= dbSec || hasNewerText) {
          if (typeof parsed.contentText === 'string') {
            setContentText(parsed.contentText);
          }
          setTelemetry((prev) => ({
            ...prev,
            ...parsed.telemetry,
            active_editing_seconds: Math.max(
              prev.active_editing_seconds,
              localSec
            ),
            total_typed_chars: Math.max(
              prev.total_typed_chars || 0,
              parsed.telemetry?.total_typed_chars || 0
            ),
            total_pasted_chars: Math.max(
              prev.total_pasted_chars || 0,
              parsed.telemetry?.total_pasted_chars || 0
            ),
          }));
          setLocalDraftRestored(true);
        }
      }
    } catch {
      // Ignorar si localStorage no está disponible
    }
  }, [localStorageKey, isLocked, initialSubmission]);

  // 0.1 Auto-guardado en localStorage cada 5 segundos para evitar pérdida de datos o falsos pegados
  useEffect(() => {
    if (!localStorageKey || isLocked) return;
    const interval = setInterval(() => {
      try {
        window.localStorage.setItem(
          localStorageKey,
          JSON.stringify({
            contentText,
            telemetry,
            savedAt: new Date().toISOString(),
          })
        );
      } catch {
        // Ignorar cuota excedida en localStorage
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [localStorageKey, isLocked, contentText, telemetry]);

  // Helper para crear un snapshot de evolución compacto (máximo 15 hitos: Inicio -> Borradores -> Entrega Final)
  const buildEvolutionSnapshot = useCallback(
    (
      text: string,
      currentTelemetry: CognitiveTelemetryData,
      stageLabel: string
    ): EvolutionSnapshotItem[] => {
      const existing = currentTelemetry.evolution_snapshots || [];
      const cleanText = text.trim();
      if (!cleanText) return existing;

      const newSnap: EvolutionSnapshotItem = {
        timestamp: new Date().toISOString(),
        stage_label:
          existing.length === 0 && stageLabel === 'Desarrollo'
            ? 'Inicio'
            : stageLabel,
        char_count: text.length,
        active_seconds: currentTelemetry.active_editing_seconds,
        pasted_chars: currentTelemetry.total_pasted_chars || 0,
        typed_ratio: currentTelemetry.typed_ratio ?? 100,
        excerpt: cleanText.slice(0, 140),
      };

      const combined = [...existing, newSnap];
      if (combined.length <= 15) return combined;
      // Preservar siempre el primer hito ('Inicio') y los 14 más recientes
      return [combined[0], ...combined.slice(combined.length - 14)];
    },
    []
  );

  // 1. Contador silencioso de tiempo activo de edición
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

  // 2. Detector de cambios de pestaña (visibilitychange) y tiempo fuera de ventana
  useEffect(() => {
    if (isLocked) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        blurStartTimestampRef.current = Date.now();
        setTelemetry((prev) => ({
          ...prev,
          tab_switch_count: (prev.tab_switch_count || 0) + 1,
          focus_loss_count: prev.focus_loss_count + 1,
        }));
      } else if (blurStartTimestampRef.current) {
        const elapsedOutsideSec = Math.round(
          (Date.now() - blurStartTimestampRef.current) / 1000
        );
        blurStartTimestampRef.current = null;
        if (elapsedOutsideSec > 0) {
          setTelemetry((prev) => ({
            ...prev,
            outside_window_seconds:
              (prev.outside_window_seconds || 0) + elapsedOutsideSec,
          }));
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isLocked]);

  // Guardar borrador + snapshot en Supabase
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
        const nextSnapshots = buildEvolutionSnapshot(
          currentText,
          currentTelemetry,
          'Borrador'
        );
        lastSnapshotCharCountRef.current = currentText.length;

        const updatedTelemetry: CognitiveTelemetryData = {
          ...currentTelemetry,
          snapshots_count: (currentTelemetry.snapshots_count || 0) + 1,
          evolution_snapshots: nextSnapshots,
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
    [
      assignmentId,
      buildEvolutionSnapshot,
      isLocked,
      studentId,
      submissionId,
      supabase,
    ]
  );

  // Auto-guardado cada 30 segundos si hubo cambios recientes
  useEffect(() => {
    if (isLocked) return;
    const interval = setInterval(() => {
      if (Date.now() - lastActivityTimestampRef.current < 30000) {
        saveDraftToDatabase(contentText, attachments, telemetry, true);
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [attachments, contentText, isLocked, saveDraftToDatabase, telemetry]);

  // Captura de pulsaciones de teclado y caracteres tecleados manualmente
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isLocked) return;
    lastActivityTimestampRef.current = Date.now();

    const isPrintableKey =
      e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;

    setTelemetry((prev) => {
      const nextTyped = (prev.total_typed_chars || 0) + (isPrintableKey ? 1 : 0);
      const nextPasted = prev.total_pasted_chars || 0;
      return {
        ...prev,
        keystroke_count: prev.keystroke_count + 1,
        total_typed_chars: nextTyped,
        typed_ratio: computeTypedRatio(nextTyped, nextPasted),
      };
    });
  };

  // Detector Forense de Pegado (Masivo >250 chars y Pegado Fraccionado Acumulado <250 chars)
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (isLocked) return;
    lastActivityTimestampRef.current = Date.now();
    const pastedText = e.clipboardData.getData('text') || '';
    const charCount = pastedText.length;
    if (charCount === 0) return;

    setTelemetry((prev) => {
      const nextTotalPasted = (prev.total_pasted_chars || 0) + charCount;
      const currentTyped = prev.total_typed_chars || 0;
      const nextRatio = computeTypedRatio(currentTyped, nextTotalPasted);
      const nextPasteCount = prev.paste_events_count + 1;

      const isSingleMassivePaste = charCount > 250;
      const isFractionalEvasionAlert =
        !isSingleMassivePaste &&
        nextPasteCount >= 3 &&
        nextTotalPasted >= 500 &&
        nextRatio < 45;

      const nextMassiveAlerts =
        isSingleMassivePaste || isFractionalEvasionAlert
          ? [
              ...prev.massive_paste_alerts,
              {
                timestamp: new Date().toISOString(),
                char_count: charCount,
                snippet_preview: isFractionalEvasionAlert
                  ? `[Pegado fraccionado acumulado: ${nextTotalPasted} chars en ${nextPasteCount} eventos] ${pastedText.slice(0, 100)}`
                  : pastedText.slice(0, 140),
              },
            ]
          : prev.massive_paste_alerts;

      return {
        ...prev,
        paste_events_count: nextPasteCount,
        total_pasted_chars: nextTotalPasted,
        typed_ratio: nextRatio,
        massive_paste_alerts: nextMassiveAlerts,
      };
    });

    if (charCount > 250) {
      setStatusMessage({
        type: 'warning',
        text: `Aviso de Trazabilidad: Se registró un pegado de bloque extenso (${charCount} caracteres). Tu entrega no se bloqueará, pero recuerda sustentar tus decisiones propias para la defensa oral.`,
      });
    }
  };

  // Cambio en el texto + Snapshot automático cada 300 caracteres de variación
  const handleTextChange = (newText: string) => {
    lastActivityTimestampRef.current = Date.now();
    setContentText(newText);

    const charDelta = Math.abs(
      newText.length - lastSnapshotCharCountRef.current
    );
    if (
      charDelta >= 300 ||
      ((telemetry.evolution_snapshots?.length || 0) === 0 &&
        newText.trim().length >= 40)
    ) {
      lastSnapshotCharCountRef.current = newText.length;
      setTelemetry((prev) => ({
        ...prev,
        snapshots_count: (prev.snapshots_count || 0) + 1,
        evolution_snapshots: buildEvolutionSnapshot(
          newText,
          prev,
          (prev.evolution_snapshots?.length || 0) === 0
            ? 'Inicio'
            : 'Desarrollo'
        ),
      }));
    }
  };

  // Subida de archivos (por botón o Drag & Drop) a Supabase Storage
  const processFilesUpload = async (files: File[]) => {
    if (isLocked || files.length === 0) return;

    setIsUploading(true);
    setStatusMessage(null);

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
        text: 'Archivos (.docx / .pdf / código) adjuntados y listos para lectura automática del servidor.',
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
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isLocked || !e.target.files || e.target.files.length === 0) return;
    const files = Array.from(e.target.files);
    await processFilesUpload(files);
    e.target.value = '';
  };

  const handleDropFiles = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (isLocked || !e.dataTransfer.files || e.dataTransfer.files.length === 0)
      return;
    const files = Array.from(e.dataTransfer.files);
    await processFilesUpload(files);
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
    if (isLocked || isSubmittingFinal) return;

    if (contentText.trim().length < 10 && attachments.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'Debes redactar tu respuesta en el editor o adjuntar al menos un archivo antes de entregar.',
      });
      return;
    }

    setIsSubmittingFinal(true);
    setNeedsAiRetry(false);
    setStatusMessage(null);
    setSubmitProgressStage({
      step: 1,
      label: '1/3 Guardando entrega y línea de tiempo de trazabilidad...',
    });

    try {
      const finalSnapshots = buildEvolutionSnapshot(
        contentText,
        telemetry,
        'Entrega Final'
      );
      const finalTelemetry: CognitiveTelemetryData = {
        ...telemetry,
        snapshots_count: (telemetry.snapshots_count || 0) + 1,
        evolution_snapshots: finalSnapshots,
      };

      const nextAttemptNumber = allowResubmission
        ? attemptNumber + 1
        : attemptNumber;

      const nextHistory = allowResubmission
        ? [
            ...(initialSubmission?.previous_attempts_history || []),
            {
              attempt_number: attemptNumber,
              submitted_at: new Date().toISOString(),
              content_text: initialSubmission?.content_text || '',
              final_score: previousEvaluationSummary?.final_score ?? null,
              teacher_general_feedback:
                previousEvaluationSummary?.teacher_general_feedback ?? null,
            },
          ]
        : initialSubmission?.previous_attempts_history || [];

      const { data: savedRow, error: submitErr } = await supabase
        .from('submissions')
        .upsert(
          {
            ...(submissionId ? { id: submissionId } : {}),
            assignment_id: assignmentId,
            student_id: studentId,
            status: 'entregado',
            attempt_number: nextAttemptNumber,
            allow_resubmission: false,
            previous_attempts_history: nextHistory,
            content_text: contentText,
            file_attachments: attachments,
            telemetry: finalTelemetry,
            submitted_at: new Date().toISOString(),
          },
          { onConflict: 'assignment_id,student_id' }
        )
        .select('id')
        .single();

      if (submitErr || !savedRow) throw submitErr;

      // Eliminar borrador de localStorage ÚNICAMENTE tras confirmar guardado exitoso en Supabase
      if (localStorageKey) {
        try {
          window.localStorage.removeItem(localStorageKey);
        } catch {
          // Ignorar
        }
      }

      setSubmissionId(savedRow.id);
      setAttemptNumber(nextAttemptNumber);
      setAllowResubmission(false);
      setTelemetry(finalTelemetry);
      setStatus('entregado');

      setSubmitProgressStage({
        step: 2,
        label:
          '2/3 Analizando trazabilidad, similitud y rúbrica con Gemini en paralelo...',
      });

      try {
        const evalResp = await fetch('/api/ai/evaluate-submission', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ submissionId: savedRow.id }),
        });

        if (evalResp.ok) {
          setSubmitProgressStage({
            step: 3,
            label: '3/3 ¡Listo! Entrega y evaluación preliminar registradas.',
          });
          setStatus('revision_docente');
          setStatusMessage({
            type: 'success',
            text: '¡Tarea entregada! El motor de IA ha procesado la evaluación preliminar y fue enviada a tu docente para revisión final.',
          });
          onSubmissionCompleted?.(savedRow.id);
        } else {
          setNeedsAiRetry(true);
          setSubmitProgressStage(null);
          setStatusMessage({
            type: 'warning',
            text: 'Tu entrega quedó guardada de forma segura en Supabase dentro del plazo, pero el servicio de IA estuvo temporalmente saturado. Haz clic en "Reintentar análisis IA" abajo.',
          });
        }
      } catch {
        setNeedsAiRetry(true);
        setSubmitProgressStage(null);
        setStatusMessage({
          type: 'warning',
          text: 'Tu entrega quedó guardada de forma segura en la base de datos, pero la conexión con el motor de IA expiró. Puedes reintentar el análisis sin perder tu trabajo.',
        });
      }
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

  // Botón de resiliencia para reintentar análisis IA si hubo timeout de red
  const handleRetryAiAnalysis = async () => {
    if (!submissionId || isRetryingAi) return;
    setIsRetryingAi(true);
    setStatusMessage(null);
    setSubmitProgressStage({
      step: 2,
      label: '2/3 Reintentando evaluación con Gemini y respaldo automático...',
    });

    try {
      const evalResp = await fetch('/api/ai/evaluate-submission', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submissionId }),
      });

      if (!evalResp.ok) {
        const errData = await evalResp.json().catch(() => ({}));
        throw new Error(
          errData.error || 'El motor de IA sigue ocupado. Intenta de nuevo en unos segundos.'
        );
      }

      setNeedsAiRetry(false);
      setStatus('revision_docente');
      setSubmitProgressStage({
        step: 3,
        label: '3/3 ¡Listo! Análisis de IA completado con éxito.',
      });
      setStatusMessage({
        type: 'success',
        text: '¡Análisis de IA completado! Tu entrega ya está lista en el panel de revisión de tu docente.',
      });
      onSubmissionCompleted?.(submissionId);
    } catch (err) {
      setSubmitProgressStage(null);
      setStatusMessage({
        type: 'warning',
        text:
          err instanceof Error
            ? err.message
            : 'No se pudo completar el análisis IA.',
      });
    } finally {
      setIsRetryingAi(false);
    }
  };

  const activeMinutes = Math.floor(telemetry.active_editing_seconds / 60);
  const activeRemSeconds = telemetry.active_editing_seconds % 60;
  const typedRatio = telemetry.typed_ratio ?? 100;

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      {/* Barra Superior de Telemetría Forense Transparente para el Alumno */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-indigo-600" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Editor Académico con Trazabilidad Cognitiva (TecNM / ITZ)
              </h3>
              <span className="rounded-full bg-indigo-950 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                Intento #{allowResubmission ? attemptNumber + 1 : attemptNumber}
              </span>
              {allowResubmission && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                  Segunda Oportunidad Habilitada por tu Docente
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Registra evolución por etapas, proporción de escritura propia y tiempo activo para respaldar tu autoría.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            <Activity className="h-3.5 w-3.5 text-indigo-600" />
            Activo: {activeMinutes}m {activeRemSeconds}s
          </span>

          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
              typedRatio >= 70
                ? 'bg-emerald-50 text-emerald-800'
                : typedRatio >= 40
                ? 'bg-amber-50 text-amber-800'
                : 'bg-rose-50 text-rose-800'
            }`}
          >
            Escritura manual: {typedRatio}%
          </span>

          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            <GitCommitHorizontal className="h-3.5 w-3.5 text-indigo-600" />
            Hitos: {telemetry.evolution_snapshots?.length || 0}
          </span>

          {(telemetry.tab_switch_count || 0) > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-600">
              <EyeOff className="h-3.5 w-3.5 text-slate-500" />
              Salidas: {telemetry.tab_switch_count}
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
            {isCodeMode ? 'Modo Código' : 'Modo Texto / Markdown'}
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

      {/* Mensajes de estado o alertas de pegado */}
      {statusMessage && (
        <div
          className={`flex flex-col justify-between gap-3 rounded-xl border p-3.5 text-xs font-medium sm:flex-row sm:items-center ${
            statusMessage.type === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : statusMessage.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : statusMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-indigo-200 bg-indigo-50 text-indigo-900'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>

          {needsAiRetry && submissionId && (
            <button
              type="button"
              disabled={isRetryingAi}
              onClick={handleRetryAiAnalysis}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-amber-800 disabled:opacity-50"
            >
              {isRetryingAi ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Reintentar análisis IA
            </button>
          )}
        </div>
      )}

      {localDraftRestored && !isLocked && (
        <div className="flex items-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50/50 px-3 py-1.5 text-[11px] font-semibold text-indigo-800">
          <HardDrive className="h-3.5 w-3.5 text-indigo-600" />
          <span>
            Borrador local y métricas acumuladas restauradas automáticamente (auto-guardado cada 5s activo).
          </span>
        </div>
      )}

      {/* Editor Integrado con Captura de Telemetría Forense */}
      <div>
        <div className="flex items-center justify-between">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
            Desarrollo / Código Fuente del Alumno (Soporta Markdown y ```python)
          </label>
          {lastSavedAt && (
            <span className="text-[11px] text-slate-400">
              Borrador guardado a las {lastSavedAt}
            </span>
          )}
        </div>

        <textarea
          rows={14}
          disabled={isLocked}
          value={contentText}
          onFocus={() => {
            isEditorFocusedRef.current = true;
            lastActivityTimestampRef.current = Date.now();
            if (blurStartTimestampRef.current) {
              const outsideSec = Math.round(
                (Date.now() - blurStartTimestampRef.current) / 1000
              );
              blurStartTimestampRef.current = null;
              if (outsideSec > 0) {
                setTelemetry((prev) => ({
                  ...prev,
                  outside_window_seconds:
                    (prev.outside_window_seconds || 0) + outsideSec,
                }));
              }
            }
          }}
          onBlur={() => {
            isEditorFocusedRef.current = false;
            blurStartTimestampRef.current = Date.now();
            setTelemetry((prev) => ({
              ...prev,
              focus_loss_count: prev.focus_loss_count + 1,
            }));
          }}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onChange={(e) => handleTextChange(e.target.value)}
          placeholder={
            isLocked
              ? 'El editor se encuentra bloqueado porque la entrega fue enviada o la fecha límite expiró.'
              : 'Desarrolla aquí tu práctica, ensayo o código fuente (puedes usar encabezados #, tablas y bloques ```python)...'
          }
          className={`mt-2 w-full rounded-xl border border-slate-200 p-4 text-sm focus:border-indigo-500 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 ${
            isCodeMode
              ? 'bg-slate-950 font-mono text-emerald-300 placeholder:text-slate-600'
              : 'bg-slate-50/40 text-slate-800'
          }`}
        />
      </div>

      {/* Zona de Subida de Archivos (.docx, .pdf, .py, .java, .cpp, .txt) con Drag & Drop */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isLocked) setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={handleDropFiles}
        className={`rounded-2xl border-2 border-dashed p-5 transition ${
          isDraggingOver
            ? 'border-indigo-500 bg-indigo-50/70'
            : 'border-slate-300 bg-slate-50/60'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-xs font-extrabold text-slate-900 sm:text-sm">
                Arrastra o sube tu documento o código fuente
              </p>
              <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-800">
                Word (.DOCX)
              </span>
              <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-800">
                PDF (.PDF)
              </span>
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                Python (.PY)
              </span>
              <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                .JAVA / .CPP / .TXT
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-600">
              <strong>Lectura Real en Servidor:</strong> Si subes un archivo Word (<code>.docx</code>) o <code>.pdf</code>, Class IA extraerá todo su contenido para evaluarlo con la rúbrica y generar las preguntas de Defensa Oral.
            </p>
          </div>

          {!isLocked && (
            <label className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-indigo-700">
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>Seleccionar Archivo (.docx / .pdf / .py)</span>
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

      {/* Botones de Acción */}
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
