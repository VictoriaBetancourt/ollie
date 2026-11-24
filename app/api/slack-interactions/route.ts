import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const slackWebhookUrl = process.env.SLACK_WEBHOOK_URL || '';
const supabase = createClient(supabaseUrl, supabaseKey);

async function notificarEnSlack(texto: string) {
  if (slackWebhookUrl && slackWebhookUrl.startsWith('https://hooks.slack.com/')) {
    try {
      await fetch(slackWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: texto }),
      });
    } catch (e) {
      console.error('No se pudo enviar confirmación a Slack:', e);
    }
  }
}

// 1. Cuando haces clic en el botón directamente dentro de la app de Slack (GET)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const actionId = searchParams.get('action_id') || '';
    const nombreProyecto = searchParams.get('nombre_proyecto') || '';
    const faltantesRaw = searchParams.get('faltantes') || '';
    const faltantes = faltantesRaw ? faltantesRaw.split(',') : [];
    const confirm = searchParams.get('confirm') === 'true';
    const coachElegido = searchParams.get('coach_asignado') || 'Sofía Martínez (Senior Coach BTS)';
    const fechaElegida = searchParams.get('fecha_inicio') || new Date().toISOString().split('T')[0];

    const faltaCoach = faltantes.some((f) => f.toLowerCase().includes('coach'));
    const faltaFecha = faltantes.some((f) => f.toLowerCase().includes('fecha'));

    // Si hizo clic en "Asignar" desde Slack y aún no ha elegido el Coach/Fecha, mostramos el selector rápido de BTS
    if (actionId === 'asignar_supabase' && nombreProyecto && !confirm) {
      const formHtml = `
        <!DOCTYPE html>
        <html lang="es">
          <head>
            <meta charset="utf-8" />
            <title>Ollie BTS | Asignar en Supabase</title>
            <style>
              body {
                margin: 0;
                min-height: 100vh;
                display: flex;
                align-items: center;
                justify-content: center;
                background: #090d16;
                color: #f8fafc;
                font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
              }
              .card {
                background: linear-gradient(160deg, #1f1424 0%, #111728 100%);
                border: 1px solid rgba(110, 37, 100, 0.55);
                border-radius: 22px;
                padding: 32px;
                width: 100%;
                max-width: 440px;
                box-shadow: 0 24px 48px rgba(0,0,0,0.65);
              }
              .badge {
                display: inline-block;
                background: rgba(91, 31, 86, 0.35);
                border: 1px solid rgba(232, 121, 249, 0.4);
                color: #f5d0fe;
                font-size: 11px;
                font-weight: 700;
                padding: 4px 10px;
                border-radius: 999px;
                margin-bottom: 12px;
                text-transform: uppercase;
                letter-spacing: 0.05em;
              }
              h1 { font-size: 19px; margin: 0 0 8px; color: #ffffff; }
              p { font-size: 13px; line-height: 1.5; color: #cbd5e1; margin-bottom: 20px; }
              label { display: block; font-size: 12px; font-weight: 600; color: #f0abfc; margin-bottom: 6px; text-align: left; }
              select, input[type="date"] {
                width: 100%;
                box-sizing: border-box;
                background: #090d16;
                border: 1px solid rgba(110, 37, 100, 0.5);
                color: #ffffff;
                padding: 11px 12px;
                border-radius: 12px;
                font-size: 13px;
                margin-bottom: 18px;
              }
              button {
                width: 100%;
                background: linear-gradient(90deg, #6E2564 0%, #862E78 100%);
                color: #ffffff;
                border: none;
                font-weight: 700;
                font-size: 13px;
                padding: 12px 20px;
                border-radius: 12px;
                cursor: pointer;
                box-shadow: 0 8px 20px rgba(91, 31, 86, 0.4);
              }
              button:hover { opacity: 0.95; }
            </style>
          </head>
          <body>
            <div class="card">
              <span class="badge">🦉 Ollie • BTS Action Form</span>
              <h1>Actualizar "${nombreProyecto}"</h1>
              <p>Selecciona el dato operativo para sincronizarlo en <strong>Supabase</strong> y notificar al equipo en <strong>Slack</strong>:</p>
              <form method="GET" action="/api/slack-interactions">
                <input type="hidden" name="action_id" value="asignar_supabase" />
                <input type="hidden" name="nombre_proyecto" value="${nombreProyecto}" />
                <input type="hidden" name="faltantes" value="${faltantesRaw}" />
                <input type="hidden" name="confirm" value="true" />
                ${
                  faltaCoach
                    ? `
                  <label>Coach de BTS a asignar:</label>
                  <select name="coach_asignado">
                    <option value="Sofía Martínez (Senior Coach BTS)">Sofía Martínez (Senior Coach BTS)</option>
                    <option value="Alejandro Torres (Executive Coach)">Alejandro Torres (Executive Coach)</option>
                    <option value="Valeria Gómez (Leadership Coach)">Valeria Gómez (Leadership Coach)</option>
                    <option value="Carlos Rivera (Master Coach BTS)">Carlos Rivera (Master Coach BTS)</option>
                  </select>
                `
                    : ''
                }
                ${
                  faltaFecha
                    ? `
                  <label>Fecha de Sesión / Inicio (Salesforce):</label>
                  <input type="date" name="fecha_inicio" value="${fechaElegida}" required />
                `
                    : ''
                }
                <button type="submit">✅ Confirmar y Guardar en Supabase ➔</button>
              </form>
            </div>
          </body>
        </html>
      `;
      return new NextResponse(formHtml, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    let mensajeResultado = '';

    if (actionId === 'ignorar_alerta' && nombreProyecto) {
      mensajeResultado = `🦉 Entendido. Ollie ignorará por hoy la alerta del proyecto "${nombreProyecto}".`;
      await notificarEnSlack(`🔕 *Alerta pospuesta:* Ollie ignorará por hoy el proyecto *${nombreProyecto}*.`);
    } else if (actionId === 'asignar_supabase' && nombreProyecto) {
      const camposActualizar: Record<string, string> = {};
      const detalleConfirmacion: string[] = [];

      if (faltaCoach) {
        camposActualizar.coach_asignado = coachElegido;
        detalleConfirmacion.push(`Coach: *${coachElegido}*`);
      }
      if (faltaFecha) {
        camposActualizar.fecha_inicio = fechaElegida;
        detalleConfirmacion.push(`Fecha de Sesión: *${fechaElegida}*`);
      }

      const { data: updatedRows, error } = await supabase
        .from('proyectos_mock')
        .update(camposActualizar)
        .eq('nombre_proyecto', nombreProyecto)
        .select();

      if (error) throw error;

      if (!updatedRows || updatedRows.length === 0) {
        mensajeResultado = `⚠️ Acción recibida para "${nombreProyecto}", pero Supabase no modificó la fila (verifica permisos UPDATE en proyectos_mock).`;
      } else {
        mensajeResultado = `✅ ¡Listo! Ollie guardó en Supabase para "${nombreProyecto}": ${detalleConfirmacion.join(' | ').replace(/\*/g, '')}.`;
      }

      await notificarEnSlack(
        `✅ *¡Sincronizado desde Slack!* Proyecto *${nombreProyecto}* actualizado en Supabase → ${detalleConfirmacion.join(' • ')}. ¡Gracias equipo! 🦉`
      );
    } else {
      mensajeResultado = 'Acción no reconocida.';
    }

    // Respondemos con una tarjeta visual con colores Guinda corporativos de BTS
    const html = `
      <!DOCTYPE html>
      <html lang="es">
        <head>
          <meta charset="utf-8" />
          <title>Ollie BTS | Acción desde Slack</title>
          <style>
            body {
              margin: 0;
              min-height: 100vh;
              display: flex;
              align-items: center;
              justify-content: center;
              background: #090d16;
              color: #f8fafc;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            }
            .card {
              background: linear-gradient(160deg, #1f1424 0%, #111728 100%);
              border: 1px solid rgba(110, 37, 100, 0.55);
              border-radius: 20px;
              padding: 32px;
              max-width: 440px;
              text-align: center;
              box-shadow: 0 20px 40px rgba(0,0,0,0.6);
            }
            .owl { font-size: 48px; margin-bottom: 12px; }
            h1 { font-size: 18px; margin: 0 0 12px; color: #ffffff; }
            p { font-size: 14px; line-height: 1.5; color: #cbd5e1; margin-bottom: 24px; }
            a {
              display: inline-block;
              background: linear-gradient(90deg, #6E2564 0%, #862E78 100%);
              color: #ffffff;
              font-weight: 700;
              font-size: 13px;
              padding: 11px 22px;
              border-radius: 12px;
              text-decoration: none;
            }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="owl">🦉</div>
            <h1>Acción sincronizada en BTS</h1>
            <p>${mensajeResultado}</p>
            <a href="http://localhost:3000">Volver al Centro de Control de Ollie ➔</a>
          </div>
        </body>
      </html>
    `;

    return new NextResponse(html, {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  } catch (error) {
    console.error('Error en GET /api/slack-interactions:', error);
    return NextResponse.json(
      { error: 'Error al actualizar desde Slack', detalles: error instanceof Error ? error.message : '' },
      { status: 500 }
    );
  }
}

// 2. Cuando haces clic desde el Dashboard o vía webhook POST
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get('content-type') || '';
    let actionId = '';
    let nombreProyecto = '';
    let faltantes: string[] = [];
    let coachAsignado = 'Coach Asignado vía Slack';
    let fechaInicio = new Date().toISOString().split('T')[0];

    if (contentType.includes('application/x-www-form-urlencoded')) {
      const formData = await req.formData();
      const rawPayload = formData.get('payload');
      if (typeof rawPayload === 'string') {
        const payload = JSON.parse(rawPayload);
        const action = payload.actions?.[0];
        actionId = action?.action_id || '';

        if (actionId === 'asignar_supabase' && action?.value) {
          const parsed = JSON.parse(action.value);
          nombreProyecto = parsed.nombre_proyecto;
          faltantes = parsed.faltantes || [];
        } else {
          nombreProyecto = action?.value || '';
        }
      }
    } else {
      const body = await req.json();
      actionId = body.action_id || 'asignar_supabase';
      nombreProyecto = body.nombre_proyecto || '';
      faltantes = body.faltantes || [];
      if (body.coach_asignado) coachAsignado = body.coach_asignado;
      if (body.fecha_inicio) fechaInicio = body.fecha_inicio;
    }

    if (actionId === 'ignorar_alerta') {
      await notificarEnSlack(`🔕 *Alerta pospuesta:* Ollie ignorará por hoy el proyecto *${nombreProyecto}*.`);
      return NextResponse.json({
        ok: true,
        text: `🦉 Entendido. Ollie ignorará por hoy la alerta de "${nombreProyecto}".`,
      });
    }

    if (actionId === 'reset_demo') {
      await supabase
        .from('proyectos_mock')
        .update({ coach_asignado: null })
        .eq('nombre_proyecto', 'Programa de Liderazgo');

      await supabase
        .from('proyectos_mock')
        .update({ fecha_inicio: null })
        .eq('nombre_proyecto', 'Assessment de Talento');

      return NextResponse.json({
        ok: true,
        text: '🔄 Datos de prueba restaurados en Supabase (Salesforce + Momenta + BTS Coach listos para auditar).',
      });
    }

    if (actionId === 'asignar_supabase' && nombreProyecto) {
      const camposActualizar: Record<string, string> = {};
      if (faltantes.some((f) => f.toLowerCase().includes('coach'))) {
        camposActualizar.coach_asignado = coachAsignado;
      }
      if (faltantes.some((f) => f.toLowerCase().includes('fecha'))) {
        camposActualizar.fecha_inicio = fechaInicio;
      }

      const { data, error } = await supabase
        .from('proyectos_mock')
        .update(camposActualizar)
        .eq('nombre_proyecto', nombreProyecto)
        .select();

      if (error) throw error;

      await notificarEnSlack(
        `✅ *¡Sincronizado en Supabase!* El proyecto *${nombreProyecto}* ya fue actualizado por el equipo. 🦉`
      );

      return NextResponse.json({
        ok: true,
        text: `✅ ¡Listo! Ollie sincronizó "${nombreProyecto}" en Supabase (${Object.keys(camposActualizar).join(', ')}).`,
        actualizado: data,
      });
    }

    return NextResponse.json({ error: 'Acción o proyecto no especificado.' }, { status: 400 });
  } catch (error) {
    console.error('Error en /api/slack-interactions:', error);
    return NextResponse.json(
      {
        error: 'Error al procesar la interacción de Slack.',
        detalles: error instanceof Error ? error.message : 'Error desconocido',
      },
      { status: 500 }
    );
  }
}
