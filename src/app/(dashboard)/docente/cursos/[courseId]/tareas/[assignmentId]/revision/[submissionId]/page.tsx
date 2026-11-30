'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import {
  HumanInTheLoopReview,
  EditableCriterionEvaluation,
  OralDefenseQuestionItem,
  PeerSimilarityMatchItem,
} from '@/components/docente/HumanInTheLoopReview';
import type { SubmissionFileAttachment } from '@/lib/files/extractText';
import type { CognitiveTelemetryData } from '@/components/alumno/TelemetryEditor';

export default function DocenteSubmissionReviewPage() {
  const params = useParams<{
    courseId: string;
    assignmentId: string;
    submissionId: string;
  }>();

  const courseId = params?.courseId;
  const submissionId = params?.submissionId;
  const supabase = createSupabaseBrowserClient();

  const [loading, setLoading] = useState(true);
  const [submissionData, setSubmissionData] = useState<{
    id: string;
    status: string;
    content_text: string;
    submitted_at: string | null;
    file_attachments: SubmissionFileAttachment[];
    telemetry: CognitiveTelemetryData;
    student_name: string;
    student_email: string;
    attempt_number?: number;
    allow_resubmission?: boolean;
    previous_attempts_history?: Array<{
      attempt_number: number;
      submitted_at: string | null;
      content_text: string;
      final_score?: number | null;
      teacher_general_feedback?: string | null;
    }>;
  } | null>(null);

  const [evaluationData, setEvaluationData] = useState<{
    id: string;
    max_peer_similarity_pct: number;
    integrity_risk: 'bajo' | 'medio' | 'alto';
    integrity_justification: string;
    stylistic_audit: {
      coherence_score?: number;
      technical_depth?: string;
      telemetry_correlation?: string;
      observed_signals?: string[];
    };
    ai_suggested_score: number;
    final_score: number | null;
    criterion_evaluations: EditableCriterionEvaluation[];
    oral_defense_questions: OralDefenseQuestionItem[];
    teacher_general_feedback: string | null;
    is_published_to_student: boolean;
  } | null>(null);

  const [peerMatches, setPeerMatches] = useState<PeerSimilarityMatchItem[]>([]);

  const loadReviewWorkspace = useCallback(async () => {
    if (!submissionId) return;
    setLoading(true);

    const { data: sub } = await supabase
      .from('submissions')
      .select(
        `
        id,
        status,
        attempt_number,
        allow_resubmission,
        previous_attempts_history,
        content_text,
        submitted_at,
        file_attachments,
        telemetry,
        profiles:student_id (
          full_name,
          email
        ),
        ai_evaluations!submission_id (
          id,
          max_peer_similarity_pct,
          integrity_risk,
          integrity_justification,
          stylistic_audit,
          ai_suggested_score,
          final_score,
          criterion_evaluations,
          oral_defense_questions,
          teacher_general_feedback,
          is_published_to_student
        )
      `
      )
      .eq('id', submissionId)
      .single();

    if (sub) {
      const profileObj = Array.isArray(sub.profiles)
        ? sub.profiles[0]
        : sub.profiles;

      setSubmissionData({
        id: sub.id,
        status: sub.status,
        attempt_number: sub.attempt_number || 1,
        allow_resubmission: Boolean(sub.allow_resubmission),
        previous_attempts_history: Array.isArray(sub.previous_attempts_history)
          ? sub.previous_attempts_history
          : [],
        content_text: sub.content_text || '',
        submitted_at: sub.submitted_at,
        file_attachments: (sub.file_attachments ||
          []) as SubmissionFileAttachment[],
        telemetry: sub.telemetry as CognitiveTelemetryData,
        student_name: profileObj?.full_name || 'Estudiante Universitario',
        student_email: profileObj?.email || '',
      });

      const evalObj = Array.isArray(sub.ai_evaluations)
        ? sub.ai_evaluations[0]
        : sub.ai_evaluations;

      setEvaluationData(evalObj || null);
    }

    // Cargar coincidencias de similitud entre compañeros desde submission_similarity_matches
    const { data: simRows } = await supabase
      .from('submission_similarity_matches')
      .select(
        `
        id,
        similarity_percentage,
        flagged_for_collusion,
        submission_b_id,
        peer_submission:submission_b_id (
          id,
          profiles:student_id (
            full_name
          )
        )
      `
      )
      .eq('submission_a_id', submissionId)
      .order('similarity_percentage', { ascending: false });

    if (simRows) {
      const formattedMatches: PeerSimilarityMatchItem[] = simRows.map(
        (row: Record<string, unknown>) => {
          const peerSub = row.peer_submission as
            | { profiles?: { full_name?: string } | Array<{ full_name?: string }> }
            | undefined;
          const peerProf = Array.isArray(peerSub?.profiles)
            ? peerSub?.profiles[0]
            : peerSub?.profiles;

          return {
            id: String(row.id),
            similarity_percentage: Number(row.similarity_percentage),
            flagged_for_collusion: Boolean(row.flagged_for_collusion),
            peer_submission_id: String(row.submission_b_id),
            peer_name: peerProf?.full_name || 'Compañero de Clase',
          };
        }
      );
      setPeerMatches(formattedMatches);
    }

    setLoading(false);
  }, [submissionId, supabase]);

  useEffect(() => {
    loadReviewWorkspace();
  }, [loadReviewWorkspace]);

  if (loading || !submissionData) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Breadcrumbs
        items={[
          { label: 'Portal Docente', href: '/docente' },
          { label: 'Mis Asignaturas', href: '/docente/cursos' },
          {
            label: 'Gestión de Curso',
            href: `/docente/cursos/${courseId}`,
          },
          { label: `Revisión: ${submissionData.student_name}` },
        ]}
      />

      <Link
        href={`/docente/cursos/${courseId}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a Unidades y Entregas de la Materia
      </Link>

      <HumanInTheLoopReview
        submission={submissionData}
        evaluation={evaluationData}
        peerMatches={peerMatches}
        onRefreshEvaluation={loadReviewWorkspace}
      />
    </div>
  );
}
