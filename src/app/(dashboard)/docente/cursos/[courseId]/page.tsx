'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Copy,
  Check,
  Plus,
  Clock,
  Video,
  FileCheck2,
  ChevronRight,
  KeyRound,
  Layers,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Users,
  Megaphone,
  Table,
  Edit3,
  Trash2,
  Download,
  Pin,
  Link2,
  Lock,
  Unlock,
  UserMinus,
  ShieldAlert,
  BookOpenCheck,
  BarChart3,
  HelpCircle,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { RubricBuilderCopilot } from '@/components/docente/RubricBuilderCopilot';
import {
  CourseSyllabusFraming,
  FramingUnitItem,
} from '@/components/docente/CourseSyllabusFraming';
import { CourseAnalyticsPanel } from '@/components/docente/CourseAnalyticsPanel';
import { CourseQuizzesManager } from '@/components/docente/CourseQuizzesManager';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import type {
  RubricCriterionInput,
  RubricCopilotResponse,
} from '@/lib/ai/schemas';

interface CourseUnit extends FramingUnitItem {
  description: string | null;
}

export interface TeacherResourceItem {
  id: string;
  title: string;
  url: string;
}

interface SubmissionSummary {
  id: string;
  student_id: string;
  status: string;
  submitted_at: string | null;
  profiles?: {
    full_name: string;
    email: string;
    student_id?: string | null;
  };
  ai_evaluations?: {
    ai_suggested_score: number;
    final_score: number | null;
    integrity_risk: 'bajo' | 'medio' | 'alto';
    max_peer_similarity_pct: number;
    is_published_to_student: boolean;
  } | null;
}

interface AssignmentItem {
  id: string;
  unit_id: string;
  title: string;
  description: string;
  due_at: string;
  sync_session_url: string | null;
  max_score?: number;
  strict_deadline?: boolean;
  assignment_status?: 'borrador' | 'publicada' | 'cerrada';
  teacher_resources?: TeacherResourceItem[];
  is_published: boolean;
  rubric_criteria: Array<{
    id: string;
    title: string;
    description?: string;
    weight_percentage: number;
    cognitive_traceability_hint?: string | null;
  }>;
  submissions: SubmissionSummary[];
}

interface EnrolledStudentProfile {
  enrollment_id: string;
  student_uid: string;
  enrolled_at: string;
  full_name: string;
  email: string;
  student_id: string;
  department: string;
}

interface CourseAnnouncement {
  id: string;
  title: string;
  content: string;
  category: 'general' | 'examen' | 'material' | 'sesion_sincrona' | 'urgente';
  attachment_url: string | null;
  is_pinned: boolean;
  created_at: string;
}

export default function DocenteCourseDetailPage() {
  const params = useParams<{ courseId: string }>();
  const courseId = params?.courseId;
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();

  const [activeTab, setActiveTab] = useState<
    | 'unidades'
    | 'encuadre'
    | 'quizzes'
    | 'avisos'
    | 'grupo'
    | 'sabana'
    | 'analitica'
  >('unidades');

  const [course, setCourse] = useState<{
    id: string;
    title: string;
    description: string | null;
    course_code?: string;
    group_name?: string;
    invite_code: string;
    academic_period: string;
  } | null>(null);

  const [units, setUnits] = useState<CourseUnit[]>([]);
  const [selectedUnitNumber, setSelectedUnitNumber] = useState<number>(1);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [enrolledStudents, setEnrolledStudents] = useState<
    EnrolledStudentProfile[]
  >([]);
  const [announcements, setAnnouncements] = useState<CourseAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Estado para Crear o Editar Tarea + Recursos Adjuntos + Copiloto de Rúbricas
  const [showAssignmentForm, setShowAssignmentForm] = useState(false);
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(
    null
  );
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formDueAt, setFormDueAt] = useState('');
  const [formSyncUrl, setFormSyncUrl] = useState('');
  const [formMaxScore, setFormMaxScore] = useState<number>(100);
  const [formStrictDeadline, setFormStrictDeadline] = useState<boolean>(true);
  const [formStatus, setFormStatus] = useState<
    'publicada' | 'cerrada' | 'borrador'
  >('publicada');
  const [formResources, setFormResources] = useState<TeacherResourceItem[]>([]);
  const [resTitleInput, setResTitleInput] = useState('');
  const [resUrlInput, setResUrlInput] = useState('');
  const [initialFormCriteria, setInitialFormCriteria] = useState<
    RubricCriterionInput[] | undefined
  >(undefined);

  // Estado para Tablón de Anuncios
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annCategory, setAnnCategory] = useState<
    'general' | 'examen' | 'material' | 'sesion_sincrona' | 'urgente'
  >('general');
  const [annUrl, setAnnUrl] = useState('');
  const [annPinned, setAnnPinned] = useState(false);
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);
  const [runningDemoAction, setRunningDemoAction] = useState<
    null | 'seed' | 'clean'
  >(null);

  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  const loadCourseData = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);

    // 1. Datos de la asignatura
    const { data: courseData, error: courseErr } = await supabase
      .from('courses')
      .select('*')
      .eq('id', courseId)
      .single();

    if (courseErr) {
      setCreateError(`Error al cargar la asignatura: ${courseErr.message}`);
    }
    if (courseData) setCourse(courseData);

    // 2. Unidades 1 a 5 (con instrumentación didáctica: specific_competency, weight_percentage, syllabus_topics)
    let { data: unitsData } = await supabase
      .from('course_units')
      .select('*')
      .eq('course_id', courseId)
      .order('unit_number', { ascending: true });

    if (!unitsData || unitsData.length === 0) {
      const defaultUnits = [1, 2, 3, 4, 5].map((u) => ({
        course_id: courseId,
        unit_number: u,
        title: `Unidad ${u}`,
      }));
      const { data: insertedUnits } = await supabase
        .from('course_units')
        .upsert(defaultUnits, { onConflict: 'course_id,unit_number' })
        .select('id, unit_number, title, description')
        .order('unit_number', { ascending: true });

      if (insertedUnits) unitsData = insertedUnits;
    }

    if (unitsData && unitsData.length > 0) {
      setUnits(unitsData as CourseUnit[]);

      const unitIds = unitsData.map((u) => u.id);
      const { data: assignData, error: assignErr } = await supabase
        .from('assignments')
        .select(
          `
          *,
          rubric_criteria (
            id,
            title,
            description,
            weight_percentage,
            cognitive_traceability_hint,
            position
          ),
          submissions (
            id,
            student_id,
            status,
            submitted_at,
            profiles:student_id (
              full_name,
              email,
              student_id
            ),
            ai_evaluations!submission_id (
              ai_suggested_score,
              final_score,
              integrity_risk,
              max_peer_similarity_pct,
              is_published_to_student
            )
          )
        `
        )
        .in('unit_id', unitIds)
        .order('due_at', { ascending: true });

      if (assignErr) {
        setCreateError(
          `Error al consultar las asignaciones: ${assignErr.message}`
        );
      } else if (assignData) {
        setAssignments(assignData as unknown as AssignmentItem[]);
      }
    }

    // 3. Padrón de alumnos inscritos en el grupo
    const { data: enrollData } = await supabase
      .from('course_enrollments')
      .select(
        `
        id,
        student_id,
        enrolled_at,
        profiles:student_id (
          full_name,
          email,
          student_id,
          department
        )
      `
      )
      .eq('course_id', courseId);

    if (enrollData) {
      const formattedRoster: EnrolledStudentProfile[] = enrollData
        .map((row: Record<string, unknown>) => {
          const prof = Array.isArray(row.profiles)
            ? row.profiles[0]
            : (row.profiles as
                | {
                    full_name?: string;
                    email?: string;
                    student_id?: string;
                    department?: string;
                  }
                | undefined);
          return {
            enrollment_id: String(row.id),
            student_uid: String(row.student_id),
            enrolled_at: String(row.enrolled_at),
            full_name: prof?.full_name || 'Alumno Inscrito',
            email: prof?.email || '',
            student_id: prof?.student_id || 'S/N',
            department: prof?.department || 'Sistemas y Computación',
          };
        })
        .sort((a, b) => a.full_name.localeCompare(b.full_name, 'es'));

      setEnrolledStudents(formattedRoster);
    }

    // 4. Tablón de anuncios del curso
    const { data: annData } = await supabase
      .from('course_announcements')
      .select('*')
      .eq('course_id', courseId)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    if (annData) {
      setAnnouncements(annData as CourseAnnouncement[]);
    }

    setLoading(false);
  }, [courseId, supabase]);

  useEffect(() => {
    loadCourseData();
  }, [loadCourseData]);

  const activeUnit = units.find((u) => u.unit_number === selectedUnitNumber);
  const unitAssignments = assignments.filter(
    (a) => a.unit_id === activeUnit?.id
  );

  const handleCopyCode = async () => {
    if (!course?.invite_code) return;
    await navigator.clipboard.writeText(course.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Abrir formulario para crear nueva tarea
  const handleOpenCreateForm = () => {
    setEditingAssignmentId(null);
    setFormTitle('');
    setFormDescription('');
    setFormDueAt('');
    setFormSyncUrl('');
    setFormMaxScore(100);
    setFormStrictDeadline(true);
    setFormStatus('publicada');
    setFormResources([]);
    setInitialFormCriteria(undefined);
    setCreateError(null);
    setCreateSuccess(null);
    setShowAssignmentForm(true);
  };

  // Abrir formulario para editar una tarea existente
  const handleOpenEditAssignment = (assignment: AssignmentItem) => {
    setEditingAssignmentId(assignment.id);
    setFormTitle(assignment.title);
    setFormDescription(assignment.description);
    // Formatear fecha para input datetime-local
    const dt = new Date(assignment.due_at);
    const localIso = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    setFormDueAt(localIso);
    setFormSyncUrl(assignment.sync_session_url || '');
    setFormMaxScore(Number(assignment.max_score || 100));
    setFormStrictDeadline(assignment.strict_deadline ?? true);
    setFormStatus(
      assignment.assignment_status ||
        (assignment.is_published ? 'publicada' : 'borrador')
    );
    setFormResources(assignment.teacher_resources || []);
    setInitialFormCriteria(
      assignment.rubric_criteria?.map((rc) => ({
        id: rc.id,
        title: rc.title,
        description: rc.description || rc.title,
        weight_percentage: Number(rc.weight_percentage),
        cognitive_traceability_hint: rc.cognitive_traceability_hint || '',
      }))
    );
    setCreateError(null);
    setCreateSuccess(null);
    setShowAssignmentForm(true);
  };

  const handleAddTeacherResource = () => {
    if (!resTitleInput.trim() || !resUrlInput.trim()) return;
    setFormResources((prev) => [
      ...prev,
      {
        id: `res-${Date.now()}`,
        title: resTitleInput.trim(),
        url: resUrlInput.trim(),
      },
    ]);
    setResTitleInput('');
    setResUrlInput('');
  };

  const handleRemoveTeacherResource = (id: string) => {
    setFormResources((prev) => prev.filter((r) => r.id !== id));
  };

  // Guardar (INSERT o UPDATE) la asignación y su rúbrica
  const handleSaveAssignmentWithRubric = async (
    criteria: RubricCriterionInput[],
    lastAudit: RubricCopilotResponse | null
  ) => {
    setCreateError(null);
    setCreateSuccess(null);

    if (!activeUnit) {
      const msg = `No se encontró la Unidad ${selectedUnitNumber} en la base de datos.`;
      setCreateError(msg);
      throw new Error(msg);
    }

    if (!formTitle.trim() || formTitle.trim().length < 3) {
      const msg =
        'El título de la asignación debe tener al menos 3 caracteres.';
      setCreateError(msg);
      throw new Error(msg);
    }

    if (!formDescription.trim()) {
      const msg = 'Las instrucciones de la tarea son obligatorias.';
      setCreateError(msg);
      throw new Error(msg);
    }

    if (!formDueAt) {
      const msg = 'Selecciona una fecha y hora límite de cierre.';
      setCreateError(msg);
      throw new Error(msg);
    }

    const parsedDueDate = new Date(formDueAt);
    if (Number.isNaN(parsedDueDate.getTime())) {
      const msg = 'La fecha y hora ingresada no es válida.';
      setCreateError(msg);
      throw new Error(msg);
    }

    const invalidCriterion = criteria.find(
      (c) => !c.title.trim() || !c.description.trim()
    );
    if (invalidCriterion) {
      const msg =
        'Todos los criterios de la rúbrica deben tener Nombre y Descripción.';
      setCreateError(msg);
      throw new Error(msg);
    }

    const isPublishedBool = formStatus !== 'borrador';

    let targetAssignmentId = editingAssignmentId;

    if (editingAssignmentId) {
      const { error: updateErr } = await supabase
        .from('assignments')
        .update({
          title: formTitle.trim(),
          description: formDescription.trim(),
          due_at: parsedDueDate.toISOString(),
          sync_session_url: formSyncUrl.trim() || null,
          max_score: formMaxScore,
          strict_deadline: formStrictDeadline,
          assignment_status: formStatus,
          teacher_resources: formResources,
          is_published: isPublishedBool,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingAssignmentId);

      if (updateErr) {
        const msg = `Error al actualizar la tarea: ${updateErr.message}`;
        setCreateError(msg);
        throw new Error(msg);
      }

      // Reemplazar criterios de rúbrica actualizados
      await supabase
        .from('rubric_criteria')
        .delete()
        .eq('assignment_id', editingAssignmentId);
    } else {
      const { data: createdAssignment, error: assignErr } = await supabase
        .from('assignments')
        .insert({
          unit_id: activeUnit.id,
          title: formTitle.trim(),
          description: formDescription.trim(),
          due_at: parsedDueDate.toISOString(),
          sync_session_url: formSyncUrl.trim() || null,
          max_score: formMaxScore,
          strict_deadline: formStrictDeadline,
          assignment_status: formStatus,
          teacher_resources: formResources,
          rubric_ai_audit: lastAudit || {},
          is_published: isPublishedBool,
        })
        .select()
        .single();

      if (assignErr || !createdAssignment) {
        const msg = `Error de Supabase al crear la tarea: ${
          assignErr?.message || 'Registro no devuelto.'
        }`;
        setCreateError(msg);
        throw new Error(msg);
      }

      targetAssignmentId = createdAssignment.id;
    }

    const criteriaRows = criteria.map((c, index) => ({
      assignment_id: targetAssignmentId!,
      position: index + 1,
      title: c.title.trim(),
      description: c.description.trim(),
      weight_percentage: Number(c.weight_percentage),
      cognitive_traceability_hint: c.cognitive_traceability_hint?.trim() || null,
    }));

    const { error: critErr } = await supabase
      .from('rubric_criteria')
      .insert(criteriaRows);

    if (critErr) {
      const msg = `Error al guardar los criterios de la rúbrica: ${critErr.message}`;
      setCreateError(msg);
      throw new Error(msg);
    }

    setShowAssignmentForm(false);
    setEditingAssignmentId(null);
    setCreateSuccess(
      editingAssignmentId
        ? `¡Asignación "${formTitle}" actualizada correctamente!`
        : `¡Asignación "${formTitle}" creada y publicada en la Unidad ${selectedUnitNumber}!`
    );

    await loadCourseData();
    router.refresh();
  };

  // Cambiar rápidamente el estado de una tarea (Publicada / Cerrada / Borrador)
  const handleQuickStatusChange = async (
    assignmentId: string,
    nextStatus: 'publicada' | 'cerrada' | 'borrador'
  ) => {
    const { error } = await supabase
      .from('assignments')
      .update({
        assignment_status: nextStatus,
        is_published: nextStatus !== 'borrador',
        updated_at: new Date().toISOString(),
      })
      .eq('id', assignmentId);

    if (!error) {
      setCreateSuccess(`Estado de la tarea actualizado a "${nextStatus.toUpperCase()}".`);
      await loadCourseData();
    } else {
      setCreateError(error.message);
    }
  };

  // Publicar un anuncio oficial en el Tablón del Curso
  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !annTitle.trim() || !annContent.trim()) return;

    setSavingAnnouncement(true);
    setCreateError(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) throw new Error('Sesión no válida.');

      const { error } = await supabase.from('course_announcements').insert({
        course_id: courseId,
        author_id: user.id,
        title: annTitle.trim(),
        content: annContent.trim(),
        category: annCategory,
        attachment_url: annUrl.trim() || null,
        is_pinned: annPinned,
      });

      if (error) throw error;

      setAnnTitle('');
      setAnnContent('');
      setAnnUrl('');
      setAnnPinned(false);
      setCreateSuccess('Aviso oficial publicado en el tablón de la materia.');
      await loadCourseData();
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'No se pudo publicar el anuncio.'
      );
    } finally {
      setSavingAnnouncement(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    await supabase.from('course_announcements').delete().eq('id', id);
    await loadCourseData();
  };

  // Remover un alumno del grupo (course_enrollments)
  const handleRemoveStudentFromGroup = async (
    enrollmentId: string,
    studentName: string
  ) => {
    const confirmed = window.confirm(
      `¿Confirmas dar de baja del grupo a "${studentName}"?`
    );
    if (!confirmed) return;

    const { error } = await supabase
      .from('course_enrollments')
      .delete()
      .eq('id', enrollmentId);

    if (!error) {
      setCreateSuccess(`El alumno ${studentName} fue removido del grupo.`);
      await loadCourseData();
    } else {
      setCreateError(error.message);
    }
  };

  // Simulador de Grupo (Modo Demostración Académica)
  const handleRunDemoSimulator = async (action: 'seed' | 'clean') => {
    if (!courseId || runningDemoAction) return;
    setRunningDemoAction(action);
    setCreateError(null);
    setCreateSuccess(null);

    try {
      const resp = await fetch('/api/demo/seed-course', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId, action }),
      });

      const data = await resp.json();
      if (!resp.ok || !data.success) {
        throw new Error(
          data.error || 'No se pudo ejecutar el simulador de demostración.'
        );
      }

      setCreateSuccess(data.message);
      await loadCourseData();
      router.refresh();
    } catch (err) {
      setCreateError(
        err instanceof Error
          ? err.message
          : 'Error en el simulador de demostración.'
      );
    } finally {
      setRunningDemoAction(null);
    }
  };

  // Mapa de ponderación por unidad desde course_units (por defecto 20% cada una)
  const unitWeightsMap = useMemo(() => {
    const map: Record<number, number> = { 1: 20, 2: 20, 3: 20, 4: 20, 5: 20 };
    units.forEach((u) => {
      if (typeof u.weight_percentage === 'number') {
        map[u.unit_number] = u.weight_percentage;
      }
    });
    return map;
  }, [units]);

  // ==========================================================================
  // CÁLCULO DE LA MATRIZ / SÁBANA DE CALIFICACIONES PONDERADA POR UNIDADES 1 A 5
  // ==========================================================================
  const gradebookMatrix = useMemo(() => {
    const publishedAssignments = assignments.filter((a) => a.is_published);

    return enrolledStudents.map((student) => {
      const unitScores: Record<number, number | null> = {
        1: null,
        2: null,
        3: null,
        4: null,
        5: null,
      };

      let totalCompletedSubmissions = 0;
      let integrityAlertsCount = 0;
      let weightedSum = 0;
      let activeWeightsSum = 0;

      [1, 2, 3, 4, 5].forEach((uNum) => {
        const unitObj = units.find((u) => u.unit_number === uNum);
        if (!unitObj) return;

        const uAssigns = publishedAssignments.filter(
          (a) => a.unit_id === unitObj.id
        );
        if (uAssigns.length === 0) {
          unitScores[uNum] = null;
          return;
        }

        let unitSum = 0;
        uAssigns.forEach((assign) => {
          const sub = assign.submissions?.find(
            (s) => s.student_id === student.student_uid
          );
          if (sub && sub.status !== 'borrador') {
            totalCompletedSubmissions += 1;
          }
          const evalObj = Array.isArray(sub?.ai_evaluations)
            ? sub?.ai_evaluations[0]
            : sub?.ai_evaluations;

          if (
            evalObj?.integrity_risk === 'alto' ||
            evalObj?.integrity_risk === 'medio' ||
            Number(evalObj?.max_peer_similarity_pct || 0) >= 75
          ) {
            integrityAlertsCount += 1;
          }

          const score =
            evalObj?.final_score ?? evalObj?.ai_suggested_score ?? 0;
          unitSum += Number(score);
        });

        const uAvg = Number((unitSum / uAssigns.length).toFixed(1));
        unitScores[uNum] = uAvg;
        const uWeight = unitWeightsMap[uNum] ?? 20;
        weightedSum += uAvg * uWeight;
        activeWeightsSum += uWeight;
      });

      const generalAverage =
        activeWeightsSum > 0
          ? Number((weightedSum / activeWeightsSum).toFixed(1))
          : 0;

      const completionPct =
        publishedAssignments.length > 0
          ? Math.round(
              (totalCompletedSubmissions / publishedAssignments.length) * 100
            )
          : 0;

      return {
        ...student,
        unitScores,
        generalAverage,
        isAccredited: generalAverage >= 70,
        totalCompletedSubmissions,
        totalPublishedAssignments: publishedAssignments.length,
        completionPct,
        integrityAlertsCount,
      };
    });
  }, [assignments, enrolledStudents, unitWeightsMap, units]);

  // Exportar Sábana Oficial en CSV con UTF-8 BOM para Microsoft Excel
  const handleExportGradebookCSV = () => {
    const headers = [
      'No. Control',
      'Nombre del Alumno',
      'Correo Institucional',
      'Departamento',
      'Entregas (%)',
      'Unidad 1',
      'Unidad 2',
      'Unidad 3',
      'Unidad 4',
      'Unidad 5',
      'Promedio Final',
      'Dictamen TecNM',
    ];

    const escapeCsv = (val: string | number | null) => {
      const str = val === null || val === undefined ? '—' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows = gradebookMatrix.map((row) => [
      escapeCsv(row.student_id),
      escapeCsv(row.full_name),
      escapeCsv(row.email),
      escapeCsv(row.department),
      escapeCsv(`${row.completionPct}%`),
      escapeCsv(row.unitScores[1]),
      escapeCsv(row.unitScores[2]),
      escapeCsv(row.unitScores[3]),
      escapeCsv(row.unitScores[4]),
      escapeCsv(row.unitScores[5]),
      escapeCsv(row.generalAverage),
      escapeCsv(row.isAccredited ? 'ACREDITADO' : 'NO ACREDITADO (NA)'),
    ]);

    // \uFEFF = UTF-8 BOM para que Excel en Windows abra acentos y Ñ perfectamente
    const csvContent =
      '\uFEFF' +
      [headers.map(escapeCsv).join(','), ...rows.map((r) => r.join(','))].join(
        '\r\n'
      );

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const codeSlug = (course?.course_code || 'MATERIA').replace(/\s+/g, '_');
    const grpSlug = (course?.group_name || '1SA').replace(/\s+/g, '_');
    link.setAttribute(
      'download',
      `Sabana_TecNM_${codeSlug}_${grpSlug}_${course?.academic_period || '2026'}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-14 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="space-y-4">
          <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: 'Portal Docente', href: '/docente' },
          { label: 'Mis Asignaturas', href: '/docente/cursos' },
          {
            label: `${course?.course_code || 'SCD-1008'} • ${
              course?.title || 'Asignatura'
            }`,
          },
        ]}
      />

      {/* ====================================================================
          CABECERA INSTITUCIONAL DE LA ASIGNATURA (TecNM / ITZ)
      ==================================================================== */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-indigo-950 px-2.5 py-0.5 font-mono text-xs font-extrabold text-white">
                Clave: {course?.course_code || 'SCD-1008'}
              </span>
              <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                Grupo: {course?.group_name || '1SA'}
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                Periodo {course?.academic_period}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">
              {course?.title}
            </h1>
            {course?.description && (
              <p className="mt-1 text-sm text-slate-500">
                {course.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                Código de Invitación (6 chars)
              </span>
              <div className="mt-0.5 flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-indigo-600" />
                <span className="font-mono text-base font-extrabold tracking-widest text-indigo-950">
                  {course?.invite_code}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="rounded-md bg-white px-2 py-1 text-xs font-semibold text-indigo-700 shadow-sm hover:bg-indigo-100"
                >
                  {copied ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <Check className="h-3.5 w-3.5" /> Copiado
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Copy className="h-3.5 w-3.5" /> Copiar
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Navegación Principal de Módulos de la Asignatura */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setActiveTab('unidades')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === 'unidades'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Layers className="h-4 w-4" />
            Unidades y Tareas ({assignments.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('encuadre')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === 'encuadre'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BookOpenCheck className="h-4 w-4" />
            Encuadre / Instrumentación
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('quizzes')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === 'quizzes'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <HelpCircle className="h-4 w-4" />
            Quizzes con IA
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('avisos')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === 'avisos'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Megaphone className="h-4 w-4" />
            Avisos ({announcements.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('grupo')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === 'grupo'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users className="h-4 w-4" />
            Grupo ({enrolledStudents.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sabana')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === 'sabana'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            <Table className="h-4 w-4" />
            Sábana CSV
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analitica')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === 'analitica'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Analítica del Grupo
          </button>
        </div>
      </div>

      {/* Alertas Globales */}
      {createSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 sm:text-sm">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{createSuccess}</span>
        </div>
      )}

      {createError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700 sm:text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{createError}</span>
        </div>
      )}

      {/* ====================================================================
          PESTAÑA 1: UNIDADES 1–5, CICLO DE VIDA DE TAREAS Y MATERIALES
      ==================================================================== */}
      {activeTab === 'unidades' && (
        <div className="space-y-6">
          {/* Selector de Unidades 1 a 5 */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2 overflow-x-auto">
              {[1, 2, 3, 4, 5].map((num) => {
                const isSelected = selectedUnitNumber === num;
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setSelectedUnitNumber(num);
                      setShowAssignmentForm(false);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    Unidad {num}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() =>
                showAssignmentForm
                  ? setShowAssignmentForm(false)
                  : handleOpenCreateForm()
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              {showAssignmentForm
                ? 'Cerrar Editor de Tarea'
                : `Nueva Tarea en Unidad ${selectedUnitNumber}`}
            </button>
          </div>

          {/* Formulario de Creación o Edición de Asignación + Recursos + Rúbrica */}
          {showAssignmentForm && (
            <div className="space-y-6 rounded-2xl border border-indigo-200 bg-slate-50/70 p-4 sm:p-6">
              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
                <h3 className="text-base font-bold text-slate-900">
                  {editingAssignmentId
                    ? `Editando Asignación de Unidad ${selectedUnitNumber}`
                    : `1. Configuración de Asignación y Materiales de Apoyo (Unidad ${selectedUnitNumber})`}
                </h3>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Título de la Práctica / Asignación *
                    </label>
                    <input
                      type="text"
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      placeholder="Ej. Práctica 1: Implementación de Árbol Binario de Búsqueda"
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Estado de la Asignación
                    </label>
                    <select
                      value={formStatus}
                      onChange={(e) =>
                        setFormStatus(
                          e.target.value as 'publicada' | 'cerrada' | 'borrador'
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="publicada">Publicada (Abierta)</option>
                      <option value="cerrada">Cerrada (Bloqueada)</option>
                      <option value="borrador">Borrador (Oculta)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Fecha y Hora de Cierre *
                    </label>
                    <input
                      type="datetime-local"
                      value={formDueAt}
                      onChange={(e) => setFormDueAt(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Puntaje Máximo
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={formMaxScore}
                      onChange={(e) => setFormMaxScore(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center pt-5">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={formStrictDeadline}
                        onChange={(e) =>
                          setFormStrictDeadline(e.target.checked)
                        }
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <span>Bloqueo estricto al expirar fecha límite</span>
                    </label>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      Enlace Opcional a Sesión Síncrona (Google Meet / Teams / Zoom)
                    </label>
                    <input
                      type="url"
                      value={formSyncUrl}
                      onChange={(e) => setFormSyncUrl(e.target.value)}
                      placeholder="https://meet.google.com/..."
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700">
                      Instrucciones Detalladas y Especificaciones Técnicas *
                    </label>
                    <textarea
                      rows={3}
                      value={formDescription}
                      onChange={(e) => setFormDescription(e.target.value)}
                      placeholder="Describe las competencias a evaluar, formato esperado y casos de prueba..."
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  {/* Recursos y Material de Apoyo del Docente */}
                  <div className="sm:col-span-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                      Materiales de Apoyo y Recursos Guía para el Alumno
                    </label>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={resTitleInput}
                        onChange={(e) => setResTitleInput(e.target.value)}
                        placeholder="Título (ej. Guía de Laboratorio PDF / Dataset CSV)"
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                      />
                      <input
                        type="url"
                        value={resUrlInput}
                        onChange={(e) => setResUrlInput(e.target.value)}
                        placeholder="URL del recurso (Drive, GitHub, PDF...)"
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={handleAddTeacherResource}
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-600"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Adjuntar Recurso
                      </button>
                    </div>

                    {formResources.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        {formResources.map((res) => (
                          <div
                            key={res.id}
                            className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                          >
                            <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700">
                              <Link2 className="h-3.5 w-3.5" />
                              {res.title} ({res.url})
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveTeacherResource(res.id)}
                              className="text-rose-600 hover:text-rose-800"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Constructor de Rúbricas con Copiloto IA */}
              <RubricBuilderCopilot
                key={editingAssignmentId || 'new-assignment'}
                courseTitle={course?.title || 'Materia Universitaria'}
                unitNumber={selectedUnitNumber}
                assignmentTitle={formTitle}
                assignmentDescription={formDescription}
                initialCriteria={initialFormCriteria}
                onSaveRubric={handleSaveAssignmentWithRubric}
              />
            </div>
          )}

          {/* Lista de Tareas de la Unidad */}
          {unitAssignments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <FileCheck2 className="mx-auto h-9 w-9 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                No hay tareas registradas en la Unidad {selectedUnitNumber}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Crea una tarea con el Copiloto de Rúbricas para habilitar entregas en esta unidad.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {unitAssignments.map((assignment) => {
                const effStatus =
                  assignment.assignment_status ||
                  (assignment.is_published ? 'publicada' : 'borrador');

                return (
                  <div
                    key={assignment.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            {assignment.title}
                          </h3>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                              effStatus === 'publicada'
                                ? 'bg-emerald-100 text-emerald-800'
                                : effStatus === 'cerrada'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {effStatus}
                          </span>
                          {assignment.strict_deadline !== false ? (
                            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              <Lock className="h-3 w-3" /> Cierre Estricto
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              <Unlock className="h-3 w-3" /> Permite Tardías
                            </span>
                          )}
                        </div>

                        <p className="mt-1 text-xs text-slate-600">
                          {assignment.description}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                            <Clock className="h-3.5 w-3.5 text-slate-500" />
                            Límite:{' '}
                            {new Date(assignment.due_at).toLocaleString()}
                          </span>

                          {assignment.sync_session_url && (
                            <a
                              href={assignment.sync_session_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-100"
                            >
                              <Video className="h-3.5 w-3.5" />
                              Sesión Síncrona
                            </a>
                          )}

                          {assignment.teacher_resources?.map((res) => (
                            <a
                              key={res.id}
                              href={res.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-50"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                              {res.title}
                            </a>
                          ))}
                        </div>
                      </div>

                      {/* Controles de Ciclo de Vida (Editar / Cerrar / Reabrir) */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditAssignment(assignment)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-indigo-600" />
                          Editar Tarea
                        </button>

                        {effStatus === 'publicada' ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickStatusChange(assignment.id, 'cerrada')
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Cerrar Entregas
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickStatusChange(
                                assignment.id,
                                'publicada'
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            Publicar / Reabrir
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Chips de Rúbrica */}
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {assignment.rubric_criteria?.map((rc) => (
                        <span
                          key={rc.id}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {rc.title} ({rc.weight_percentage}%)
                        </span>
                      ))}
                    </div>

                    {/* Entregas Recibidas */}
                    <div className="mt-5 border-t border-slate-100 pt-4">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Entregas Recibidas (
                          {assignment.submissions?.length || 0} /{' '}
                          {enrolledStudents.length} alumnos)
                        </h4>

                        <Link
                          href={`/docente/cursos/${courseId}/tareas/${assignment.id}`}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Abrir Tabla de Entregas y Evaluador
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>

                      {assignment.submissions &&
                        assignment.submissions.length > 0 && (
                          <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
                            {assignment.submissions.map((sub) => {
                              const evalRow = Array.isArray(sub.ai_evaluations)
                                ? sub.ai_evaluations[0]
                                : sub.ai_evaluations;

                              return (
                                <div
                                  key={sub.id}
                                  className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                                >
                                  <div>
                                    <p className="text-sm font-bold text-slate-900">
                                      {sub.profiles?.full_name ||
                                        'Alumno Inscrito'}
                                      {sub.profiles?.student_id && (
                                        <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                                          {sub.profiles.student_id}
                                        </span>
                                      )}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                      Estado:{' '}
                                      <span className="font-semibold capitalize text-indigo-700">
                                        {sub.status.replace('_', ' ')}
                                      </span>
                                      {sub.submitted_at &&
                                        ` • Entregado: ${new Date(
                                          sub.submitted_at
                                        ).toLocaleString()}`}
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    {evalRow && (
                                      <>
                                        <span
                                          className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                                            evalRow.integrity_risk === 'bajo'
                                              ? 'bg-emerald-100 text-emerald-800'
                                              : evalRow.integrity_risk ===
                                                'medio'
                                              ? 'bg-amber-100 text-amber-800'
                                              : 'bg-rose-100 text-rose-800'
                                          }`}
                                        >
                                          Riesgo IA: {evalRow.integrity_risk}
                                        </span>

                                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                                          Similitud:{' '}
                                          {evalRow.max_peer_similarity_pct}%
                                        </span>

                                        <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
                                          {evalRow.is_published_to_student
                                            ? `Publicado: ${evalRow.final_score}/100`
                                            : `Sugerido IA: ${evalRow.ai_suggested_score}/100`}
                                        </span>
                                      </>
                                    )}

                                    <Link
                                      href={`/docente/cursos/${courseId}/tareas/${assignment.id}/revision/${sub.id}`}
                                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                                    >
                                      <Sparkles className="h-3.5 w-3.5" />
                                      Revisar
                                      <ChevronRight className="h-3.5 w-3.5" />
                                    </Link>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          PESTAÑA ENCUADRE E INSTRUMENTACIÓN DIDÁCTICA
      ==================================================================== */}
      {activeTab === 'encuadre' && (
        <CourseSyllabusFraming
          courseTitle={course?.title || 'Asignatura'}
          courseCode={course?.course_code || 'SCD-1008'}
          groupName={course?.group_name || '1SA'}
          units={units}
          onSaved={loadCourseData}
        />
      )}

      {/* ====================================================================
          PESTAÑA QUIZZES DIAGNÓSTICOS CON IA
      ==================================================================== */}
      {activeTab === 'quizzes' && courseId && (
        <CourseQuizzesManager
          courseId={courseId}
          courseTitle={course?.title || 'Asignatura'}
          units={units}
        />
      )}

      {/* ====================================================================
          PESTAÑA ANALÍTICA ACADÉMICA DEL GRUPO
      ==================================================================== */}
      {activeTab === 'analitica' && (
        <CourseAnalyticsPanel
          courseTitle={course?.title || 'Asignatura'}
          unitWeights={unitWeightsMap}
          gradebookMatrix={gradebookMatrix}
          assignments={assignments}
        />
      )}

      {/* ====================================================================
          PESTAÑA 2: TABLÓN OFICIAL DE ANUNCIOS DEL CURSO
      ==================================================================== */}
      {activeTab === 'avisos' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCreateAnnouncement}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5"
          >
            <h2 className="text-base font-bold text-slate-900">
              Publicar Aviso Oficial al Grupo
            </h2>
            <p className="text-xs text-slate-500">
              Los anuncios son visibles inmediatamente en el portal de todos los alumnos inscritos.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Título del Aviso *
              </label>
              <input
                type="text"
                required
                minLength={3}
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Ej. Fechas de Defensa Oral Unidad 1"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Categoría Institucional
              </label>
              <select
                value={annCategory}
                onChange={(e) =>
                  setAnnCategory(
                    e.target.value as
                      | 'general'
                      | 'examen'
                      | 'material'
                      | 'sesion_sincrona'
                      | 'urgente'
                  )
                }
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900"
              >
                <option value="general">Aviso General</option>
                <option value="examen">Evaluación / Defensa Oral</option>
                <option value="material">Material de Apoyo / Guía</option>
                <option value="sesion_sincrona">Sesión Síncrona</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mensaje / Indicaciones *
              </label>
              <textarea
                rows={4}
                required
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                placeholder="Escribe el comunicado oficial para los estudiantes del grupo..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Enlace o Material Adjunto (Opcional)
              </label>
              <input
                type="url"
                value={annUrl}
                onChange={(e) => setAnnUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={annPinned}
                onChange={(e) => setAnnPinned(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>Fijar aviso en la parte superior del tablón</span>
            </label>

            <button
              type="submit"
              disabled={savingAnnouncement}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50 sm:text-sm"
            >
              <Megaphone className="h-4 w-4" />
              Publicar Aviso en el Curso
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {announcements.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <Megaphone className="mx-auto h-9 w-9 text-slate-400" />
                <p className="mt-2 text-sm font-bold text-slate-700">
                  No hay avisos publicados en esta asignatura
                </p>
              </div>
            ) : (
              announcements.map((ann) => (
                <div
                  key={ann.id}
                  className={`rounded-2xl border bg-white p-5 shadow-sm ${
                    ann.is_pinned ? 'border-indigo-300' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {ann.is_pinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-indigo-800">
                          <Pin className="h-3 w-3" /> Fijado
                        </span>
                      )}
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                        {ann.category.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-slate-400">
                        {new Date(ann.created_at).toLocaleString()}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteAnnouncement(ann.id)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Eliminar aviso"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <h3 className="mt-2 text-base font-bold text-slate-900">
                    {ann.title}
                  </h3>
                  <p className="mt-1 whitespace-pre-line text-xs text-slate-600 sm:text-sm">
                    {ann.content}
                  </p>

                  {ann.attachment_url && (
                    <a
                      href={ann.attachment_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Abrir Material / Enlace Adjunto
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          PESTAÑA 3: PADRÓN OFICIAL DE ALUMNOS Y GRUPO (CONTROL ESCOLAR)
      ==================================================================== */}
      {activeTab === 'grupo' && (
        <div className="space-y-5">
          {/* Panel Discreto: Simulador de Grupo (Modo Demostración para Presentación Académica) */}
          <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/80 via-white to-slate-50 p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-indigo-800">
                  <Sparkles className="h-3 w-3" />
                  Simulador de Grupo (Modo Demostración Académica)
                </span>
                <h3 className="mt-1 text-sm font-bold text-slate-900">
                  Generador de Escenario Controlado para Presentación en Vivo
                </h3>
                <p className="text-xs text-slate-600">
                  Carga 5 alumnos con matrículas TecNM (`26090101`–`26090105`) y entregas que demuestran: autoría auténtica (95/100), colusión vectorial (91.4%), pegado masivo en 12s y segunda oportunidad (&lt;70).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                <button
                  type="button"
                  disabled={runningDemoAction !== null}
                  onClick={() => handleRunDemoSimulator('seed')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {runningDemoAction === 'seed'
                    ? 'Cargando Escenario...'
                    : 'Cargar 5 Entregas de Escenario Realista'}
                </button>

                <button
                  type="button"
                  disabled={runningDemoAction !== null}
                  onClick={() => handleRunDemoSimulator('clean')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {runningDemoAction === 'clean'
                    ? 'Limpiando...'
                    : 'Limpiar Datos de Demostración'}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Padrón Oficial del Grupo {course?.group_name || '1SA'} (
                {gradebookMatrix.length} Estudiantes)
              </h2>
              <p className="text-xs text-slate-500">
                Supervisa el Número de Control, porcentaje de cumplimiento, promedio acumulado y alertas de integridad por alumno.
              </p>
            </div>
          </div>

          {gradebookMatrix.length === 0 ? (
            <div className="py-12 text-center">
              <Users className="mx-auto h-9 w-9 text-slate-400" />
              <p className="mt-2 text-sm font-bold text-slate-700">
                Aún no hay alumnos inscritos en este grupo
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Comparte el código de invitación{' '}
                <strong className="font-mono">{course?.invite_code}</strong> con
                tus estudiantes.
              </p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <th className="px-3.5 py-2.5">No. Control</th>
                    <th className="px-3.5 py-2.5">Nombre del Alumno</th>
                    <th className="px-3.5 py-2.5">Departamento</th>
                    <th className="px-3.5 py-2.5">Entregas Completadas</th>
                    <th className="px-3.5 py-2.5">Promedio Actual</th>
                    <th className="px-3.5 py-2.5">Integridad</th>
                    <th className="px-3.5 py-2.5 text-right">Baja de Grupo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {gradebookMatrix.map((st) => (
                    <tr key={st.enrollment_id} className="hover:bg-slate-50">
                      <td className="px-3.5 py-3 font-mono font-extrabold text-indigo-950">
                        {st.student_id}
                      </td>
                      <td className="px-3.5 py-3">
                        <p className="font-bold text-slate-900">
                          {st.full_name}
                        </p>
                        <p className="text-[11px] text-slate-500">{st.email}</p>
                      </td>
                      <td className="px-3.5 py-3 text-slate-600">
                        {st.department}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full bg-indigo-600"
                              style={{ width: `${st.completionPct}%` }}
                            />
                          </div>
                          <span className="font-bold text-slate-700">
                            {st.totalCompletedSubmissions}/
                            {st.totalPublishedAssignments} ({st.completionPct}%)
                          </span>
                        </div>
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-extrabold ${
                            st.isAccredited
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {st.generalAverage} / 100
                        </span>
                      </td>
                      <td className="px-3.5 py-3">
                        {st.integrityAlertsCount > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 font-bold text-rose-800">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            {st.integrityAlertsCount} alerta(s)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Sin alertas
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            handleRemoveStudentFromGroup(
                              st.enrollment_id,
                              st.full_name
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          Remover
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

      {/* ====================================================================
          PESTAÑA 4: LIBRO DE CALIFICACIONES / SÁBANA INSTITUCIONAL (CSV EXCEL)
      ==================================================================== */}
      {activeTab === 'sabana' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Control Escolar TecNM / ITZ • Clave{' '}
                {course?.course_code || 'SCD-1008'} • Grupo{' '}
                {course?.group_name || '1SA'}
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                Sábana Oficial de Calificaciones por Unidad (Unidades 1 a 5)
              </h2>
              <p className="text-xs text-slate-500">
                Criterio institucional TecNM: Calificación mínima aprobatoria = 70.0 (Menor a 70 se reporta como NA).
              </p>
            </div>

            <button
              type="button"
              onClick={handleExportGradebookCSV}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 sm:text-sm"
            >
              <Download className="h-4 w-4" />
              Exportar Sábana CSV (Excel)
            </button>
          </div>

          {gradebookMatrix.length === 0 ? (
            <div className="py-12 text-center">
              <Table className="mx-auto h-9 w-9 text-slate-400" />
              <p className="mt-2 text-sm font-bold text-slate-700">
                No hay alumnos registrados para generar la sábana de calificaciones
              </p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b-2 border-slate-300 bg-slate-100 text-[11px] font-extrabold uppercase text-slate-700">
                    <th className="border border-slate-200 px-3 py-2.5">
                      No. Control
                    </th>
                    <th className="border border-slate-200 px-3 py-2.5">
                      Alumno (Orden Alfabético)
                    </th>
                    <th className="border border-slate-200 px-3 py-2.5 text-center">
                      Unidad 1
                    </th>
                    <th className="border border-slate-200 px-3 py-2.5 text-center">
                      Unidad 2
                    </th>
                    <th className="border border-slate-200 px-3 py-2.5 text-center">
                      Unidad 3
                    </th>
                    <th className="border border-slate-200 px-3 py-2.5 text-center">
                      Unidad 4
                    </th>
                    <th className="border border-slate-200 px-3 py-2.5 text-center">
                      Unidad 5
                    </th>
                    <th className="border border-slate-200 px-3 py-2.5 text-center">
                      Promedio Final
                    </th>
                    <th className="border border-slate-200 px-3 py-2.5 text-center">
                      Dictamen TecNM
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {gradebookMatrix.map((row) => (
                    <tr key={row.enrollment_id} className="hover:bg-slate-50">
                      <td className="border border-slate-200 px-3 py-2.5 font-mono font-extrabold text-slate-900">
                        {row.student_id}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 font-bold text-slate-900">
                        {row.full_name}
                      </td>
                      {[1, 2, 3, 4, 5].map((uNum) => {
                        const val = row.unitScores[uNum];
                        return (
                          <td
                            key={uNum}
                            className={`border border-slate-200 px-3 py-2.5 text-center font-mono font-bold ${
                              val === null
                                ? 'text-slate-400'
                                : val >= 70
                                ? 'text-slate-900'
                                : 'bg-rose-50/60 text-rose-700'
                            }`}
                          >
                            {val === null ? '—' : val}
                          </td>
                        );
                      })}
                      <td className="border border-slate-200 px-3 py-2.5 text-center font-mono text-sm font-extrabold text-indigo-950">
                        {row.generalAverage}
                      </td>
                      <td className="border border-slate-200 px-3 py-2.5 text-center">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            row.isAccredited
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {row.isAccredited ? 'ACREDITADO' : 'NO ACREDITADO (NA)'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
