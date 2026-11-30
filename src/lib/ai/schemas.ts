import { z } from 'zod';

/**
 * ============================================================================
 * 1. ESQUEMAS ZOD PARA EL CONSTRUCTOR DE RÚBRICAS CON COPILOTO IA
 * ============================================================================
 */
export const RubricCriterionInputSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(2, 'El nombre del criterio es obligatorio'),
  description: z.string().min(5, 'La descripción del criterio es obligatoria'),
  weight_percentage: z.number().min(1).max(100),
  cognitive_traceability_hint: z.string().optional(),
});

export type RubricCriterionInput = z.infer<typeof RubricCriterionInputSchema>;

export const RubricCopilotResponseSchema = z.object({
  overall_quality_score: z
    .number()
    .min(0)
    .max(100)
    .describe('Calificación global (0-100) de claridad pedagógica y resistencia al plagio por IA.'),
  ai_delegation_vulnerability: z
    .enum(['baja', 'media', 'alta'])
    .describe('Nivel de vulnerabilidad de la tarea ante entregas generadas 100% con IA genérica sin reflexión del alumno.'),
  weight_sum_validation: z.object({
    current_sum: z.number().describe('Suma actual de los porcentajes de la rúbrica enviada.'),
    is_valid_100: z.boolean().describe('True si los criterios suman exactamente 100%.'),
    adjustment_explanation: z
      .string()
      .describe('Explicación de cómo se ajustaron o deben ajustarse las ponderaciones para sumar 100%.'),
  }),
  critical_warnings: z
    .array(
      z.object({
        criterion_title: z.string(),
        issue_type: z.enum([
          'ambiguedad_evaluativa',
          'vulnerable_a_copia_generica',
          'desbalance_ponderacion',
          'falta_evidencia_verificable',
        ]),
        critique: z
          .string()
          .describe('Retroalimentación crítica directa al docente explicando por qué el criterio es débil o ambiguo.'),
        actionable_fix: z
          .string()
          .describe('Cómo corregirlo para exigir trazabilidad cognitiva y decisiones propias del alumno.'),
      })
    )
    .describe('Lista de advertencias críticas detectadas en la rúbrica actual.'),
  anti_plagiarism_strategies: z
    .array(z.string())
    .min(2)
    .max(4)
    .describe('Estrategias concretas para blindar esta asignación contra respuestas genéricas de LLMs.'),
  improved_criteria: z
    .array(
      z.object({
        title: z.string().describe('Nombre claro y medible del criterio.'),
        description: z
          .string()
          .describe('Descripción observable con estándares de desempeño y exigencia de justificación contextual.'),
        weight_percentage: z
          .number()
          .describe('Ponderación porcentual (la suma de todos los criterios propuestos DEBE ser exactamente 100).'),
        cognitive_traceability_hint: z
          .string()
          .describe('Evidencia específica de proceso o decisión de diseño que el alumno debe demostrar en este rubro.'),
      })
    )
    .min(3)
    .max(7)
    .describe('Propuesta completa de criterios optimizados cuyos porcentajes suman exactamente 100%.'),
});

export type RubricCopilotResponse = z.infer<typeof RubricCopilotResponseSchema>;

/**
 * ============================================================================
 * 2. ESQUEMAS ZOD PARA EL PIPELINE DE EVALUACIÓN AUTOMATIZADA (PASOS B, C y D)
 * ============================================================================
 */
export const AutomatedEvaluationSchema = z.object({
  // PASO B: Auditoría de Integridad Cognitiva y Fuentes
  step_b_integrity_audit: z.object({
    risk_level: z
      .enum(['bajo', 'medio', 'alto'])
      .describe('Indicador de riesgo de delegación intelectual sin supervisión (nunca una acusación ciega).'),
    requires_oral_defense: z
      .boolean()
      .describe('True si la calificación debe quedar condicionada a defensa oral obligatoria (ej. cuando active_editing_seconds < 45 y se pegaron >1000 caracteres sin edición).'),
    telemetry_penalty_applied: z
      .boolean()
      .describe('True si se aplicó una reducción en los criterios de proceso/metacognición por telemetría de pegado masivo sin edición activa.'),
    justification: z
      .string()
      .describe('Justificación pedagógica, objetiva y basada en evidencia estilística y telemetría de edición.'),
    stylistic_coherence_score: z
      .number()
      .min(0)
      .max(100)
      .describe('Nivel de coherencia interna, voz propia y conexión con las restricciones específicas de la tarea.'),
    technical_depth_assessment: z
      .string()
      .describe('Análisis de si la entrega muestra comprensión profunda o frases plantilla superficiales.'),
    telemetry_correlation: z
      .string()
      .describe('Interpretación cruzada entre la extensión/complejidad del texto y la telemetría (tiempo activo y pegados masivos).'),
    observed_signals: z
      .array(z.string())
      .describe('Señales concretas observadas en el documento (ej. ausencia de supuestos locales, salto abrupto de registro, etc.).'),
  }),

  // PASO C: Evaluación Estricta por Rúbrica
  step_c_rubric_evaluation: z.object({
    weighted_total_score: z
      .number()
      .min(0)
      .max(100)
      .describe('Calificación global sugerida (0 a 100) calculada estrictamente con la suma ponderada de cada criterio (incluyendo penalización de proceso si aplica).'),
    general_pedagogical_summary: z
      .string()
      .describe('Síntesis ejecutiva para el docente y el alumno sobre las fortalezas y áreas de mejora del trabajo.'),
    criteria_breakdown: z.array(
      z.object({
        criterion_id: z.string().describe('ID original del criterio evaluado.'),
        criterion_title: z.string().describe('Nombre del criterio.'),
        weight_percentage: z.number().describe('Ponderación del criterio en la rúbrica (%).'),
        score_0_to_100: z
          .number()
          .min(0)
          .max(100)
          .describe('Puntaje asignado a este criterio en escala 0-100.'),
        weighted_points: z
          .number()
          .describe('Puntos aportados al total: (score_0_to_100 * weight_percentage) / 100.'),
        evidence_quote: z
          .string()
          .describe('Cita textual breve extraída de la entrega del alumno que respalda el puntaje asignado.'),
        detailed_feedback: z
          .string()
          .describe('Retroalimentación formativa y accionable explicando qué logró el alumno y qué faltó según la rúbrica.'),
      })
    ),
  }),

  // PASO D: Generador de Defensa Oral (3 Preguntas Técnicas Personalizadas)
  step_d_oral_defense: z
    .array(
      z.object({
        question_number: z.number().int().min(1).max(3),
        question: z
          .string()
          .describe('Pregunta técnica de defensa oral anclada a una decisión, función o argumento específico de la entrega.'),
        reference_excerpt: z
          .string()
          .describe('Fragmento o sección exacta del trabajo del alumno sobre el que se formula la pregunta.'),
        why_it_verifies_authorship: z
          .string()
          .describe('Por qué un alumno que sólo copió o delegó a una IA tendría dificultad para responder esta pregunta en vivo.'),
        expected_mastery_answer: z
          .string()
          .describe('Guía rápida para el docente con los puntos clave que el alumno debe mencionar al defender su trabajo.'),
      })
    )
    .length(3)
    .describe('Exactamente 3 preguntas técnicas personalizadas para validar autoría cognitiva en clase.'),
});

export type AutomatedEvaluationResult = z.infer<typeof AutomatedEvaluationSchema>;

/**
 * ============================================================================
 * 3. ESQUEMA ZOD PARA EL GENERADOR DE EVALUACIONES DIAGNÓSTICAS / QUIZZES CON IA
 * ============================================================================
 */
export const GeneratedQuizSchema = z.object({
  quiz_title: z
    .string()
    .describe('Título académico del quiz diagnóstico de la unidad.'),
  quiz_description: z
    .string()
    .describe('Instrucciones breves alineadas a la competencia específica de la unidad.'),
  questions: z
    .array(
      z.object({
        id: z.string().describe('Identificador único de la pregunta, ej. q1, q2...'),
        question: z
          .string()
          .describe('Enunciado claro de la pregunta conceptual o de análisis de código.'),
        code_snippet: z
          .string()
          .optional()
          .describe('Fragmento opcional de código o pseudocódigo para analizar (o vacío si no aplica).'),
        options: z
          .array(z.string())
          .describe('Exactamente 4 opciones de respuesta plausibles.'),
        correct_option_index: z
          .number()
          .int()
          .min(0)
          .max(3)
          .describe('Índice (0 a 3) de la opción correcta.'),
        explanation: z
          .string()
          .describe('Justificación pedagógica breve de por qué esa opción es la correcta.'),
      })
    )
    .describe('Conjunto de preguntas diagnósticas de opción múltiple.'),
});

export type GeneratedQuizResult = z.infer<typeof GeneratedQuizSchema>;

