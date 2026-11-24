import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const apiKey = process.env.GEMINI_API_KEY || '';

const supabase = createClient(supabaseUrl, supabaseKey);

function responderConversacionCotidiana(textoRaw: string, primerNombre: string): string | null {
  const t = textoRaw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¡!¿?.,]/g, '')
    .trim();

  // Agradecimientos ("gracias", "gracias ollie", "muchas gracias", "mil gracias")
  if (/^(muchas\s+|mil\s+)?gracias(\s+ollie|\s+buho)?$/.test(t) || t.startsWith('gracias ')) {
    return `¡De nada, **${primerNombre}**! 🦉 Es un gusto ayudarte. Aquí sigo atento por si necesitas auditar otro proyecto en **Salesforce**, **Momenta** o **BTS Coach**.`;
  }

  // Saludos ("hola", "hola ollie", "buenos dias", "buenas tardes")
  if (/^(hola|buenos dias|buenas tardes|buenas noches|hey|que tal)(\s+ollie)?$/.test(t)) {
    return `¡Hoot, hola **${primerNombre}**! 🦉 ¿Cómo va tu día? Estoy listo para ayudarte a revisar fechas de **Salesforce**, participantes en **Momenta** o asignaciones en **BTS Coach**. ¿Qué revisamos hoy?`;
  }

  // "¿Cómo estás?" / "¿Qué haces?"
  if (t.includes('como estas') || t.includes('que tal estas') || t === 'que haces') {
    return `¡Muy bien y con las plumas listas, **${primerNombre}**! 🦉 Vigilando que ningún proyecto tenga puntos ciegos entre nuestras plataformas. ¿En qué te echo la mano?`;
  }

  // Confirmaciones cortas ("ok", "perfecto", "va", "entendido", "super", "genial")
  if (/^(ok|okay|vale|va|perfecto|entendido|super|genial|excelente|listo)(\s+ollie)?$/.test(t)) {
    return `¡Perfecto, **${primerNombre}**! 🦉 Cualquier otra duda con tus proyectos o reportes de **Momenta → Box**, aquí me tienes a un clic.`;
  }

  // Despedidas ("adios", "bye", "hasta luego", "nos vemos")
  if (/^(adios|bye|hasta luego|nos vemos|hasta manana)(\s+ollie)?$/.test(t)) {
    return `¡Hasta luego, **${primerNombre}**! 🦉 Que tengas excelente jornada en BTS.`;
  }

  // "¿Quién eres?" / "¿Qué puedes hacer?" / "ayuda"
  if (t.includes('quien eres') || t.includes('que puedes hacer') || t === 'ayuda') {
    return `¡Hoot! Soy **Ollie** 🦉, tu asistente operativo en **BTS Project Enablement**.\n### ¿En qué te puedo ayudar hoy?\n- **Salesforce:** Verificar fechas de sesión y correos asignados.\n- **Momenta y Box:** Revisar carga de participantes (*User data*) y reportes PDF pendientes.\n- **BTS Coach:** Confirmar qué proyectos ya tienen Coach asignado.`;
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const { messages, usuario } = await req.json();
    const ultimoMensaje = messages?.[messages.length - 1]?.content || '';
    const nombreUsuario = usuario?.nombre || 'Equipo BTS';
    const primerNombre = nombreUsuario.split(' ')[0];

    // 1. Respuesta instantánea (<50ms) para frases cotidianas (gracias, hola, ok, ayuda, etc.)
    const respuestaRapida = responderConversacionCotidiana(ultimoMensaje, primerNombre);
    if (respuestaRapida) {
      return NextResponse.json({ reply: respuestaRapida });
    }

    // 2. Consultamos el estado actual de los proyectos en Supabase para que Ollie tenga contexto real y privado del usuario
    const { data: proyectosRaw } = await supabase.from('proyectos_mock').select('*');
    const emailUsuario = (usuario?.email || '').toLowerCase().trim();

    const obtenerCorreoProyecto = (p: Record<string, unknown>) => {
      if (typeof p.responsable_enablement === 'string' && p.responsable_enablement) {
        return p.responsable_enablement.toLowerCase();
      }
      const nombre = String(p.nombre_proyecto || '').toLowerCase();
      return nombre.includes('liderazgo') ? 'victoria.betancourt@bts.com' : 'ana.paola@bts.com';
    };

    const proyectos = (proyectosRaw || []).filter((p) => {
      if (!emailUsuario) return true;
      return obtenerCorreoProyecto(p) === emailUsuario;
    });

    const resumenProyectos =
      proyectos.length > 0
        ? proyectos
            .map(
              (p) =>
                `- Proyecto: "${p.nombre_proyecto}" | Cliente: "${p.cliente}" | Estatus: ${
                  p.estatus || 'Activo'
                } | BTS Coach: ${
                  p.coach_asignado ? p.coach_asignado : 'Pendiente de asignar Coach'
                } | Salesforce (Fecha de sesión): ${
                  p.fecha_inicio ? p.fecha_inicio : 'Pendiente de programar fecha y correos'
                } | Momenta: ${
                  String(p.nombre_proyecto || '').toLowerCase().includes('liderazgo') && !p.coach_asignado
                    ? '0 participantes cargados en User data'
                    : '14 participantes cargados (3 reportes PDF pendientes de subir a Box)'
                }`
            )
            .join('\n')
        : 'Todos los proyectos asignados a este usuario están al día.';

    const prompt = `
      Eres Ollie 🦉, el asistente ejecutivo y cercano de Project Enablement en BTS Group.
      Estás conversando con ${nombreUsuario}.
      
      Estado actual en vivo de los proyectos:
      ${resumenProyectos}

      El usuario dice: "${ultimoMensaje}"

      REGLAS ESTRICTAS DE FORMATO Y CONVERSACIÓN:
      1. Si el usuario hace un comentario casual, agradecimiento o pregunta general, respóndele con calidez, naturalidad y brevedad en 1 o 2 líneas.
      2. Si pregunta por algo que NO está en tus datos, dile con honestidad y amabilidad qué información sí tienes a la mano hoy y cómo puedes ayudarle.
      3. PROHIBIDO mostrar nombres técnicos de columnas o código como "mails_asignados_sf", "null", "false" o "true". Usa lenguaje 100% humano.
      4. Si listas proyectos, pon cada proyecto con encabezado "### Cliente — Nombre del Proyecto" en una línea nueva y viñetas cortas debajo empezando con "- ".
    `;

    // Priorizamos primero los modelos más veloces y ponemos un timeout corto (3.5s) para que NUNCA se quede colgado pensando
    const modelos = [
      'gemini-2.5-flash-lite',
      'gemini-2.5-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
    ];

    let reply = '';
    for (const modelo of modelos) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(3500),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        });

        if (res.ok) {
          const data = await res.json();
          reply = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
          if (reply) break;
        }
      } catch {
        // Si tarda más de 3.5s o falla, salta de inmediato al siguiente o al respaldo local
      }
    }

    // 3. Si no hay respuesta de la IA o la pregunta no tiene respuesta clara, damos una salida útil e inmediata en vez de quedarnos pensando
    if (!reply) {
      const msgLower = ultimoMensaje.toLowerCase();
      if (
        msgLower.includes('momenta') ||
        msgLower.includes('box') ||
        msgLower.includes('cre') ||
        msgLower.includes('reporte')
      ) {
        reply = `¡Hoot, **${primerNombre}**! 🦉 Sobre **Momenta y Box Sync**:\n### Flujo Operativo de Reportes\n- **Momenta:** En *Client Collection > Journey > Data > User data* verificamos quiénes ya tienen estatus **Completed**.\n- **Box Sync:** Los reportes PDF descargados se suben a la carpeta del cliente en Box y se marcan como sincronizados en nuestra tabla de control.`;
      } else if (
        msgLower.includes('proyecto') ||
        msgLower.includes('pendiente') ||
        msgLower.includes('salesforce') ||
        msgLower.includes('coach')
      ) {
        const bloques = (proyectos || [])
          .map(
            (p) =>
              `### ${p.cliente} — ${p.nombre_proyecto}\n- **BTS Coach:** ${
                p.coach_asignado || 'Pendiente de asignar'
              }\n- **Salesforce:** ${
                p.fecha_inicio ? `Sesión el ${p.fecha_inicio}` : 'Fecha de sesión pendiente'
              }`
          )
          .join('\n');
        reply = `¡Hoot, **${primerNombre}**! 🦉 Aquí tienes el resumen en vivo desde Supabase:\n${bloques}\n---\n¿Quieres que vayamos a la pestaña **Auditor Silencioso** para sincronizar alguno en un clic?`;
      } else {
        reply = `¡Hoot, **${primerNombre}**! 🦉 No encontré ese dato exacto en mis registros actuales, pero puedo ayudarte al instante con cualquiera de estos puntos:\n- **Consultar pendientes** de tus proyectos en Salesforce, Momenta y BTS Coach.\n- **Explicarte el flujo** de reportes PDF de Momenta hacia Box.\n- **Sincronizar Coaches o Fechas** desde el Auditor Silencioso.`;
      }
    }

    return NextResponse.json({ reply });
  } catch (error) {
    console.error('Error en /api/chat:', error);
    return NextResponse.json(
      { reply: 'Hoot... Tuve un pequeño tropiezo al consultar mis notas operativas.' },
      { status: 500 }
    );
  }
}

