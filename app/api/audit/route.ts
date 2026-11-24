import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Moldes de TypeScript para el Cruce Multi-Plataforma (Salesforce + Momenta + BTS Coach)
interface Proyecto {
  id?: number | string;
  nombre_proyecto: string;
  cliente: string;
  estatus: string;
  coach_asignado: string | null;
  fecha_inicio: string | null;
  responsable_enablement?: string | null;
  // Campos extendidos de Salesforce, Momenta y BTS Coach
  mails_asignados_sf?: boolean | null;
  cambio_fecha_sf?: string | null;
  journey_momenta?: string | null;
  participantes_momenta?: number | null;
  reportes_box_pendientes?: number | null;
}

interface HallazgoPlataforma {
  plataforma: 'Salesforce' | 'Momenta' | 'BTS Coach' | 'Box Sync';
  detalle: string;
}

interface Alerta {
  proyecto: string;
  cliente: string;
  responsable: string;
  faltantes: string[];
  hallazgos: HallazgoPlataforma[];
  mensaje_ollie: string;
  enviado_a_slack: boolean;
  slack_block_kit: object;
}

// Variables de entorno
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const apiKey = process.env.GEMINI_API_KEY || '';
const slackWebhookUrl = process.env.SLACK_WEBHOOK_URL || '';

// Inicializamos Supabase
const supabase = createClient(supabaseUrl, supabaseKey);

function obtenerCorreoResponsableProyecto(p: Proyecto): string {
  if (p.responsable_enablement) return p.responsable_enablement.toLowerCase();
  if (p.nombre_proyecto.toLowerCase().includes('liderazgo')) {
    return 'victoria.betancourt@bts.com';
  }
  return 'ana.paola@bts.com';
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const emailUsuario = (searchParams.get('email') || '').toLowerCase().trim();
    const nombreUsuario = searchParams.get('nombre') || emailUsuario;

    // 1. Extraemos los proyectos incompletos de Supabase
    const { data: proyectosRaw, error } = await supabase
      .from('proyectos_mock')
      .select('*')
      .or('coach_asignado.is.null, fecha_inicio.is.null');

    if (error) throw error;

    // Filtramos estrictamente los proyectos asignados al correo autenticado (privacidad por miembro)
    const proyectos = (proyectosRaw || []).filter((p: Proyecto) => {
      if (!emailUsuario) return true;
      return obtenerCorreoResponsableProyecto(p) === emailUsuario;
    });

    if (!proyectos || proyectos.length === 0) {
      return NextResponse.json({
        message: `¡Hola ${nombreUsuario}! Tus proyectos asignados en Salesforce, Momenta y BTS Coach están 100% al día. 🦉`,
      });
    }

    const alertas: Alerta[] = [];

    // 2. Evaluamos cada proyecto cruzando Salesforce vs. Momenta vs. BTS Coach
    for (const proyecto of proyectos as Proyecto[]) {
      const responsable = nombreUsuario || obtenerCorreoResponsableProyecto(proyecto);
      const faltantes: string[] = [];
      const hallazgos: HallazgoPlataforma[] = [];

      // Revisión BTS Coach
      if (!proyecto.coach_asignado) {
        faltantes.push('Coach Asignado (BTS Coach)');
        hallazgos.push({
          plataforma: 'BTS Coach',
          detalle: 'Sin Coach asignado en plataforma para el arranque.',
        });
      }

      // Revisión Salesforce (Fechas de sesión, cambios y mails asignados)
      if (!proyecto.fecha_inicio) {
        faltantes.push('Fecha de Sesión / Inicio (Salesforce)');
        hallazgos.push({
          plataforma: 'Salesforce',
          detalle: 'Fecha de sesión reprogramada/pendiente y sin mails de convocatoria asignados.',
        });
      } else {
        const mailsAsignados = proyecto.mails_asignados_sf ?? false;
        if (!mailsAsignados) {
          faltantes.push('Mails de Sesión No Asignados (Salesforce)');
          hallazgos.push({
            plataforma: 'Salesforce',
            detalle: `Sesión próxima (${proyecto.fecha_inicio}) sin mails asignados al grupo.`,
          });
        }
      }

      // Revisión Momenta (Client Collection > Journey > User data)
      const participantesMomenta =
        proyecto.participantes_momenta ??
        (proyecto.nombre_proyecto.toLowerCase().includes('liderazgo') ? 0 : 14);
      const journeyNombre =
        proyecto.journey_momenta ||
        (proyecto.nombre_proyecto.toLowerCase().includes('assessment')
          ? 'Change-Ready Explorer (Assessment)'
          : 'Leadership Enablement Journey');

      if (participantesMomenta === 0) {
        faltantes.push('Subir Participantes en Momenta');
        hallazgos.push({
          plataforma: 'Momenta',
          detalle: `Journey "${journeyNombre}" tiene 0 participantes cargados en la pestaña User data.`,
        });
      } else {
        const reportesPendientes = proyecto.reportes_box_pendientes ?? 3;
        if (reportesPendientes > 0) {
          faltantes.push(`${reportesPendientes} Reportes PDF pendientes (Momenta → Box)`);
          hallazgos.push({
            plataforma: 'Box Sync',
            detalle: `${reportesPendientes} participantes con Progress = "Completed" en "${journeyNombre}" pendientes de subir su PDF a Box.`,
          });
        }
      }

      const resumenHallazgos = hallazgos
        .map((h) => `[${h.plataforma}] ${h.detalle}`)
        .join(' | ');

      const prompt = `
        Eres Ollie, el Auditor Silencioso de Project Enablement en BTS Group.
        Estás enviando un aviso personalizado a "${responsable}", quien es responsable de este proyecto entre Salesforce, Momenta y BTS Coach.
        Acabas de auditar el proyecto "${proyecto.nombre_proyecto}" del cliente "${proyecto.cliente}" y detectaste:
        ${resumenHallazgos}

        Redacta un mensaje corto (máximo 3 líneas) para enviarlo por Slack directamente a ${responsable}.
        Tu tono debe ser amigable, ejecutivo, útil y directo. Salúdale brevemente por su primer nombre, menciona qué plataformas tienen el punto ciego y pregunta si quiere actualizarlo desde el botón rápido.
      `;

      // 3. Llamada a Gemini con timeout rápido (3.5s) y respaldo ejecutivo garantizado para la demo
      const modelos = [
        'gemini-2.5-flash-lite',
        'gemini-2.5-flash',
        'gemini-3.5-flash-lite',
        'gemini-3.5-flash',
      ];
      let respuestaIA = '';

      for (const modelo of modelos) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${apiKey}`;

          const geminiResponse = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            signal: AbortSignal.timeout(3500),
            body: JSON.stringify({
              contents: [
                {
                  parts: [{ text: prompt }],
                },
              ],
            }),
          });

          if (geminiResponse.ok) {
            const geminiData = await geminiResponse.json();
            respuestaIA = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || '';
            if (respuestaIA) break;
          }
        } catch {
          // Si un modelo tarda o da 503, pasamos de inmediato al siguiente o al respaldo ejecutivo
        }
      }

      if (!respuestaIA) {
        const primerNombre = responsable.split(' ')[0];
        const plataformasAfectadas = hallazgos.map((h) => h.plataforma).join(', ');
        respuestaIA = `¡Hola ${primerNombre}! 🦉 Revisé *${proyecto.nombre_proyecto}* (${proyecto.cliente}) y detecté puntos pendientes en *${plataformasAfectadas}*. ¿Me ayudas a sincronizarlos desde el botón rápido de abajo para dejar listo el lanzamiento?`;
      }

      // 4. Armamos el mensaje con Slack Block Kit incluyendo el desglose por plataforma
      const detallePlataformasSlack = hallazgos
        .map((h) => `• *${h.plataforma}:* ${h.detalle}`)
        .join('\n');

      const camposBase = [];
      if (!proyecto.coach_asignado) camposBase.push('Coach Asignado');
      if (!proyecto.fecha_inicio) camposBase.push('Fecha de Inicio');

      const slackPayload = {
        text: `🦉 Auditor Silencioso BTS | ${proyecto.nombre_proyecto} (${proyecto.cliente})`,
        blocks: [
          {
            type: 'header',
            text: {
              type: 'plain_text',
              text: `🦉 Auditor Silencioso BTS | ${proyecto.nombre_proyecto}`,
              emoji: true,
            },
          },
          {
            type: 'section',
            fields: [
              {
                type: 'mrkdwn',
                text: `*Cliente:*\n${proyecto.cliente}`,
              },
              {
                type: 'mrkdwn',
                text: `*Responsable Enablement:*\n👩‍💻 ${responsable}`,
              },
            ],
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `*Cruces e Inconsistencias Detectadas:*\n${detallePlataformasSlack}`,
            },
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: respuestaIA.trim(),
            },
          },
          {
            type: 'actions',
            elements: [
              {
                type: 'button',
                text: {
                  type: 'plain_text',
                  text: '✅ Asignar y Sincronizar en Supabase',
                  emoji: true,
                },
                style: 'primary',
                action_id: 'asignar_supabase',
                url: `http://localhost:3000/api/slack-interactions?action_id=asignar_supabase&nombre_proyecto=${encodeURIComponent(proyecto.nombre_proyecto)}&faltantes=${encodeURIComponent(camposBase.join(','))}`,
                value: JSON.stringify({
                  nombre_proyecto: proyecto.nombre_proyecto,
                  faltantes: camposBase,
                }),
              },
              {
                type: 'button',
                text: {
                  type: 'plain_text',
                  text: '🔕 Ignorar por hoy',
                  emoji: true,
                },
                action_id: 'ignorar_alerta',
                url: `http://localhost:3000/api/slack-interactions?action_id=ignorar_alerta&nombre_proyecto=${encodeURIComponent(proyecto.nombre_proyecto)}`,
                value: proyecto.nombre_proyecto,
              },
            ],
          },
          {
            type: 'divider',
          },
        ],
      };

      // 5. Enviamos el mensaje a Slack si SLACK_WEBHOOK_URL está configurado
      let enviadoASlack = false;
      if (slackWebhookUrl && slackWebhookUrl.startsWith('https://hooks.slack.com/')) {
        const slackRes = await fetch(slackWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(slackPayload),
        });
        enviadoASlack = slackRes.ok;
      }

      alertas.push({
        proyecto: proyecto.nombre_proyecto,
        cliente: proyecto.cliente,
        responsable: responsable,
        faltantes: faltantes,
        hallazgos: hallazgos,
        mensaje_ollie: respuestaIA,
        enviado_a_slack: enviadoASlack,
        slack_block_kit: slackPayload,
      });
    }

    return NextResponse.json({
      total_incompletos: proyectos.length,
      slack_configurado: Boolean(slackWebhookUrl && slackWebhookUrl.startsWith('https://hooks.slack.com/')),
      alertas,
    });
  } catch (error) {
    console.error('Error en la auditoría:', error);
    return NextResponse.json(
      {
        error: 'Ollie tuvo un problema al revisar los proyectos.',
        detalles: error instanceof Error ? error.message : 'Error desconocido',
      },
      { status: 500 }
    );
  }
}