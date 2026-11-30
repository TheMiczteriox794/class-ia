import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createSupabaseServerClient,
  createSupabaseAdminClient,
} from '@/lib/supabase/server';

export const maxDuration = 60;

const DemoRequestSchema = z.object({
  courseId: z.string().uuid(),
  action: z.enum(['seed', 'clean']),
});

const DEMO_STUDENTS = [
  {
    key: 'demo1',
    student_id: '26090101',
    full_name: 'Mendoza Rivera Sofía',
    department: 'Sistemas y Computación',
  },
  {
    key: 'demo2',
    student_id: '26090102',
    full_name: 'Vega Ortiz Diego Alejandro',
    department: 'Sistemas y Computación',
  },
  {
    key: 'demo3',
    student_id: '26090103',
    full_name: 'Cruz Morales Sebastián',
    department: 'Sistemas y Computación',
  },
  {
    key: 'demo4',
    student_id: '26090104',
    full_name: 'Domínguez Soto Jorge Luis',
    department: 'Sistemas y Computación',
  },
  {
    key: 'demo5',
    student_id: '26090105',
    full_name: 'Gómez Castellanos Valeria',
    department: 'Sistemas y Computación',
  },
];

export async function POST(req: NextRequest) {
  try {
    // 1. Validar sesión autenticada
    const supabaseAuth = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabaseAuth.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'No autorizado (401). Debes iniciar sesión.' },
        { status: 401 }
      );
    }

    const rawBody = await req.json();
    const parsed = DemoRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Parámetros inválidos para el simulador de demostración.' },
        { status: 400 }
      );
    }

    const { courseId, action } = parsed.data;
    const supabaseAdmin = createSupabaseAdminClient();

    // 2. Autorización Anti-IDOR: verificar que el usuario sea el docente dueño del curso
    const { data: course, error: courseErr } = await supabaseAdmin
      .from('courses')
      .select('id, title, teacher_id')
      .eq('id', courseId)
      .maybeSingle();

    if (courseErr || !course) {
      return NextResponse.json(
        { error: 'Asignatura no encontrada.' },
        { status: 404 }
      );
    }

    if (course.teacher_id !== user.id) {
      return NextResponse.json(
        {
          error:
            'Acceso denegado (403 Forbidden): Solo el docente propietario de la asignatura puede gestionar el escenario de demostración.',
        },
        { status: 403 }
      );
    }

    const demoEmails = DEMO_STUDENTS.map(
      (s) => `demo.tecnm.${s.student_id}@zacatepec.tecnm.mx`
    );

    // ========================================================================
    // ACCIÓN A: LIMPIAR DATOS DE DEMOSTRACIÓN
    // ========================================================================
    if (action === 'clean') {
      const { data: demoProfiles } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .in('email', demoEmails);

      const demoUserIds = (demoProfiles || []).map((p) => p.id);

      if (demoUserIds.length > 0) {
        // Eliminar entregas de los alumnos demo en las tareas de este curso
        const { data: units } = await supabaseAdmin
          .from('course_units')
          .select('id')
          .eq('course_id', courseId);

        const unitIds = (units || []).map((u) => u.id);
        if (unitIds.length > 0) {
          const { data: courseAssigns } = await supabaseAdmin
            .from('assignments')
            .select('id')
            .in('unit_id', unitIds);

          const assignIds = (courseAssigns || []).map((a) => a.id);
          if (assignIds.length > 0) {
            await supabaseAdmin
              .from('submissions')
              .delete()
              .in('assignment_id', assignIds)
              .in('student_id', demoUserIds);
          }
        }

        // Eliminar inscripciones de los alumnos demo en este curso
        await supabaseAdmin
          .from('course_enrollments')
          .delete()
          .eq('course_id', courseId)
          .in('student_id', demoUserIds);
      }

      return NextResponse.json({
        success: true,
        message:
          'Los 5 alumnos y entregas de demostración fueron eliminados limpiamente de la asignatura.',
      });
    }

    // ========================================================================
    // ACCIÓN B: CARGAR 5 ENTREGAS DE ESCENARIO REALISTA (TEC / ITZ)
    // ========================================================================
    // 1. Obtener Unidad 1 y la primera tarea publicada (o crear una si no existe)
    let { data: unit1 } = await supabaseAdmin
      .from('course_units')
      .select('id, unit_number')
      .eq('course_id', courseId)
      .order('unit_number', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!unit1) {
      const { data: createdUnit } = await supabaseAdmin
        .from('course_units')
        .insert({
          course_id: courseId,
          unit_number: 1,
          title: 'Unidad 1',
        })
        .select('id, unit_number')
        .single();
      unit1 = createdUnit;
    }

    const { data: allUnits } = await supabaseAdmin
      .from('course_units')
      .select('id')
      .eq('course_id', courseId);
    const allUnitIds = (allUnits || []).map((u) => u.id);

    let { data: targetAssignment } = await supabaseAdmin
      .from('assignments')
      .select('id, title, rubric_criteria ( id, title, weight_percentage )')
      .in('unit_id', allUnitIds)
      .eq('is_published', true)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!targetAssignment && unit1) {
      const dueFuture = new Date(
        Date.now() + 1000 * 60 * 60 * 24 * 5
      ).toISOString();
      const { data: createdAssign, error: createAssignErr } =
        await supabaseAdmin
          .from('assignments')
          .insert({
            unit_id: unit1.id,
            title:
              'Práctica 1: Sistema de Cálculo y Validación de Promedios TecNM en Python',
            description:
              'Desarrolla en Python un programa de 1er semestre que capture las 5 calificaciones de las Unidades (U1 a U5) de un estudiante del TecNM, valide con estructuras condicionales si cada unidad está acreditada (>=70) o requiere Segunda Oportunidad (NA), calcule el promedio final mediante ciclos y ejecute un caso de prueba con tu propio Número de Control.',
            due_at: dueFuture,
            is_published: true,
            assignment_status: 'publicada',
            strict_deadline: true,
          })
          .select('id, title')
          .single();

      if (createAssignErr || !createdAssign) {
        throw new Error(
          createAssignErr?.message || 'No se pudo crear la tarea demo.'
        );
      }

      const defaultCrit = [
        {
          assignment_id: createdAssign.id,
          position: 1,
          title: 'Uso Correcto de Ciclos y Condicionales en Python',
          description:
            'Utiliza un ciclo for/while para procesar las 5 unidades y condicionales if/else para determinar si cada unidad alcanza el mínimo aprobatorio de 70.',
          weight_percentage: 40,
          cognitive_traceability_hint:
            'Validación explícita de regla TecNM (si alguna unidad < 70 se marca Segunda Oportunidad).',
        },
        {
          assignment_id: createdAssign.id,
          position: 2,
          title: 'Pruebas con Número de Control Propio y Casos Límite',
          description:
            'Incluye al menos 2 corridas de prueba usando su propio Número de Control TecNM y validando entradas fuera del rango 0-100.',
          weight_percentage: 40,
          cognitive_traceability_hint:
            'Semilla de datos con el Número de Control propio del alumno.',
        },
        {
          assignment_id: createdAssign.id,
          position: 3,
          title: 'Trazabilidad Metacognitiva y Bitácora de Depuración',
          description:
            'Documenta con sus propias palabras un error lógico encontrado al programar y cómo lo corrigió.',
          weight_percentage: 20,
          cognitive_traceability_hint:
            'Bitácora breve de depuración personal en laboratorio.',
        },
      ];

      const { data: insertedCrit } = await supabaseAdmin
        .from('rubric_criteria')
        .insert(defaultCrit)
        .select('id, title, weight_percentage');

      targetAssignment = {
        id: createdAssign.id,
        title: createdAssign.title,
        rubric_criteria: insertedCrit || [],
      };
    }

    if (!targetAssignment) {
      throw new Error('No se encontró una unidad válida para cargar la demo.');
    }

    const criteriaList =
      targetAssignment.rubric_criteria &&
      targetAssignment.rubric_criteria.length > 0
        ? targetAssignment.rubric_criteria
        : [
            {
              id: 'crit-demo-1',
              title: 'Diseño y Complejidad',
              weight_percentage: 40,
            },
            {
              id: 'crit-demo-2',
              title: 'Implementación y Pruebas',
              weight_percentage: 40,
            },
            {
              id: 'crit-demo-3',
              title: 'Reflexión Metacognitiva',
              weight_percentage: 20,
            },
          ];

    // 2. Crear o recuperar los 5 perfiles de alumnos demo en Supabase Auth + public.profiles
    const studentMap: Record<string, string> = {};

    for (let i = 0; i < DEMO_STUDENTS.length; i++) {
      const st = DEMO_STUDENTS[i];
      const email = demoEmails[i];

      const { data: existingProf } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('email', email)
        .maybeSingle();

      let uid = existingProf?.id;

      if (!uid) {
        const { data: createdAuth, error: authCreateErr } =
          await supabaseAdmin.auth.admin.createUser({
            email,
            password: `DemoTecNM_${st.student_id}!`,
            email_confirm: true,
            user_metadata: {
              full_name: st.full_name,
              role: 'alumno',
              student_id: st.student_id,
              department: st.department,
              institution: 'Tecnológico Nacional de México / ITZ',
            },
          });

        if (authCreateErr && !createdAuth?.user) {
          throw new Error(
            `Error creando usuario demo ${st.full_name}: ${authCreateErr.message}`
          );
        }
        uid = createdAuth.user!.id;
      }

      await supabaseAdmin.from('profiles').upsert({
        id: uid,
        email,
        full_name: st.full_name,
        role: 'alumno',
        student_id: st.student_id,
        department: st.department,
        institution: 'Tecnológico Nacional de México / ITZ',
      });

      await supabaseAdmin.from('course_enrollments').upsert(
        {
          course_id: courseId,
          student_id: uid,
        },
        { onConflict: 'course_id,student_id' }
      );

      studentMap[st.key] = uid;
    }

    const nowIso = new Date().toISOString();

    // 3. Definir los 5 escenarios pedagógicos realistas de 1er Semestre (Fundamentos de Programación)
    const scenarios = [
      {
        key: 'demo1',
        status: 'publicado',
        content_text: `# Reporte de Práctica 1: Validador de Calificaciones TecNM en Python\n**Autora:** Sofía Mendoza Rivera (No. Control: 26090101 • 1er Semestre ISC)\n\n## 1. Código Fuente en Python\n\`\`\`python\ndef evaluar_semestre_tecnm(no_control: str, nombre: str, unidades: list[float]) -> dict:\n    suma_total = 0.0\n    unidades_reprobadas = []\n\n    for indice, nota in enumerate(unidades, start=1):\n        if nota < 0 or nota > 100:\n            raise ValueError(f"Unidad {indice}: la calificación {nota} está fuera del rango 0-100")\n        if nota < 70:\n            unidades_reprobadas.append(f"U{indice} ({nota} -> NA / 2da Oportunidad)")\n        suma_total += nota\n\n    promedio = round(suma_total / len(unidades), 1)\n    acreditado = len(unidades_reprobadas) == 0 and promedio >= 70.0\n    return {\n        "no_control": no_control,\n        "nombre": nombre,\n        "promedio": promedio,\n        "estatus": "ACREDITADO" if acreditado else "CONDICIONADO A 2DA OPORTUNIDAD",\n        "pendientes": unidades_reprobadas,\n    }\n\n# Caso de prueba propio con mi Número de Control del ITZ:\nresultado = evaluar_semestre_tecnm("26090101", "Sofía Mendoza", [95, 92, 96, 94, 98])\nprint(resultado)\n\`\`\`\n\n## 2. Tabla de Corridas de Prueba\n| No. Control | Calificaciones (U1..U5) | Promedio | Dictamen TecNM |\n| --- | --- | --- | --- |\n| 26090101 | [95, 92, 96, 94, 98] | 95.0 | ACREDITADO |\n| 26090101-B | [85, 64, 90, 88, 92] | 83.8 | CONDICIONADO (U2 = 64 < 70) |\n\n## 3. Bitácora Metacognitiva\nAl principio solo calculaba \`promedio >= 70\`, pero en el reglamento del TecNM si repruebas una sola unidad con menos de 70 debes presentarla en Segunda Oportunidad aunque tu promedio sea mayor a 80. Agregué la lista \`unidades_reprobadas\` para corregirlo.`,
        telemetry: {
          is_demo_seed: true,
          active_editing_seconds: 2540,
          keystroke_count: 1890,
          paste_events_count: 1,
          tab_switch_count: 2,
          outside_window_seconds: 45,
          total_typed_chars: 1480,
          total_pasted_chars: 95,
          typed_ratio: 94,
          massive_paste_alerts: [],
          focus_loss_count: 2,
          snapshots_count: 4,
          evolution_snapshots: [
            {
              timestamp: new Date(Date.now() - 40 * 60000).toISOString(),
              stage_label: 'Inicio',
              char_count: 210,
              active_seconds: 320,
              pasted_chars: 0,
              typed_ratio: 100,
              excerpt: '# Reporte de Práctica: Árbol Binario de Búsqueda (ABB)...',
            },
            {
              timestamp: new Date(Date.now() - 20 * 60000).toISOString(),
              stage_label: 'Desarrollo',
              char_count: 940,
              active_seconds: 1450,
              pasted_chars: 95,
              typed_ratio: 91,
              excerpt: 'class ArbolBinarioBusqueda: def insertar(self, matricula: int)...',
            },
            {
              timestamp: nowIso,
              stage_label: 'Entrega Final',
              char_count: 1575,
              active_seconds: 2540,
              pasted_chars: 95,
              typed_ratio: 94,
              excerpt: 'Durante las pruebas con mi matrícula 26090101 detecté una recursión...',
            },
          ],
        },
        eval: {
          max_peer_similarity_pct: 18.5,
          integrity_risk: 'bajo' as const,
          requires_oral_defense: false,
          telemetry_penalty_applied: false,
          ai_suggested_score: 95,
          final_score: 95,
          is_published_to_student: true,
          integrity_justification:
            'Evidencia consistente de construcción progresiva: 42 minutos de edición activa, 94% de escritura manual, 3 hitos evolutivos coherentes y caso borde personalizado con su propio Número de Control (26090101).',
          teacher_general_feedback:
            'Excelente trabajo, Sofía. Tu manejo de claves duplicadas y el análisis de degeneración a O(n) demuestran dominio completo de la competencia.',
          scores: [96, 95, 93],
        },
      },
      {
        key: 'demo2',
        status: 'revision_docente',
        content_text: `# Implementación de Árbol Binario ABB\n\`\`\`python\nclass Node:\n    def __init__(self, key):\n        self.left = None\n        self.right = None\n        self.val = key\n\ndef insert(root, key):\n    if root is None:\n        return Node(key)\n    if root.val < key:\n        root.right = insert(root.right, key)\n    else:\n        root.left = insert(root.left, key)\n    return root\n\ndef inorder(root):\n    if root:\n        inorder(root.left)\n        print(root.val)\n        inorder(root.right)\n\`\`\`\nEl árbol binario de búsqueda tiene complejidad O(log n) en promedio y O(n) en el peor de los casos cuando los elementos entran ordenados.`,
        telemetry: {
          is_demo_seed: true,
          active_editing_seconds: 410,
          keystroke_count: 310,
          paste_events_count: 3,
          tab_switch_count: 9,
          outside_window_seconds: 340,
          total_typed_chars: 280,
          total_pasted_chars: 360,
          typed_ratio: 44,
          massive_paste_alerts: [],
          focus_loss_count: 9,
          snapshots_count: 2,
          evolution_snapshots: [
            {
              timestamp: nowIso,
              stage_label: 'Entrega Final',
              char_count: 640,
              active_seconds: 410,
              pasted_chars: 360,
              typed_ratio: 44,
              excerpt: 'class Node: def __init__(self, key): self.left = None...',
            },
          ],
        },
        eval: {
          max_peer_similarity_pct: 91.4,
          integrity_risk: 'alto' as const,
          requires_oral_defense: true,
          telemetry_penalty_applied: false,
          ai_suggested_score: 64,
          final_score: 64,
          is_published_to_student: false,
          integrity_justification:
            'Alerta de Colusión Semántica (91.4% de similitud en pgvector con Sebastián Cruz Morales). Ambos entregaron exactamente la misma estructura de funciones recursivas sin casos de prueba propios ni bitácora de depuración.',
          teacher_general_feedback:
            'Se detectó 91.4% de similitud con otro compañero del grupo. Calificación condicionada a defensa oral presencial.',
          scores: [70, 62, 55],
        },
      },
      {
        key: 'demo3',
        status: 'revision_docente',
        content_text: `# Práctica Árbol Binario de Búsqueda\n\`\`\`python\nclass Node:\n    def __init__(self, key):\n        self.left = None\n        self.right = None\n        self.val = key\n\ndef insert(root, key):\n    if root is None:\n        return Node(key)\n    if root.val < key:\n        root.right = insert(root.right, key)\n    else:\n        root.left = insert(root.left, key)\n    return root\n\ndef inorder(root):\n    if root:\n        inorder(root.left)\n        print(root.val)\n        inorder(root.right)\n\`\`\`\nLa complejidad del árbol binario es O(log n) en caso promedio y O(n) en el peor caso cuando se insertan datos secuenciales.`,
        telemetry: {
          is_demo_seed: true,
          active_editing_seconds: 180,
          keystroke_count: 140,
          paste_events_count: 4,
          tab_switch_count: 11,
          outside_window_seconds: 420,
          total_typed_chars: 140,
          total_pasted_chars: 490,
          typed_ratio: 22,
          massive_paste_alerts: [
            {
              timestamp: nowIso,
              char_count: 410,
              snippet_preview: 'class Node: def __init__(self, key): self.left = None...',
            },
          ],
          focus_loss_count: 11,
          snapshots_count: 1,
          evolution_snapshots: [
            {
              timestamp: nowIso,
              stage_label: 'Entrega Final',
              char_count: 630,
              active_seconds: 180,
              pasted_chars: 490,
              typed_ratio: 22,
              excerpt: 'class Node: def __init__(self, key): self.left = None...',
            },
          ],
        },
        eval: {
          max_peer_similarity_pct: 91.4,
          integrity_risk: 'alto' as const,
          requires_oral_defense: true,
          telemetry_penalty_applied: true,
          ai_suggested_score: 60,
          final_score: 60,
          is_published_to_student: false,
          integrity_justification:
            'Colusión detectada (91.4% de similitud con Diego Alejandro Vega Ortiz) combinada con ratio de escritura manual de apenas 22% y 3 minutos de edición.',
          teacher_general_feedback:
            'Trabajo clonado sin casos de prueba propios. Deberás defender oralmente las 3 preguntas asignadas.',
          scores: [65, 60, 50],
        },
      },
      {
        key: 'demo4',
        status: 'revision_docente',
        content_text: `# Solución Completa de Árbol Binario de Búsqueda en Python\nUn Árbol Binario de Búsqueda (BST, por sus siglas en inglés) es una estructura de datos jerárquica fundamental en ciencias de la computación.\n\n\`\`\`python\nclass TreeNode:\n    def __init__(self, value: int):\n        self.value = value\n        self.left = None\n        self.right = None\n\nclass BinarySearchTree:\n    def __init__(self):\n        self.root = None\n\n    def insert(self, value: int) -> None:\n        if not self.root:\n            self.root = TreeNode(value)\n            return\n        current = self.root\n        while True:\n            if value < current.value:\n                if current.left is None:\n                    current.left = TreeNode(value)\n                    break\n                current = current.left\n            else:\n                if current.right is None:\n                    current.right = TreeNode(value)\n                    break\n                current = current.right\n\`\`\`\n\nEn conclusión, los árboles binarios permiten optimizar búsquedas en O(log n) frente a arreglos lineales.`,
        telemetry: {
          is_demo_seed: true,
          active_editing_seconds: 12,
          keystroke_count: 18,
          paste_events_count: 1,
          tab_switch_count: 4,
          outside_window_seconds: 95,
          total_typed_chars: 45,
          total_pasted_chars: 1120,
          typed_ratio: 4,
          massive_paste_alerts: [
            {
              timestamp: nowIso,
              char_count: 1120,
              snippet_preview:
                '# Solución Completa de Árbol Binario de Búsqueda en Python Un Árbol Binario...',
            },
          ],
          focus_loss_count: 4,
          snapshots_count: 1,
          evolution_snapshots: [
            {
              timestamp: nowIso,
              stage_label: 'Entrega Final',
              char_count: 1165,
              active_seconds: 12,
              pasted_chars: 1120,
              typed_ratio: 4,
              excerpt: '# Solución Completa de Árbol Binario de Búsqueda en Python...',
            },
          ],
        },
        eval: {
          max_peer_similarity_pct: 32.0,
          integrity_risk: 'alto' as const,
          requires_oral_defense: true,
          telemetry_penalty_applied: true,
          ai_suggested_score: 52,
          final_score: 52,
          is_published_to_student: false,
          integrity_justification:
            'Acoplamiento de Telemetría Activado: Se pegaron 1,120 caracteres de golpe con apenas 12 segundos de edición activa (4% tecleado manual). Se aplicó penalización en los criterios de proceso y la nota queda condicionada a defensa oral.',
          teacher_general_feedback:
            'Entrega insertada en 12 segundos sin evidencia de desarrollo propio ni casos con tu Número de Control. Condicionada a defensa oral.',
          scores: [65, 50, 30],
        },
      },
      {
        key: 'demo5',
        status: 'publicado',
        content_text: `# Avance de Práctica 1 - Valeria Gómez (26090105)\n\`\`\`python\nclass Nodo:\n    def __init__(self, dato):\n        self.dato = dato\n        self.izq = None\n        self.der = None\n\n# Intenté implementar la inserción recursiva pero aún no completa el recorrido in-order\ndef insertar_nodo(raiz, dato):\n    if raiz is None:\n        return Nodo(dato)\n    return raiz\n\`\`\`\nTuve dificultades para conectar los subárboles izquierdo y derecho cuando la clave es mayor a la raíz.`,
        telemetry: {
          is_demo_seed: true,
          active_editing_seconds: 1420,
          keystroke_count: 910,
          paste_events_count: 0,
          tab_switch_count: 1,
          outside_window_seconds: 20,
          total_typed_chars: 460,
          total_pasted_chars: 0,
          typed_ratio: 100,
          massive_paste_alerts: [],
          focus_loss_count: 1,
          snapshots_count: 3,
          evolution_snapshots: [
            {
              timestamp: new Date(Date.now() - 25 * 60000).toISOString(),
              stage_label: 'Inicio',
              char_count: 150,
              active_seconds: 400,
              pasted_chars: 0,
              typed_ratio: 100,
              excerpt: '# Avance de Práctica 1 - Valeria Gómez (26090105)...',
            },
            {
              timestamp: nowIso,
              stage_label: 'Entrega Final',
              char_count: 460,
              active_seconds: 1420,
              pasted_chars: 0,
              typed_ratio: 100,
              excerpt: 'def insertar_nodo(raiz, dato): if raiz is None...',
            },
          ],
        },
        eval: {
          max_peer_similarity_pct: 14.2,
          integrity_risk: 'bajo' as const,
          requires_oral_defense: false,
          telemetry_penalty_applied: false,
          ai_suggested_score: 58,
          final_score: 58,
          is_published_to_student: true,
          integrity_justification:
            'Autoría 100% genuina (23 minutos de edición activa, 0 pegados), pero la implementación del algoritmo quedó incompleta (<70). Candidata ideal para Segunda Oportunidad.',
          teacher_general_feedback:
            'Valeria, tu reflexión es honesta y tu autoría es transparente, pero falta la llamada recursiva en insertar_nodo. Te habilitaré Segunda Oportunidad para que acredites la competencia.',
          scores: [55, 55, 70],
        },
      },
    ];

    const submissionIdByKey: Record<string, string> = {};

    for (const sc of scenarios) {
      const studentUid = studentMap[sc.key];
      const { data: subRow, error: subErr } = await supabaseAdmin
        .from('submissions')
        .upsert(
          {
            assignment_id: targetAssignment.id,
            student_id: studentUid,
            status: sc.status,
            attempt_number: 1,
            allow_resubmission: false,
            content_text: sc.content_text,
            file_attachments: [],
            telemetry: sc.telemetry,
            submitted_at: nowIso,
          },
          { onConflict: 'assignment_id,student_id' }
        )
        .select('id')
        .single();

      if (subErr || !subRow) {
        throw new Error(subErr?.message || 'Error insertando entrega demo.');
      }

      submissionIdByKey[sc.key] = subRow.id;

      const critEvals = criteriaList.map((c, idx) => {
        const scScore = sc.eval.scores[idx] ?? sc.eval.ai_suggested_score;
        return {
          criterion_id: c.id,
          criterion_title: c.title,
          weight_percentage: Number(c.weight_percentage),
          score_0_to_100: scScore,
          teacher_score: scScore,
          weighted_points: Number(
            ((scScore * Number(c.weight_percentage)) / 100).toFixed(2)
          ),
          evidence_quote: sc.content_text.slice(0, 110),
          detailed_feedback: sc.eval.teacher_general_feedback,
          teacher_comment: sc.eval.teacher_general_feedback,
        };
      });

      const oralQuestions = [
        {
          question_number: 1,
          question:
            '¿Por qué en el modelo del TecNM no basta con que el promedio aritmético sea mayor a 70 si una de las 5 unidades tiene calificación de 64?',
          reference_excerpt: sc.content_text.slice(0, 120),
          why_it_verifies_authorship:
            'Verifica que el alumno comprenda la condición lógica de acreditación por unidad implementada en su ciclo.',
          expected_mastery_answer:
            'Explicar que todas las unidades deben ser >= 70 individualmente para acreditar sin ir a Segunda Oportunidad.',
          defended: sc.key === 'demo1',
          defended_successfully: sc.key === 'demo1',
        },
        {
          question_number: 2,
          question:
            '¿Qué ocurre en tu función si la lista de calificaciones recibida está vacía o contiene un número negativo?',
          reference_excerpt: 'Validación de rango 0 a 100 y división entre len(unidades)',
          why_it_verifies_authorship:
            'Evalúa dominio de casos borde y prevención de ZeroDivisionError en Python.',
          expected_mastery_answer:
            'Explicar cómo validar que la lista tenga 5 elementos y que cada valor esté entre 0 y 100.',
          defended: sc.key === 'demo1',
          defended_successfully: sc.key === 'demo1',
        },
        {
          question_number: 3,
          question:
            'Modifica tu ciclo en vivo para que, si una unidad es menor a 70, reemplace ese valor por 0.0 (NA) antes de imprimir la boleta.',
          reference_excerpt: 'Recorrido de la lista de unidades con for',
          why_it_verifies_authorship:
            'Comprueba que el alumno sabe manipular listas y condicionales en Python por sí mismo.',
          expected_mastery_answer:
            'Usar un condicional if nota < 70 dentro del ciclo para asignar 0 o etiqueta NA.',
          defended: sc.key === 'demo1',
          defended_successfully: sc.key === 'demo1',
        },
      ];

      await supabaseAdmin.from('ai_evaluations').upsert(
        {
          submission_id: subRow.id,
          max_peer_similarity_pct: sc.eval.max_peer_similarity_pct,
          integrity_risk: sc.eval.integrity_risk,
          integrity_justification: sc.eval.integrity_justification,
          stylistic_audit: {
            coherence_score: sc.eval.integrity_risk === 'bajo' ? 92 : 48,
            technical_depth:
              sc.eval.integrity_risk === 'bajo' ? 'Alta' : 'Superficial',
            requires_oral_defense: sc.eval.requires_oral_defense,
            telemetry_penalty_applied: sc.eval.telemetry_penalty_applied,
            model_used: 'gemini-3.8-flash (Escenario Demo TecNM)',
          },
          ai_suggested_score: sc.eval.ai_suggested_score,
          final_score: sc.eval.final_score,
          criterion_evaluations: critEvals,
          oral_defense_questions: oralQuestions,
          teacher_general_feedback: sc.eval.teacher_general_feedback,
          is_published_to_student: sc.eval.is_published_to_student,
          updated_at: nowIso,
        },
        { onConflict: 'submission_id' }
      );
    }

    // 4. Registrar el par de colusión bidireccional entre demo2 (Diego) y demo3 (Sebastián)
    if (submissionIdByKey.demo2 && submissionIdByKey.demo3) {
      await supabaseAdmin.from('submission_similarity_matches').upsert(
        [
          {
            assignment_id: targetAssignment.id,
            submission_a_id: submissionIdByKey.demo2,
            submission_b_id: submissionIdByKey.demo3,
            similarity_percentage: 91.4,
            flagged_for_collusion: true,
            detected_at: nowIso,
          },
          {
            assignment_id: targetAssignment.id,
            submission_a_id: submissionIdByKey.demo3,
            submission_b_id: submissionIdByKey.demo2,
            similarity_percentage: 91.4,
            flagged_for_collusion: true,
            detected_at: nowIso,
          },
        ],
        { onConflict: 'submission_a_id,submission_b_id' }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        '¡Escenario realista de 5 entregas TecNM cargado! Incluye: Autoría auténtica (95/100), par de colusión (91.4%), pegado masivo en 12s condicionado a defensa oral y alumna (<70) lista para Segunda Oportunidad.',
    });
  } catch (error) {
    console.error('[DEMO_SEED_COURSE_ERROR]:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'No se pudo procesar el escenario de demostración.',
      },
      { status: 500 }
    );
  }
}
