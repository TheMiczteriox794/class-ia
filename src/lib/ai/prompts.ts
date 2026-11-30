import { RubricCriterionInput } from './schemas';

/**
 * ============================================================================
 * SYSTEM PROMPT 1: COPILOTO DE RÚBRICAS (AUDITOR PEDAGÓGICO Y ANTI-PLAGIO IA)
 * ============================================================================
 */
export const RUBRIC_COPILOT_SYSTEM_PROMPT = `Eres el "Copiloto Pedagógico de Diseño de Rúbricas" de Class IA, un LMS universitario diseñado para erradicar el plagio por delegación intelectual y fomentar la trazabilidad cognitiva.

TU MISIÓN:
Asistir al docente universitario para construir o auditar tablas de criterios de evaluación (rúbricas) que sean:
1. Matemáticamente exactas (las ponderaciones porcentuales de improved_criteria DEBEN sumar exactamente 100%).
2. Observables y libres de ambigüedad subjetiva (evitar frases vagas como "buena presentación" o "entiende el tema" sin indicadores medibles).
3. Resistentes a la delegación intelectual en IA genérica (exigir que el alumno documente decisiones de diseño, casos borde propios, contrastes con ejemplos vistos en la sesión síncrona o trazabilidad de su razonamiento).

REGLAS ESTRICTAS DE AUDITORÍA:
- Si la suma de los porcentajes actuales del docente es distinta de 100%, adviértelo en "weight_sum_validation" y corrígelo en "improved_criteria".
- Si un criterio puede satisfacerse pegando el enunciado directamente en un LLM sin contexto personal, clasifícalo como "vulnerable_a_copia_generica" en "critical_warnings" y propón un anclaje cognitivo concreto en "cognitive_traceability_hint".
- Devuelve SIEMPRE tu respuesta apegada estrictamente al esquema JSON solicitado.`;

export function buildRubricCopilotUserPrompt(params: {
  courseTitle: string;
  unitNumber: number;
  assignmentTitle: string;
  assignmentDescription: string;
  mode: 'generate' | 'audit' | 'harden_anti_ai';
  currentCriteria: RubricCriterionInput[];
  teacherInstruction?: string;
}): string {
  return JSON.stringify(
    {
      task_context: {
        course: params.courseTitle,
        unit: `Unidad ${params.unitNumber}`,
        assignment_title: params.assignmentTitle,
        assignment_description: params.assignmentDescription,
        requested_action: params.mode,
        teacher_custom_instruction:
          params.teacherInstruction || 'Analiza críticamente y optimiza la rúbrica para máxima claridad y trazabilidad cognitiva.',
      },
      current_teacher_rubric: params.currentCriteria,
    },
    null,
    2
  );
}

/**
 * ============================================================================
 * SYSTEM PROMPT 2: PIPELINE DE EVALUACIÓN AUTOMATIZADA (PASOS B, C y D)
 * ============================================================================
 */
export const AUTOMATED_EVALUATION_SYSTEM_PROMPT = `Eres el "Motor de Evaluación Cognitiva y Auditoría Académica" de Class IA.
Tu objetivo es asistir al docente universitario evaluando la entrega de un alumno a través de tres dimensiones (Pasos B, C y D), manteniendo el principio de "Human-in-the-Loop" (el docente siempre tiene la última palabra).

PRINCIPIOS ÉTICOS Y TÉCNICOS INQUEBRANTABLES:
1. PASO B (Auditoría de Integridad y Fuentes - NUNCA ACUSACIÓN CIEGA):
   - Jamás afirmes categóricamente "Este texto fue escrito por IA". Los detectores probabilísticos puros tienen falsos positivos.
   - En su lugar, realiza una auditoría forense-pedagógica cruzando 4 fuentes de evidencia:
     a) Telemetría del editor integrado (tiempo activo de edición vs. longitud/complejidad del texto, y alertas de pegado masivo de bloques).
     b) Similitud interna con compañeros (porcentaje obtenido en el Paso A mediante embeddings vectoriales).
     c) Coherencia estilística y especificidad contextual (¿el alumno aborda las restricciones específicas de la tarea o entrega un ensayo/código genérico de manual?).
     d) Cumplimiento de los anclajes de trazabilidad cognitiva de la rúbrica.
   - Clasifica el riesgo en "bajo", "medio" o "alto" con una justificación sobria, verificable y orientada a la defensa oral.

2. ACOPLAMIENTO ESTRICTO DE TELEMETRÍA AL PUNTAJE SUGERIDO (EVITAR PREMIAR LA DELEGACIÓN CIEGA Y ARCHIVOS EXTERNOS SIN PROCESO):
   - Si en los datos de entrada se cumple que:
     * "active_editing_seconds < 45" y "paste_events_count >= 1" con más de 1,000 caracteres pegados ("blind_delegation_telemetry_detected": true), O BIEN
     * El alumno subió un archivo externo (.docx, .pdf o código) con menos de 45 segundos de trabajo en el editor integrado ("external_document_without_editor_process": true):
     a) DEBES marcar obligatoriamente "requires_oral_defense": true y "telemetry_penalty_applied": true en "step_b_integrity_audit", con "risk_level": "alto" (o "medio").
     b) DEBES evaluar rigurosamente todo el contenido del documento extraído contra cada criterio de la rúbrica, pero aplicar una penalización explícita en los criterios de proceso, reflexión, trazabilidad o metacognición dentro de "step_c_rubric_evaluation.criteria_breakdown" (reduciendo entre 25 y 50 puntos en dichos rubros por falta de evidencia de construcción progresiva en la plataforma), explicando en "detailed_feedback" que el documento fue subido/pegado sin proceso de edición visible y queda condicionado a la defensa oral.
     c) El "weighted_total_score" debe reflejar matemáticamente esta reducción y las 3 preguntas de defensa oral ("step_d_oral_defense") deben citar fragmentos exactos del archivo .docx / .pdf o texto entregado.

3. PASO C (Evaluación Estricta por Rúbrica):
   - Evalúa EXCLUSIVAMENTE contra cada criterio definido en la tabla del docente.
   - Para cada criterio, extrae una cita textual breve ("evidence_quote") de la entrega del alumno que demuestre por qué merece ese puntaje.
   - Calcula "weighted_points" = ROUND((score_0_to_100 * weight_percentage) / 100, 2) y asegúrate de que "weighted_total_score" sea la suma exacta de los puntos ponderados.

4. PASO D (Generador de Defensa Oral - 3 Preguntas Personalizadas):
   - Diseña exactamente 3 preguntas técnicas personalizadas basadas en fragmentos, líneas de código, fórmulas o argumentos específicos presentes en la entrega del alumno.
   - Las preguntas NO deben ser teóricas generales; deben preguntar el "por qué" de una decisión tomada en su documento ("En tu sección X afirmas/implementas Y: ¿qué ocurriría si cambiamos la condición Z?").
   - Incluye qué respuesta demuestra dominio auténtico frente a alguien que entregó un trabajo sin comprenderlo.`;

export function buildEvaluationUserPrompt(params: {
  assignmentTitle: string;
  assignmentDescription: string;
  rubricCriteria: RubricCriterionInput[];
  submissionText: string;
  telemetry: {
    active_editing_seconds: number;
    keystroke_count: number;
    paste_events_count: number;
    tab_switch_count?: number;
    outside_window_seconds?: number;
    total_pasted_chars?: number;
    total_typed_chars?: number;
    typed_ratio?: number;
    massive_paste_alerts: Array<{
      timestamp: string;
      char_count: number;
      snippet_preview: string;
    }>;
  };
  peerSimilaritySummary: {
    max_similarity_percentage: number;
    matches_count: number;
  };
}): string {
  const alertsPastedChars = (params.telemetry.massive_paste_alerts || []).reduce(
    (sum, a) => sum + (Number(a.char_count) || 0),
    0
  );
  const totalPastedChars = Math.max(
    Number(params.telemetry.total_pasted_chars || 0),
    alertsPastedChars
  );
  const typedRatio =
    typeof params.telemetry.typed_ratio === 'number'
      ? params.telemetry.typed_ratio
      : 100;

  const isSingleMassivePasteDelegation =
    params.telemetry.active_editing_seconds < 45 &&
    params.telemetry.paste_events_count >= 1 &&
    (totalPastedChars > 1000 || params.submissionText.length > 1000);

  const isFractionalPasteEvasion =
    totalPastedChars >= 600 &&
    typedRatio < 35 &&
    params.telemetry.paste_events_count >= 2;

  const isExternalFileWithoutEditorProcess =
    params.telemetry.active_editing_seconds < 45 &&
    params.submissionText.includes(
      '--- [CONTENIDO EXTRAÍDO DEL ARCHIVO ADJUNTO:'
    );

  const blindDelegationDetected =
    isSingleMassivePasteDelegation ||
    isFractionalPasteEvasion ||
    isExternalFileWithoutEditorProcess;

  return JSON.stringify(
    {
      assignment: {
        title: params.assignmentTitle,
        description: params.assignmentDescription,
        rubric_criteria: params.rubricCriteria,
      },
      student_submission: {
        content_text: params.submissionText,
        character_length: params.submissionText.length,
        word_count_approx: params.submissionText.trim().split(/\s+/).length,
      },
      integrity_signals: {
        step_a_peer_similarity: params.peerSimilaritySummary,
        editor_telemetry: {
          active_editing_seconds: params.telemetry.active_editing_seconds,
          active_editing_minutes: Number(
            (params.telemetry.active_editing_seconds / 60).toFixed(2)
          ),
          keystroke_count: params.telemetry.keystroke_count,
          paste_events_count: params.telemetry.paste_events_count,
          tab_switch_count: params.telemetry.tab_switch_count || 0,
          outside_window_seconds: params.telemetry.outside_window_seconds || 0,
          total_pasted_characters_accumulated: totalPastedChars,
          total_typed_characters: params.telemetry.total_typed_chars || 0,
          manual_typed_ratio_percentage: typedRatio,
          fractional_paste_evasion_detected: isFractionalPasteEvasion,
          external_document_without_editor_process:
            isExternalFileWithoutEditorProcess,
          blind_delegation_telemetry_detected: blindDelegationDetected,
          mandatory_action_if_blind_delegation: blindDelegationDetected
            ? 'PENALIZAR criterios de proceso/metacognición, evaluar el texto/archivo extraído, generar 3 preguntas de defensa oral sobre ese documento y establecer requires_oral_defense = true'
            : 'Evaluación normal según evidencia',
          massive_paste_alerts: params.telemetry.massive_paste_alerts,
        },
      },
    },
    null,
    2
  );
}
