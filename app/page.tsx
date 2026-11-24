'use client';

import { useEffect, useState } from 'react';
import Ollie3D, { OllieAvatar } from '@/components/Ollie3D';

type Message = {
  role: 'user' | 'assistant';
  content: string;
};

type HallazgoPlataforma = {
  plataforma: 'Salesforce' | 'Momenta' | 'BTS Coach' | 'Box Sync';
  detalle: string;
};

type AlertaAudit = {
  proyecto: string;
  cliente: string;
  responsable?: string;
  faltantes: string[];
  hallazgos?: HallazgoPlataforma[];
  mensaje_ollie: string;
  enviado_a_slack: boolean;
};

type ProyectoRow = {
  id?: number | string;
  nombre_proyecto: string;
  cliente: string;
  estatus: string;
  coach_asignado: string | null;
  fecha_inicio: string | null;
  responsable_enablement?: string | null;
  mails_asignados_sf?: boolean | null;
  journey_momenta?: string | null;
  participantes_momenta?: number | null;
  reportes_box_pendientes?: number | null;
};

type CuentaEquipoBTS = {
  email: string;
  nombre: string;
  rol: string;
  pin: string;
};

const CUENTAS_EQUIPO_BTS: CuentaEquipoBTS[] = [
  {
    email: 'victoria.betancourt@bts.com',
    nombre: 'Victoria Betancourt',
    rol: 'Project Enablement Specialist',
    pin: '1234',
  },
  {
    email: 'ana.paola@bts.com',
    nombre: 'Ana Paola',
    rol: 'Project Enablement Coordinator',
    pin: '5678',
  },
  {
    email: 'diego.morales@bts.com',
    nombre: 'Diego Morales',
    rol: 'Project Enablement Specialist',
    pin: '9012',
  },
];

const LISTA_COACHES_BTS = [
  'Sofía Martínez (Senior Coach BTS)',
  'Alejandro Torres (Executive Coach)',
  'Valeria Gómez (Leadership Coach)',
  'Carlos Rivera (Master Coach BTS)',
];

export default function Home() {
  const [activeTab, setActiveTab] = useState<'audit' | 'chat' | 'automation' | 'nido'>('audit');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [ollieState, setOllieState] = useState<'idle' | 'thinking' | 'success'>('idle');
  const [easterEggText, setEasterEggText] = useState<string | null>(null);

  // Autenticación privada por Correo Corporativo (@bts.com) + PIN de 4 dígitos
  const [usuarioAutenticado, setUsuarioAutenticado] = useState<CuentaEquipoBTS | null>(null);
  const [loginEmail, setLoginEmail] = useState('victoria.betancourt@bts.com');
  const [loginPin, setLoginPin] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Despertador Automático Personal (Opt-In: SOLO se activa si la persona lo enciende en su sesión autenticada)
  const [despertadorPorUsuario, setDespertadorPorUsuario] = useState<
    Record<string, { activo: boolean; dias: string; hora: string }>
  >({
    'victoria.betancourt@bts.com': { activo: false, dias: 'Martes y Jueves', hora: '09:00 AM' },
    'ana.paola@bts.com': { activo: false, dias: 'Lunes y Jueves', hora: '08:30 AM' },
    'diego.morales@bts.com': { activo: false, dias: 'Martes y Viernes', hora: '09:00 AM' },
  });

  // Estados para el Auditor Silencioso (Radar Multi-Plataforma)
  const [auditLoading, setAuditLoading] = useState(false);
  const [alertas, setAlertas] = useState<AlertaAudit[]>([]);
  const [auditMessage, setAuditMessage] = useState<string | null>(null);
  const [slackConfigured, setSlackConfigured] = useState(false);
  const [actionStatus, setActionStatus] = useState<Record<string, string>>({});
  const [selectedCoach, setSelectedCoach] = useState<Record<string, string>>({});
  const [selectedDate, setSelectedDate] = useState<Record<string, string>>({});
  const [proyectosEnVivo, setProyectosEnVivo] = useState<ProyectoRow[]>([]);
  const [loadingTabla, setLoadingTabla] = useState(false);

  // Asignación fija e inmutable de cada proyecto a su correo responsable (no editable en tabla)
  const obtenerCorreoResponsable = (p: ProyectoRow) => {
    if (p.responsable_enablement && p.responsable_enablement.includes('@')) {
      return p.responsable_enablement.toLowerCase().trim();
    }
    return p.nombre_proyecto.toLowerCase().includes('liderazgo')
      ? 'victoria.betancourt@bts.com'
      : 'ana.paola@bts.com';
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const emailLimpio = loginEmail.toLowerCase().trim();
    const cuenta = CUENTAS_EQUIPO_BTS.find(
      (c) => c.email.toLowerCase() === emailLimpio && c.pin === loginPin.trim()
    );
    if (!cuenta) {
      setLoginError('Correo corporativo o PIN incorrecto. Verifica tus credenciales de BTS.');
      return;
    }
    setLoginError(null);
    setUsuarioAutenticado(cuenta);
    setAlertas([]);
    setAuditMessage(null);
  };

  const handleLogout = () => {
    setUsuarioAutenticado(null);
    setLoginPin('');
    setLoginError(null);
    setAlertas([]);
    setAuditMessage(null);
  };

  // Estados para el Generador Masivo de QRs para ACT (Varios links + Plantilla Excel/CSV -> Word / PDF)
  const [qrBulkInput, setQrBulkInput] = useState(
    'https://mybts.my.site.com/ActBTS/actbts-actions?projcode=a0gPP000005BpvaYAC'
  );
  const [qrItems, setQrItems] = useState<
    Array<{ id: string; url: string; label: string; qrImageUrl: string; dataUri?: string }>
  >([]);
  const [qrGenerating, setQrGenerating] = useState(false);

  const fetchProyectosEnVivo = async () => {
    setLoadingTabla(true);
    try {
      const res = await fetch('/api/projects');
      const data = await res.json();
      if (data.proyectos) {
        setProyectosEnVivo(data.proyectos);
      }
    } catch (e) {
      console.error('Error cargando tabla en vivo:', e);
    } finally {
      setLoadingTabla(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/projects')
      .then((res) => res.json())
      .then((data) => {
        if (active && data.proyectos) {
          setProyectosEnVivo(data.proyectos);
        }
      })
      .catch((e) => console.error('Error cargando tabla en vivo:', e));
    return () => {
      active = false;
    };
  }, []);

  const runAudit = async () => {
    if (!usuarioAutenticado) return;
    setAuditLoading(true);
    setAuditMessage(null);
    setActionStatus({});
    setOllieState('thinking');

    try {
      const urlParams = new URLSearchParams({
        email: usuarioAutenticado.email,
        nombre: usuarioAutenticado.nombre,
      });

      const res = await fetch(`/api/audit?${urlParams.toString()}`);
      const data = await res.json();

      if (data.error) {
        setAuditMessage(`⚠️ ${data.error}: ${data.detalles || ''}`);
        setOllieState('idle');
      } else if (data.alertas && data.alertas.length > 0) {
        setAlertas(data.alertas);
        setSlackConfigured(Boolean(data.slack_configurado));
        setOllieState('success');
        setTimeout(() => setOllieState('idle'), 3500);
      } else {
        setAlertas([]);
        setAuditMessage(
          data.message ||
            'Todos los proyectos en Salesforce, Momenta y BTS Coach están al día. ¡Ollie descansa hoy! 🦉'
        );
        setOllieState('success');
        setTimeout(() => setOllieState('idle'), 3500);
      }
    } catch (err) {
      console.error(err);
      setAuditMessage('Hoot... Hubo un error al ejecutar la auditoría.');
      setOllieState('idle');
    } finally {
      setAuditLoading(false);
      fetchProyectosEnVivo();
    }
  };

  const handleSlackAction = async (
    actionId: 'asignar_supabase' | 'ignorar_alerta' | 'reset_demo',
    alerta?: AlertaAudit
  ) => {
    setOllieState('thinking');
    try {
      const coachElegido = alerta
        ? selectedCoach[alerta.proyecto] || LISTA_COACHES_BTS[0]
        : undefined;
      const fechaElegida = alerta
        ? selectedDate[alerta.proyecto] || new Date().toISOString().split('T')[0]
        : undefined;

      const res = await fetch('/api/slack-interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action_id: actionId,
          nombre_proyecto: alerta?.proyecto,
          faltantes: alerta?.faltantes,
          coach_asignado: coachElegido,
          fecha_inicio: fechaElegida,
        }),
      });
      const data = await res.json();
      if (actionId === 'reset_demo') {
        setAuditMessage(data.text || 'Datos de prueba restaurados en Supabase.');
        setAlertas([]);
      } else if (alerta) {
        setActionStatus((prev) => ({
          ...prev,
          [alerta.proyecto]: data.text || 'Acción completada.',
        }));
      }
      await fetchProyectosEnVivo();
      setOllieState('success');
      setTimeout(() => setOllieState('idle'), 2800);
    } catch (err) {
      console.error(err);
      setOllieState('idle');
    }
  };

  const handleOllieClick = () => {
    const quotes = [
      '¡Hoot! Cruzando fechas de sesión y mails en Salesforce 📊',
      'Revisando Client Collection > User data en Momenta 🦉',
      '¡Vuelo silencioso hacia cero puntos ciegos en BTS Group! ✨',
      'Verificando asignaciones de coaches en BTS Coach y reportes en Box 🚀',
      '¡Auditoría activa para habilitar tus proyectos en BTS! 🛡️',
    ];
    const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
    setEasterEggText(randomQuote);
    setOllieState('success');

    setTimeout(() => {
      setEasterEggText(null);
      setOllieState('idle');
    }, 4500);
  };

  const sendMessage = async (textToSend?: string) => {
    const content = textToSend || input;
    if (!content.trim() || loading) return;

    const userMessage: Message = { role: 'user', content };
    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) setInput('');

    setLoading(true);
    setOllieState('thinking');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8500),
        body: JSON.stringify({
          messages: [...messages, userMessage],
          usuario: usuarioAutenticado,
        }),
      });
      const data = await res.json();

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            data.reply ||
            '¡Hoot! 🦉 Aquí estoy. ¿Quieres que revisemos el estado de tus proyectos en Salesforce, Momenta o BTS Coach?',
        },
      ]);
      setOllieState('success');
      setTimeout(() => setOllieState('idle'), 3000);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            '¡Hoot! 🦉 Tardé un poquito más de la cuenta en conectar, pero aquí sigo listo. Pregúntame por tus proyectos en **Salesforce**, **Momenta** o **BTS Coach**.',
        },
      ]);
      setOllieState('idle');
    } finally {
      setLoading(false);
    }
  };

  // Extrae todos los links válidos desde texto pegado o desde un archivo CSV/Excel de ACT
  const extraerLinksACT = (raw: string) => {
    const matches = raw.match(/https?:\/\/[^\s,;'"<>]+/gi) || [];
    const limpios = Array.from(
      new Set(
        matches
          .map((u) => u.replace(/[,;]+$/, '').trim())
          .filter((u) => u && !u.toLowerCase().endsWith('nan'))
      )
    );
    return limpios;
  };

  const obtenerEtiquetaLinkACT = (urlStr: string, index: number) => {
    try {
      const parsed = new URL(urlStr);
      const projcode = parsed.searchParams.get('projcode');
      if (projcode) {
        return `ACT • projcode: ${projcode}`;
      }
      return `Enlace ACT #${index + 1} (${parsed.hostname})`;
    } catch {
      return `Enlace ACT #${index + 1}`;
    }
  };

  const generarListaQrs = async (textoFuente: string) => {
    const urls = extraerLinksACT(textoFuente);
    if (urls.length === 0) return;

    setQrGenerating(true);
    setOllieState('thinking');

    try {
      const nuevosItems = await Promise.all(
        urls.map(async (url, idx) => {
          const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=10&data=${encodeURIComponent(
            url
          )}&color=5B1F56`;

          // Convertimos cada QR a Base64 Data URI para que al descargar el Word (.doc) las imágenes vayan incrustadas adentro del archivo
          let dataUri: string | undefined;
          try {
            const res = await fetch(qrImageUrl);
            const blob = await res.blob();
            dataUri = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(String(reader.result));
              reader.readAsDataURL(blob);
            });
          } catch {
            dataUri = qrImageUrl;
          }

          return {
            id: `${idx}-${Date.now()}`,
            url,
            label: obtenerEtiquetaLinkACT(url, idx),
            qrImageUrl,
            dataUri,
          };
        })
      );

      setQrItems(nuevosItems);
      setOllieState('success');
      setTimeout(() => setOllieState('idle'), 2500);
    } finally {
      setQrGenerating(false);
    }
  };

  const handleGenerateQr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrBulkInput.trim()) return;
    await generarListaQrs(qrBulkInput);
  };

  const handleUploadQrCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const content = String(ev.target?.result || '');
      const links = extraerLinksACT(content);
      if (links.length > 0) {
        const joined = links.join('\n');
        setQrBulkInput(joined);
        await generarListaQrs(joined);
      }
    };
    reader.readAsText(file);
  };

  // Descarga TODOS los QRs generados en un único documento de Microsoft Word (.doc) con las imágenes incrustadas
  const handleDownloadWordQrs = () => {
    if (qrItems.length === 0) return;
    const fechaHoy = new Date().toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const filasHtml = qrItems
      .map(
        (item, idx) => `
        <div style="border: 2px solid #5B1F56; border-radius: 12px; padding: 18px; margin-bottom: 22px; page-break-inside: avoid; background-color: #ffffff; text-align: center;">
          <h3 style="margin: 0 0 6px 0; color: #5B1F56; font-family: Arial, sans-serif; font-size: 16px;">
            #${idx + 1} — ${item.label}
          </h3>
          <p style="margin: 0 0 14px 0; color: #334155; font-family: Consolas, monospace; font-size: 11px; word-break: break-all;">
            <a href="${item.url}" style="color: #0284c7; text-decoration: underline;">${item.url}</a>
          </p>
          <div style="margin: 10px auto;">
            <img src="${item.dataUri || item.qrImageUrl}" width="220" height="220" alt="${item.label}" style="display: block; margin: 0 auto; border: 1px solid #e2e8f0; padding: 8px;" />
          </div>
        </div>
      `
      )
      .join('');

    const wordDocContent = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:w="urn:schemas-microsoft-com:office:word"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <title>Códigos QR para ACT - BTS Group</title>
      </head>
      <body style="font-family: Arial, sans-serif; color: #0f172a; padding: 24px;">
        <div style="border-bottom: 3px solid #5B1F56; padding-bottom: 12px; margin-bottom: 24px;">
          <h1 style="margin: 0; color: #5B1F56; font-size: 22px;">BTS Group • Generador de QRs para ACT</h1>
          <p style="margin: 4px 0 0 0; color: #475569; font-size: 12px;">
            Documento generado por Ollie (Project Enablement) • ${fechaHoy} • Total de códigos QR: <strong>${qrItems.length}</strong>
          </p>
        </div>
        ${filasHtml}
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff', wordDocContent], {
      type: 'application/msword;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Codigos_QR_ACT_BTS_${new Date().toISOString().split('T')[0]}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Abre una hoja limpia lista para Guardar como PDF con TODOS los QRs generados
  const handleDownloadPdfQrs = () => {
    if (qrItems.length === 0) return;
    const printWin = window.open('', '_blank', 'width=900,height=800');
    if (!printWin) return;

    const fechaHoy = new Date().toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const tarjetasHtml = qrItems
      .map(
        (item, idx) => `
        <div class="qr-card">
          <div class="qr-header">#${idx + 1} • ${item.label}</div>
          <img src="${item.dataUri || item.qrImageUrl}" width="210" height="210" alt="${item.label}" />
          <div class="qr-url">${item.url}</div>
        </div>
      `
      )
      .join('');

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>QRs_ACT_BTS_${new Date().toISOString().split('T')[0]}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; padding: 28px; color: #0f172a; }
          .header { border-bottom: 3px solid #5B1F56; padding-bottom: 12px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
          .header h1 { margin: 0; color: #5B1F56; font-size: 20px; }
          .header p { margin: 4px 0 0 0; color: #64748b; font-size: 12px; }
          .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; }
          .qr-card { border: 2px solid #5B1F56; border-radius: 14px; padding: 16px; text-align: center; page-break-inside: avoid; background: #fff; }
          .qr-header { font-weight: 700; color: #5B1F56; font-size: 14px; margin-bottom: 10px; }
          .qr-card img { display: block; margin: 0 auto 10px auto; border: 1px solid #e2e8f0; border-radius: 8px; padding: 6px; }
          .qr-url { font-family: monospace; font-size: 10px; color: #334155; word-break: break-all; }
          @media print {
            .no-print { display: none; }
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="no-print" style="margin-bottom: 16px; padding: 12px 16px; background: #fdf2f4; border: 1px solid #5B1F56; border-radius: 10px; display: flex; justify-content: space-between; align-items: center;">
          <span style="font-size: 13px; color: #5B1F56; font-weight: 600;">
            💡 En la ventana de impresión elige "Guardar como PDF" para descargar el PDF con los ${qrItems.length} QRs.
          </span>
          <button onclick="window.print()" style="background: #5B1F56; color: white; border: none; padding: 8px 16px; border-radius: 8px; font-weight: bold; cursor: pointer;">
            Guardar como PDF 📥
          </button>
        </div>
        <div class="header">
          <div>
            <h1>BTS Group • Códigos QR para ACT</h1>
            <p>Generado por Ollie • ${fechaHoy} • Total: ${qrItems.length} código(s) QR</p>
          </div>
        </div>
        <div class="grid">
          ${tarjetasHtml}
        </div>
        <script>
          window.onload = function() { setTimeout(function() { window.print(); }, 350); };
        </script>
      </body>
      </html>
    `);
    printWin.document.close();
  };

  const badgeColorPorPlataforma = (plat: string) => {
    switch (plat) {
      case 'Salesforce':
        return 'bg-sky-500/15 text-sky-200 border-sky-400/35';
      case 'Momenta':
        return 'bg-amber-500/15 text-amber-200 border-amber-400/35';
      case 'BTS Coach':
        return 'bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-400/40';
      default:
        return 'bg-emerald-500/15 text-emerald-200 border-emerald-400/35';
    }
  };

  // Formateador visual inteligente para que las respuestas del Chat se vean limpias, en tarjetas y sin símbolos crudos (**, ###, ---)
  const renderInlineBold = (text: string) => {
    const clean = text
      .replace(/\(`?mails_asignados_sf:\s*false`?\)/gi, '')
      .replace(/`?mails_asignados_sf`?/gi, 'correos de sesión')
      .replace(/\(`?null`?\)/gi, '(sin asignar)')
      .replace(/\*/g, (match, offset, str) => {
        // Mantiene pares ** pero limpia asteriscos sueltos
        return str[offset + 1] === '*' || str[offset - 1] === '*' ? match : '';
      });

    const parts = clean.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={idx} className="font-bold text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const renderFormattedMessage = (rawContent: string) => {
    // Normaliza saltos de línea aunque el modelo mande todo corrido en un solo párrafo
    const normalized = rawContent
      .replace(/\s*---\s*/g, '\n---\n')
      .replace(/\s*###\s+/g, '\n### ')
      .replace(/\s+\*\s+(?=[☁️📦🎯🚦•A-Z*])/g, '\n- ')
      .replace(/\s+(?=\d+\.\s+\*\*)/g, '\n');

    const lines = normalized
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    return (
      <div className="space-y-2.5">
        {lines.map((line, idx) => {
          if (line === '---') {
            return <hr key={idx} className="border-slate-700/70 my-2" />;
          }

          if (line.startsWith('### ')) {
            const titleText = line.replace(/^###\s+/, '');
            return (
              <div
                key={idx}
                className="mt-3 mb-1 px-3 py-2 rounded-xl bg-gradient-to-r from-[#5B1F56]/35 to-[#161b2e] border border-fuchsia-400/35 text-xs font-bold text-fuchsia-100 flex items-center gap-2"
              >
                <span>📌</span>
                <div>{renderInlineBold(titleText)}</div>
              </div>
            );
          }

          if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('• ')) {
            const itemText = line.replace(/^[-*•]\s+/, '');
            return (
              <div
                key={idx}
                className="flex items-start gap-2 pl-2 pr-3 py-1.5 rounded-lg bg-[#0c111d]/80 border border-slate-800/80 text-xs text-slate-200"
              >
                <span className="text-fuchsia-400 font-bold mt-0.5">•</span>
                <div className="leading-relaxed">{renderInlineBold(itemText)}</div>
              </div>
            );
          }

          if (/^\d+\.\s+/.test(line)) {
            const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
            if (numMatch) {
              return (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 px-3 py-2 rounded-xl bg-[#161324] border border-fuchsia-400/25 text-xs text-slate-100"
                >
                  <span className="w-5 h-5 rounded-full bg-[#6E2564] text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                    {numMatch[1]}
                  </span>
                  <div className="leading-relaxed">{renderInlineBold(numMatch[2])}</div>
                </div>
              );
            }
          }

          return (
            <p key={idx} className="text-xs sm:text-sm text-slate-100 leading-relaxed">
              {renderInlineBold(line)}
            </p>
          );
        })}
      </div>
    );
  };

  const lightThemeCss = `
    main.theme-light,
    main.theme-light [class*="bg-[#090d16]"],
    main.theme-light [class*="bg-[#0c111d]"] {
      background-color: #f3f5f9 !important;
      background-image: none !important;
      color: #0f172a !important;
    }
    main.theme-light aside {
      background: linear-gradient(180deg, #ffffff 0%, #f9f5fb 100%) !important;
      border-right: 1px solid rgba(91, 31, 86, 0.18) !important;
      box-shadow: 4px 0 24px rgba(15, 23, 42, 0.05) !important;
    }
    main.theme-light [class*="bg-[#111728]"],
    main.theme-light [class*="bg-[#121626]"],
    main.theme-light [class*="bg-[#131726]"],
    main.theme-light [class*="bg-[#151828]"],
    main.theme-light [class*="bg-[#161324]"] {
      background-color: #ffffff !important;
      background-image: none !important;
      border-color: rgba(91, 31, 86, 0.2) !important;
      box-shadow: 0 6px 20px rgba(15, 23, 42, 0.05) !important;
    }
    main.theme-light [class*="from-[#1f1424]"],
    main.theme-light [class*="from-[#2a1021]"],
    main.theme-light [class*="from-[#1a1121]"] {
      background: linear-gradient(135deg, #faf5fc 0%, #ffffff 55%, #f5eef8 100%) !important;
      border-color: rgba(91, 31, 86, 0.28) !important;
      box-shadow: 0 10px 28px rgba(91, 31, 86, 0.08) !important;
    }
    main.theme-light [class*="from-[#5B1F56]/45"],
    main.theme-light [class*="from-[#5B1F56]/35"] {
      background: linear-gradient(90deg, rgba(91, 31, 86, 0.14) 0%, rgba(91, 31, 86, 0.04) 100%) !important;
      border-color: rgba(91, 31, 86, 0.45) !important;
      color: #5B1F56 !important;
    }
    main.theme-light [class*="bg-[#141b2d]"],
    main.theme-light [class*="bg-[#181f33]"],
    main.theme-light [class*="bg-[#181c2e]"],
    main.theme-light [class*="bg-[#151c2f]"],
    main.theme-light [class*="bg-[#1f1424]"],
    main.theme-light [class*="bg-[#1a1426]"],
    main.theme-light [class*="bg-[#251423]"] {
      background-color: #f8fafc !important;
      background-image: none !important;
      border-color: #cbd5e1 !important;
      color: #1e293b !important;
    }
    main.theme-light [class*="bg-[#1a1324]"] {
      background-color: #f7f0f9 !important;
      color: #5B1F56 !important;
    }
    main.theme-light [class*="text-white"],
    main.theme-light [class*="text-[#fdfbf7]"],
    main.theme-light [class*="text-slate-100"] {
      color: #0f172a !important;
    }
    main.theme-light [class*="from-[#6E2564]"],
    main.theme-light [class*="from-[#6E2564]"] *,
    main.theme-light [class*="bg-[#6E2564]"],
    main.theme-light [class*="bg-[#6E2564]"] *,
    main.theme-light [class*="bg-emerald-600"],
    main.theme-light [class*="bg-sky-600"] {
      color: #ffffff !important;
    }
    main.theme-light [class*="text-slate-200"],
    main.theme-light [class*="text-slate-300"] {
      color: #334155 !important;
    }
    main.theme-light [class*="text-slate-400"] {
      color: #64748b !important;
    }
    main.theme-light [class*="text-fuchsia-100"],
    main.theme-light [class*="text-fuchsia-200"],
    main.theme-light [class*="text-fuchsia-300"] {
      color: #5B1F56 !important;
    }
    main.theme-light [class*="text-sky-200"],
    main.theme-light [class*="text-sky-300"] {
      color: #0369a1 !important;
    }
    main.theme-light [class*="text-amber-200"] {
      color: #b45309 !important;
    }
    main.theme-light [class*="text-emerald-300"] {
      color: #047857 !important;
    }
    main.theme-light [class*="border-slate-800"],
    main.theme-light [class*="border-slate-700"] {
      border-color: #e2e8f0 !important;
    }
    main.theme-light tbody {
      border-color: #e2e8f0 !important;
    }
    main.theme-light tr:hover {
      background-color: #fdf2f4 !important;
    }
  `;

  // PANTALLA DE AUTENTICACIÓN PRIVADA POR CORREO CORPORATIVO (@BTS.COM) Y PIN
  if (!usuarioAutenticado) {
    return (
      <main
        className={`flex min-h-screen items-center justify-center bg-[#090d16] text-slate-100 font-sans p-6 transition-colors duration-300 ${
          theme === 'light' ? 'theme-light' : ''
        }`}
      >
        {theme === 'light' && <style dangerouslySetInnerHTML={{ __html: lightThemeCss }} />}
        <div className="w-full max-w-md rounded-3xl bg-gradient-to-b from-[#1a1121] via-[#121728] to-[#0b101d] border border-[#6E2564]/50 p-7 shadow-2xl space-y-6 relative overflow-hidden">
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-[#5B1F56]/25 rounded-full blur-3xl pointer-events-none" />

          {/* Header BTS Group + Selector Claro/Oscuro */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#6E2564] to-[#43143F] border border-fuchsia-400/35 flex items-center justify-center shadow-lg font-black text-xs text-white">
                BTS
              </div>
              <div>
                <span className="block font-bold tracking-wider text-xs text-white">
                  PROJECT ENABLEMENT
                </span>
                <span className="block text-[10px] text-fuchsia-300 font-medium">
                  Acceso Corporativo • BTS Group
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-[#181f33] border border-fuchsia-400/35 text-fuchsia-200 cursor-pointer transition"
              title="Cambiar entre Modo Claro y Modo Oscuro"
            >
              {theme === 'light' ? '🌙 Oscuro' : '☀️ Claro'}
            </button>
          </div>

          {/* Ollie Vivo en Login */}
          <div className="w-24 h-24 mx-auto">
            <Ollie3D isThinking={false} state="idle" />
          </div>

          <div className="text-center space-y-1">
            <h1 className="text-lg font-bold text-white">
              Inicia sesión en tu Nido Operativo
            </h1>
            <p className="text-xs text-slate-300/80 leading-relaxed">
              Ingresa con tu correo corporativo de <strong className="text-white">BTS</strong> y tu{' '}
              <strong className="text-fuchsia-300">PIN personal</strong> para ver y auditar únicamente tus proyectos asignados.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-fuchsia-200 mb-1.5">
                Correo Corporativo BTS
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="nombre.apellido@bts.com"
                className="w-full bg-[#090d16] border border-fuchsia-400/35 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-fuchsia-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-fuchsia-200 mb-1.5">
                PIN de Seguridad (4 dígitos)
              </label>
              <input
                type="password"
                required
                maxLength={4}
                value={loginPin}
                onChange={(e) => setLoginPin(e.target.value)}
                placeholder="••••"
                className="w-full bg-[#090d16] border border-fuchsia-400/35 rounded-xl px-3.5 py-2.5 text-sm tracking-widest text-white focus:outline-none focus:border-fuchsia-400"
              />
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/40 text-xs text-fuchsia-200">
                ⚠️ {loginError}
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-[#6E2564] to-[#862E78] hover:from-[#862E78] hover:to-[#9D388C] text-white font-bold py-3 rounded-xl text-xs transition shadow-lg shadow-[#5B1F56]/40 cursor-pointer"
            >
              🔓 Entrar a Mis Proyectos
            </button>
          </form>

          {/* Accesos rápidos de prueba para demostración */}
          <div className="pt-3 border-t border-slate-800/90 space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 text-center">
              Cuentas del equipo para probar (Clic para autocompletar):
            </p>
            <div className="grid grid-cols-1 gap-1.5">
              {CUENTAS_EQUIPO_BTS.map((c) => (
                <button
                  key={c.email}
                  type="button"
                  onClick={() => {
                    setLoginEmail(c.email);
                    setLoginPin(c.pin);
                    setLoginError(null);
                  }}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0c111d] hover:bg-[#171426] border border-slate-800 hover:border-fuchsia-400/40 text-[11px] transition cursor-pointer"
                >
                  <span className="font-semibold text-white">👩‍💻 {c.nombre}</span>
                  <span className="text-slate-400">
                    {c.email} • PIN: <strong className="text-fuchsia-300">{c.pin}</strong>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      className={`flex h-screen bg-[#090d16] text-slate-100 font-sans overflow-hidden transition-colors duration-300 ${
        theme === 'light' ? 'theme-light' : ''
      }`}
    >
      {theme === 'light' && <style dangerouslySetInnerHTML={{ __html: lightThemeCss }} />}
      {/* Sidebar Corporativo BTS (Guinda #5B1F56 + Azul Noche + Blanco Perla) con Scroll Habilitado */}
      <aside className="w-80 h-full overflow-y-auto border-r border-[#5B1F56]/35 bg-gradient-to-b from-[#13111c] via-[#101626] to-[#0a0f1d] backdrop-blur-2xl hidden md:flex flex-col justify-between p-5 gap-4 shadow-2xl">
        <div className="space-y-4">
          {/* Marca BTS Group en Guinda Corporativo + Botón Claro/Oscuro */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#6E2564] to-[#43143F] border border-fuchsia-400/30 flex items-center justify-center shadow-lg shadow-[#5B1F56]/40 font-black text-xs tracking-tighter text-white">
                BTS
              </div>
              <div>
                <span className="block font-bold tracking-wider text-xs text-white">
                  PROJECT ENABLEMENT
                </span>
                <span className="block text-[10px] text-fuchsia-300/90 font-medium">
                  Strategy made personal
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-[#181f33] hover:bg-[#232d48] border border-fuchsia-400/35 text-fuchsia-200 transition cursor-pointer"
              title="Cambiar entre Modo Claro y Modo Oscuro"
            >
              {theme === 'light' ? '🌙 Oscuro' : '☀️ Claro'}
            </button>
          </div>

          {/* Tarjeta de Sesión Privada Autenticada */}
          <div className="p-3 rounded-xl bg-[#161324] border border-[#6E2564]/45 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                🔒 Sesión Activa
              </span>
              <button
                onClick={handleLogout}
                className="text-[10px] font-bold text-fuchsia-300 hover:text-white bg-[#251423] hover:bg-[#6E2564] px-2 py-0.5 rounded-md border border-fuchsia-400/30 transition cursor-pointer"
              >
                Salir
              </button>
            </div>
            <div>
              <p className="text-xs font-bold text-white">{usuarioAutenticado.nombre}</p>
              <p className="text-[11px] text-fuchsia-200/90 font-mono">{usuarioAutenticado.email}</p>
            </div>
          </div>

          {/* Tarjeta de Ollie Viva (Compacta) */}
          <div
            onClick={handleOllieClick}
            className="p-3 rounded-2xl bg-gradient-to-b from-[#1f1424] via-[#151b2e] to-[#0d1322] border border-[#6E2564]/45 shadow-2xl space-y-1.5 relative overflow-hidden group cursor-pointer hover:border-fuchsia-400/70 transition-all duration-300"
            title="¡Pasa el cursor o haz clic en Ollie!"
          >
            <div className="absolute -right-8 -top-8 w-28 h-28 bg-[#5B1F56]/25 rounded-full blur-2xl group-hover:bg-[#6E2564]/40 transition duration-700" />

            <div className="w-full h-24 relative flex items-center justify-center">
              <Ollie3D isThinking={ollieState === 'thinking'} state={ollieState} />
            </div>

            <div className="text-center relative z-10">
              <h2 className="font-bold text-[#fdfbf7] text-xs tracking-wide">
                Ollie • Project Enablement
              </h2>
              <p className="text-[10px] text-fuchsia-300 font-medium">
                {easterEggText
                  ? easterEggText
                  : ollieState === 'thinking'
                  ? 'Auditando tus proyectos...'
                  : 'Tu asistente operativo'}
              </p>
            </div>
          </div>

          {/* Navegación por Pestañas con acento Guinda BTS */}
          <div className="space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-fuchsia-300/75 px-1">
              Módulos de Project Enablement
            </p>
            <div className="space-y-1.5">
              <button
                onClick={() => setActiveTab('audit')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                  activeTab === 'audit'
                    ? 'bg-gradient-to-r from-[#5B1F56]/45 to-[#5B1F56]/15 border border-fuchsia-400/60 text-white shadow-lg shadow-[#5B1F56]/20'
                    : 'bg-[#141b2d]/60 border border-slate-800 text-slate-300/75 hover:text-white hover:bg-[#1c182c]'
                }`}
              >
                <span className="text-base">🛡️</span> Auditor Silencioso
              </button>

              <button
                onClick={() => setActiveTab('chat')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                  activeTab === 'chat'
                    ? 'bg-gradient-to-r from-[#5B1F56]/45 to-[#5B1F56]/15 border border-fuchsia-400/60 text-white shadow-lg shadow-[#5B1F56]/20'
                    : 'bg-[#141b2d]/60 border border-slate-800 text-slate-300/75 hover:text-white hover:bg-[#1c182c]'
                }`}
              >
                <span className="text-base">💬</span> Chat Operativo
              </button>

              <button
                onClick={() => setActiveTab('automation')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                  activeTab === 'automation'
                    ? 'bg-gradient-to-r from-[#5B1F56]/45 to-[#5B1F56]/15 border border-fuchsia-400/60 text-white shadow-lg shadow-[#5B1F56]/20'
                    : 'bg-[#141b2d]/60 border border-slate-800 text-slate-300/75 hover:text-white hover:bg-[#1c182c]'
                }`}
              >
                <span className="text-base">⚡</span> Generador de QRs (ACT)
              </button>

              <button
                onClick={() => setActiveTab('nido')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                  activeTab === 'nido'
                    ? 'bg-gradient-to-r from-[#5B1F56]/45 to-[#5B1F56]/15 border border-fuchsia-400/60 text-white shadow-lg shadow-[#5B1F56]/20'
                    : 'bg-[#141b2d]/60 border border-slate-800 text-slate-300/75 hover:text-white hover:bg-[#1c182c]'
                }`}
              >
                <span className="text-base">📚</span> Arquitectura & Viabilidad
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-[#5B1F56]/30 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span className="font-semibold text-fuchsia-200/90">BTS Group</span>
          <span className="flex items-center gap-1.5 text-emerald-300 font-medium bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/25 text-[10px]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> Hub Activo
          </span>
        </div>
      </aside>

      {/* Área Principal */}
      <div className="flex-1 flex flex-col h-full bg-[#090d16]">
        {/* Header Móvil */}
        <header className="flex flex-col gap-2 px-6 py-3 border-b border-[#5B1F56]/35 bg-[#13111c]/95 backdrop-blur-md md:hidden">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-lg">🦉</span>
              <span className="font-semibold text-sm text-white">Ollie • BTS Enablement</span>
            </div>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          </div>
          <div className="flex gap-1 overflow-x-auto pb-1">
            <button
              onClick={() => setActiveTab('audit')}
              className={`px-3 py-1 rounded-lg text-xs ${
                activeTab === 'audit' ? 'bg-[#6E2564] text-white font-bold' : 'bg-[#141b2d] text-slate-300'
              }`}
            >
              Auditor
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className={`px-3 py-1 rounded-lg text-xs ${
                activeTab === 'chat' ? 'bg-[#6E2564] text-white font-bold' : 'bg-[#141b2d] text-slate-300'
              }`}
            >
              Chat
            </button>
            <button
              onClick={() => setActiveTab('automation')}
              className={`px-3 py-1 rounded-lg text-xs ${
                activeTab === 'automation' ? 'bg-[#6E2564] text-white font-bold' : 'bg-[#141b2d] text-slate-300'
              }`}
            >
              QRs
            </button>
            <button
              onClick={() => setActiveTab('nido')}
              className={`px-3 py-1 rounded-lg text-xs ${
                activeTab === 'nido' ? 'bg-[#6E2564] text-white font-bold' : 'bg-[#141b2d] text-slate-300'
              }`}
            >
              Viabilidad
            </button>
          </div>
        </header>

        {/* PESTAÑA 1: AUDITOR SILENCIOSO (VISTA EJECUTIVA DESPEJADA) */}
        {activeTab === 'audit' && (
          <div className="flex-1 overflow-y-auto p-6 max-w-4xl w-full mx-auto space-y-5">
            {/* Encabezado Ejecutivo Limpio */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-[#2a1021] via-[#16192b] to-[#0d1322] border border-[#6E2564]/50 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold text-white">
                    Auditoría de Mis Proyectos
                  </h1>
                  {slackConfigured && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      🟢 Slack Conectado
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300">
                  Revisa tus proyectos activos y envía alertas interactivas a Slack en un clic.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={runAudit}
                  disabled={auditLoading}
                  className="bg-gradient-to-r from-[#6E2564] to-[#862E78] hover:from-[#862E78] hover:to-[#9D388C] disabled:opacity-50 text-white font-bold px-5 py-2.5 rounded-xl text-xs transition shadow-lg shadow-[#5B1F56]/30 cursor-pointer flex items-center gap-2"
                >
                  {auditLoading
                    ? 'Auditando y enviando a Slack...'
                    : `🔍 Auditar Mis Proyectos (${usuarioAutenticado.nombre.split(' ')[0]})`}
                </button>
                <button
                  onClick={() => handleSlackAction('reset_demo')}
                  disabled={auditLoading}
                  title="Restaura los casos de prueba en Supabase para volver a correr la demostración"
                  className="bg-[#181c2e] hover:bg-[#232842] border border-fuchsia-400/30 text-slate-200 font-medium px-3.5 py-2.5 rounded-xl text-xs transition cursor-pointer"
                >
                  🔄 Restaurar Demo
                </button>
              </div>
            </div>

            {/* BARRA COMPACTA DEL DESPERTADOR AUTOMÁTICO PERSONAL (OPT-IN) */}
            <div className="px-4 py-3 rounded-2xl bg-[#121626]/95 border border-[#5B1F56]/45 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-base">⏰</span>
                <span className="text-xs font-bold text-white">
                  Despertador Automático
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    despertadorPorUsuario[usuarioAutenticado.email]?.activo
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {despertadorPorUsuario[usuarioAutenticado.email]?.activo
                    ? '🟢 Activo'
                    : '⚪ Manual'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {despertadorPorUsuario[usuarioAutenticado.email]?.activo && (
                  <>
                    <select
                      value={despertadorPorUsuario[usuarioAutenticado.email]?.dias}
                      onChange={(e) =>
                        setDespertadorPorUsuario((prev) => ({
                          ...prev,
                          [usuarioAutenticado.email]: {
                            ...prev[usuarioAutenticado.email],
                            dias: e.target.value,
                          },
                        }))
                      }
                      className="bg-[#090d16] border border-fuchsia-400/35 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    >
                      <option value="Martes y Jueves">Martes y Jueves</option>
                      <option value="Lunes y Jueves">Lunes y Jueves</option>
                      <option value="Lunes, Miércoles y Viernes">Lun, Mié y Vie</option>
                      <option value="Diario (Lun - Vie)">Diario (Lun - Vie)</option>
                    </select>

                    <select
                      value={despertadorPorUsuario[usuarioAutenticado.email]?.hora}
                      onChange={(e) =>
                        setDespertadorPorUsuario((prev) => ({
                          ...prev,
                          [usuarioAutenticado.email]: {
                            ...prev[usuarioAutenticado.email],
                            hora: e.target.value,
                          },
                        }))
                      }
                      className="bg-[#090d16] border border-fuchsia-400/35 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    >
                      <option value="08:00 AM">08:00 AM</option>
                      <option value="08:30 AM">08:30 AM</option>
                      <option value="09:00 AM">09:00 AM</option>
                      <option value="10:00 AM">10:00 AM</option>
                    </select>
                  </>
                )}

                <button
                  onClick={() =>
                    setDespertadorPorUsuario((prev) => ({
                      ...prev,
                      [usuarioAutenticado.email]: {
                        ...prev[usuarioAutenticado.email],
                        activo: !prev[usuarioAutenticado.email]?.activo,
                      },
                    }))
                  }
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    despertadorPorUsuario[usuarioAutenticado.email]?.activo
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20'
                      : 'bg-[#1f1424] hover:bg-[#2d1b35] border border-fuchsia-400/40 text-fuchsia-200'
                  }`}
                >
                  {despertadorPorUsuario[usuarioAutenticado.email]?.activo
                    ? '🔔 Apagar'
                    : '🔕 Activar'}
                </button>
              </div>
            </div>

            {/* Mensaje de estado */}
            {auditMessage && (
              <div className="p-4 rounded-2xl bg-[#151828] border border-fuchsia-400/40 text-sm text-fuchsia-100 flex items-center gap-3 shadow-lg">
                <span className="text-lg">🦉</span>
                <span>{auditMessage}</span>
              </div>
            )}

            {/* Tarjetas de Alertas (Espejo de Slack Block Kit + Selector Real de Coach y Fecha) */}
            {alertas.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-fuchsia-300">
                    Inconsistencias Entre Plataformas ({alertas.length})
                  </h2>
                  <span className="text-[11px] text-slate-400">
                    Enviadas con botones interactivos a Slack
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {alertas.map((alerta, idx) => {
                    const faltaCoach = alerta.faltantes.some((f) =>
                      f.toLowerCase().includes('coach')
                    );
                    const faltaFecha = alerta.faltantes.some((f) =>
                      f.toLowerCase().includes('fecha')
                    );

                    return (
                      <div
                        key={idx}
                        className="p-5 rounded-2xl bg-[#111728]/95 border border-[#5B1F56]/45 shadow-xl space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                          <div className="flex items-center gap-3">
                            <OllieAvatar speakOnMount={true} />
                            <div>
                              <h3 className="text-sm font-bold text-white">
                                {alerta.proyecto}
                              </h3>
                              <p className="text-xs text-fuchsia-300">
                                Cliente: <span className="font-semibold text-white">{alerta.cliente}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {alerta.enviado_a_slack && (
                              <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                ✓ Enviado a Slack
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Desglose de hallazgos por plataforma */}
                        {alerta.hallazgos && alerta.hallazgos.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {alerta.hallazgos.map((h, i) => (
                              <div
                                key={i}
                                className={`p-3 rounded-xl border text-xs ${badgeColorPorPlataforma(h.plataforma)}`}
                              >
                                <span className="font-bold block mb-0.5 uppercase tracking-wide text-[10px]">
                                  {h.plataforma}
                                </span>
                                <span className="text-slate-100/90 text-[11px]">{h.detalle}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Mensaje redactado por Gemini */}
                        <div className="p-4 rounded-xl bg-[#090d16] border-l-4 border-[#6E2564] text-xs text-slate-100 leading-relaxed whitespace-pre-line">
                          {alerta.mensaje_ollie}
                        </div>

                        {/* Controles rápidos opcionales para elegir Coach o Fecha exacta antes de sincronizar */}
                        <div className="flex flex-wrap items-center gap-3 bg-[#0c111d] p-3 rounded-xl border border-slate-800/80">
                          {faltaCoach && (
                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-fuchsia-300 font-semibold">Coach a asignar:</span>
                              <select
                                value={selectedCoach[alerta.proyecto] || LISTA_COACHES_BTS[0]}
                                onChange={(e) =>
                                  setSelectedCoach((prev) => ({
                                    ...prev,
                                    [alerta.proyecto]: e.target.value,
                                  }))
                                }
                                className="bg-[#151c2f] border border-fuchsia-400/30 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-fuchsia-400"
                              >
                                {LISTA_COACHES_BTS.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          {faltaFecha && (
                            <div className="flex items-center gap-2 text-xs">
                              <span className="text-sky-300 font-semibold">Fecha de Sesión (SF):</span>
                              <input
                                type="date"
                                value={
                                  selectedDate[alerta.proyecto] ||
                                  new Date().toISOString().split('T')[0]
                                }
                                onChange={(e) =>
                                  setSelectedDate((prev) => ({
                                    ...prev,
                                    [alerta.proyecto]: e.target.value,
                                  }))
                                }
                                className="bg-[#151c2f] border border-sky-400/30 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-sky-400"
                              />
                            </div>
                          )}
                        </div>

                        {/* Botones de Acción (Conectados a /api/slack-interactions y Supabase) */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="flex items-center gap-2.5">
                            <button
                              onClick={() => handleSlackAction('asignar_supabase', alerta)}
                              className="bg-gradient-to-r from-[#6E2564] to-[#862E78] hover:from-[#862E78] hover:to-[#9D388C] text-white font-bold px-4 py-2 rounded-xl text-xs transition shadow-md cursor-pointer"
                            >
                              ✅ Asignar y Sincronizar en Supabase
                            </button>
                            <button
                              onClick={() => handleSlackAction('ignorar_alerta', alerta)}
                              className="bg-[#181f33] hover:bg-[#222b45] border border-slate-700 text-slate-200 font-medium px-4 py-2 rounded-xl text-xs transition cursor-pointer"
                            >
                              🔕 Ignorar por hoy
                            </button>
                          </div>

                          {actionStatus[alerta.proyecto] && (
                            <span className="text-xs font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 rounded-xl">
                              {actionStatus[alerta.proyecto]}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TABLA EN VIVO DE SUPABASE (RADAR EN TIEMPO REAL) */}
            <div className="p-5 rounded-2xl bg-[#111728]/90 border border-[#5B1F56]/40 shadow-xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-fuchsia-300 flex items-center gap-2">
                  <span>🗄️</span> Mis Proyectos Asignados
                </h2>
                <button
                  onClick={fetchProyectosEnVivo}
                  disabled={loadingTabla}
                  className="bg-[#181f33] hover:bg-[#232d48] border border-fuchsia-400/30 text-fuchsia-200 px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer"
                >
                  {loadingTabla ? 'Actualizando...' : '🔄 Refrescar'}
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#1a1324] text-fuchsia-200 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="px-3.5 py-2.5">Proyecto</th>
                      <th className="px-3.5 py-2.5">Cliente</th>
                      <th className="px-3.5 py-2.5">Responsable Fijo (BTS)</th>
                      <th className="px-3.5 py-2.5">Coach Asignado (BTS Coach)</th>
                      <th className="px-3.5 py-2.5">Fecha Sesión (SF)</th>
                      <th className="px-3.5 py-2.5">Momenta / Box</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 bg-[#0c111d]">
                    {proyectosEnVivo
                      .filter(
                        (p) =>
                          obtenerCorreoResponsable(p) ===
                          usuarioAutenticado.email.toLowerCase()
                      )
                      .map((p, idx) => (
                        <tr key={idx} className="hover:bg-[#131a2c] transition">
                          <td className="px-3.5 py-3 font-semibold text-white">
                            {p.nombre_proyecto}
                          </td>
                          <td className="px-3.5 py-3 text-slate-300">{p.cliente}</td>
                          <td className="px-3.5 py-3">
                            <span
                              title="Asignación oficial bloqueada para evitar cambios accidentales entre miembros"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono bg-[#161324] text-fuchsia-200 border border-fuchsia-400/30"
                            >
                              🔒 {obtenerCorreoResponsable(p)}
                            </span>
                          </td>
                          <td className="px-3.5 py-3">
                            {p.coach_asignado ? (
                              <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                ✓ {p.coach_asignado}
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/35">
                                ⚠️ NULL (Sin Coach)
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3">
                            {p.fecha_inicio ? (
                              <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                📅 {p.fecha_inicio}
                              </span>
                            ) : (
                              <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/35">
                                ⚠️ NULL (Sin Fecha)
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3 text-[11px] text-amber-200/90">
                            {p.journey_momenta
                              ? `${p.journey_momenta} (${p.participantes_momenta ?? 0} part.)`
                              : p.nombre_proyecto.toLowerCase().includes('liderazgo')
                              ? '0 participantes en User data'
                              : '3 PDFs pendientes → Box'}
                          </td>
                        </tr>
                      ))}
                    {proyectosEnVivo.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                          Cargando registros desde Supabase...
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PESTAÑA 2: CHAT OPERATIVO */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col h-full overflow-hidden">
            <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6 max-w-2xl w-full mx-auto">
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-center space-y-4 my-auto">
                  <OllieAvatar speakOnMount={true} />
                  <div className="space-y-1 max-w-md">
                    <h2 className="text-lg font-bold text-white">
                      ¡Hoot! Soy Ollie, tu Asistente de Project Enablement
                    </h2>
                    <p className="text-xs text-slate-300/80">
                      Pregúntame por el estado en vivo de los proyectos en Supabase, Salesforce, Momenta o BTS Coach.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full pt-2 max-w-md">
                    <button
                      onClick={() =>
                        sendMessage('¿Qué proyectos tienen pendientes hoy entre Salesforce, Momenta y BTS Coach?')
                      }
                      className="text-left text-xs p-3.5 rounded-xl bg-[#131726]/90 border border-[#6E2564]/35 hover:border-fuchsia-400 hover:bg-[#1d1628] transition text-slate-100 shadow-lg cursor-pointer"
                    >
                      <span className="text-fuchsia-300 block font-semibold mb-1">🛡️ Estado de Proyectos</span>
                      Consultar pendientes en Supabase
                    </button>
                    <button
                      onClick={() =>
                        sendMessage('¿Cómo funciona la sincronización de reportes CRE de Momenta hacia Box?')
                      }
                      className="text-left text-xs p-3.5 rounded-xl bg-[#131726]/90 border border-[#6E2564]/35 hover:border-fuchsia-400 hover:bg-[#1d1628] transition text-slate-100 shadow-lg cursor-pointer"
                    >
                      <span className="text-amber-200 block font-semibold mb-1">⚙️ Momenta → Box</span>
                      Flujo de reportes Change Readiness
                    </button>
                  </div>
                </div>
              )}

              {messages.map((m, i) => (
                <div key={i} className={`flex items-start gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role === 'assistant' && (
                    <OllieAvatar speakOnMount={i === messages.length - 1} />
                  )}
                  <div
                    className={`p-4 rounded-2xl max-w-[85%] text-sm leading-relaxed shadow-lg ${
                      m.role === 'user'
                        ? 'bg-[#6E2564] text-white font-medium rounded-br-none'
                        : 'bg-[#131726] border border-[#5B1F56]/40 text-slate-100 rounded-bl-none'
                    }`}
                  >
                    {m.role === 'assistant' ? renderFormattedMessage(m.content) : m.content}
                  </div>
                  {m.role === 'user' && (
                    <div className="w-8 h-8 rounded-xl bg-[#1f1424] border border-fuchsia-400/40 flex items-center justify-center shrink-0 text-sm shadow-sm">
                      👩‍💻
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-3">
                  <OllieAvatar isTalking={true} />
                  <div className="p-4 rounded-2xl bg-[#131726] border border-[#5B1F56]/40 text-slate-200 text-sm flex items-center gap-2 shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-fuchsia-400 animate-bounce" />
                    <span className="w-2 h-2 rounded-full bg-fuchsia-400 animate-bounce [animation-delay:0.2s]" />
                    <span className="w-2 h-2 rounded-full bg-fuchsia-400 animate-bounce [animation-delay:0.4s]" />
                    <span className="text-xs text-slate-300 ml-2">Ollie está hablando contigo...</span>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 bg-[#090d16] border-t border-[#5B1F56]/30">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage();
                }}
                className="max-w-2xl mx-auto flex gap-3 bg-[#131726] border border-[#5B1F56]/45 rounded-2xl p-2.5 shadow-2xl focus-within:border-fuchsia-400 transition-colors"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Pregúntale a Ollie sobre Salesforce, Momenta o BTS Coach..."
                  className="flex-1 bg-transparent px-3 text-sm focus:outline-none text-white placeholder-slate-400"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="bg-[#6E2564] hover:bg-[#862E78] disabled:opacity-40 font-bold px-5 py-2.5 rounded-xl text-xs transition shadow-lg flex items-center justify-center shrink-0 text-white cursor-pointer"
                >
                  Hoot! ➔
                </button>
              </form>
            </div>
          </div>
        )}

        {/* PESTAÑA 3: GENERADOR MASIVO DE QRS PARA ACT (PLANTILLA EXCEL / VARIOS LINKS -> WORD / PDF) */}
        {activeTab === 'automation' && (
          <div className="flex-1 overflow-y-auto p-6 max-w-4xl w-full mx-auto space-y-6">
            <div className="p-6 rounded-2xl bg-[#131726]/95 border border-[#5B1F56]/45 space-y-4 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-xl bg-[#6E2564]/25 border border-fuchsia-400/40 flex items-center justify-center text-xl">
                    ⚡
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Generador Masivo de Códigos QR para ACT
                    </h2>
                    <p className="text-xs text-slate-300/80">
                      Pega varios links de ACT a la vez (o sube tu plantilla CSV de Excel) y descarga todos los QRs juntos en un solo archivo Word o PDF.
                    </p>
                  </div>
                </div>

                {/* Botón para subir archivo CSV/TXT exportado desde Excel */}
                <label className="bg-[#181f33] hover:bg-[#232d48] border border-fuchsia-400/35 text-fuchsia-200 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-2">
                  <span>📂 Subir Plantilla CSV / Excel</span>
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleUploadQrCsv}
                    className="hidden"
                  />
                </label>
              </div>

              <form onSubmit={handleGenerateQr} className="space-y-4 pt-1">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-200">
                      Enlaces de ACT (puedes pegar 1 o varios links, uno por renglón o directo desde tu Excel):
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const demoLinks = [
                          'https://mybts.my.site.com/ActBTS/actbts-actions?projcode=a0gPP000005BpvaYAC',
                          'https://mybts.my.site.com/ActBTS/actbts-actions?projcode=a0gPP000008KlmxYAC',
                          'https://mybts.my.site.com/ActBTS/actbts-actions?projcode=a0gPP000009RtyzYAC',
                        ].join('\n');
                        setQrBulkInput(demoLinks);
                        generarListaQrs(demoLinks);
                      }}
                      className="text-[11px] text-fuchsia-300 hover:text-white underline cursor-pointer"
                    >
                      + Cargar ejemplo con 3 links de ACT
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={qrBulkInput}
                    onChange={(e) => setQrBulkInput(e.target.value)}
                    placeholder={`https://mybts.my.site.com/ActBTS/actbts-actions?projcode=a0gPP000005BpvaYAC\nhttps://mybts.my.site.com/ActBTS/actbts-actions?projcode=a0gPP000008KlmxYAC`}
                    className="w-full bg-[#090d16] border border-[#5B1F56]/45 rounded-xl px-4 py-3 text-xs font-mono focus:outline-none focus:border-fuchsia-400 text-white shadow-inner placeholder-slate-500"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="submit"
                    disabled={qrGenerating || !qrBulkInput.trim()}
                    className="bg-gradient-to-r from-[#6E2564] to-[#862E78] hover:from-[#862E78] hover:to-[#9D388C] disabled:opacity-50 text-white font-bold px-5 py-2.5 rounded-xl text-xs transition shadow-md cursor-pointer"
                  >
                    {qrGenerating
                      ? 'Generando todos los QRs...'
                      : `⚡ Generar Todos los QRs (${extraerLinksACT(qrBulkInput).length} detectados)`}
                  </button>

                  {qrItems.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadWordQrs}
                        className="bg-sky-600 hover:bg-sky-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition shadow-md cursor-pointer flex items-center gap-1.5"
                      >
                        📄 Descargar Todo en Word (.doc)
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadPdfQrs}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2.5 rounded-xl text-xs transition shadow-md cursor-pointer flex items-center gap-1.5"
                      >
                        📑 Guardar Todo en PDF (.pdf)
                      </button>
                    </div>
                  )}
                </div>
              </form>
            </div>

            {qrItems.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-fuchsia-200">
                    🎉 {qrItems.length} Código(s) QR de ACT Generados y Listos para tu Documento
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    Todos se incluyen automáticamente al descargar el Word o PDF
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {qrItems.map((item, index) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-2xl bg-[#131726]/95 border border-[#5B1F56]/40 flex flex-col items-center text-center space-y-3 shadow-lg"
                    >
                      <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#6E2564]/25 text-fuchsia-200 border border-fuchsia-400/30">
                        #{index + 1} • {item.label}
                      </span>

                      <div className="p-3 bg-white rounded-2xl shadow-xl">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.dataUri || item.qrImageUrl}
                          alt={item.label}
                          className="w-36 h-36 object-contain"
                        />
                      </div>

                      <p
                        title={item.url}
                        className="text-[10px] font-mono text-slate-300 w-full truncate px-1"
                      >
                        {item.url}
                      </p>

                      <a
                        href={item.dataUri || item.qrImageUrl}
                        download={`QR_ACT_${index + 1}.png`}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full bg-[#1a1426] hover:bg-[#6E2564] border border-fuchsia-400/35 text-fuchsia-100 font-semibold text-[11px] py-1.5 rounded-xl transition cursor-pointer"
                      >
                        Descargar PNG individual 📥
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* PESTAÑA 4: ARQUITECTURA Y VIABILIDAD (PARA EXPOSICIÓN EN BTS) */}
        {activeTab === 'nido' && (
          <div className="flex-1 overflow-y-auto p-6 max-w-4xl w-full mx-auto space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <span>📚</span> Arquitectura y Visión del Nido Operativo en BTS Group
              </h2>
              <p className="text-xs text-slate-300">
                Mapa de plataformas que Ollie centraliza para que el equipo de Project Enablement tenga todo en un solo lugar.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl bg-[#131726]/90 border border-sky-500/30 space-y-2.5 shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-sky-300">📊 1. Salesforce (Sesiones y Mails)</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    100% Viable
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  <strong>Qué audita Ollie:</strong> Si una fecha de sesión se acerca, si fue cancelada o reprogramada, y si ya tiene los correos de convocatoria asignados.
                </p>
                <p className="text-[11px] text-slate-400">
                  <strong>Conexión:</strong> Reportes programados CSV / Webhook de Salesforce hacia nuestra base de control.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#131726]/90 border border-amber-400/30 space-y-2.5 shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-amber-200">⚙️ 2. Momenta (User Data & Reportes)</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-200 border border-amber-400/30">
                    Vía SSO Bridge / CSV
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  <strong>Qué audita Ollie:</strong> En <code className="text-amber-200">Client Collection &gt; Journey &gt; Data &gt; User data</code>, verifica si faltan subir participantes o si hay reportes <em>Completed</em> listos para exportar.
                </p>
                <p className="text-[11px] text-slate-400">
                  <strong>Nota Operativa:</strong> Sincronización mediante sesión activa o plantilla CSV hacia la tabla central.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#131726]/90 border border-[#6E2564]/50 space-y-2.5 shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-fuchsia-300">👥 3. BTS Coach</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Alta Viabilidad
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  <strong>Qué audita Ollie:</strong> Cruza los proyectos activos de Salesforce contra el directorio de BTS Coach para alertar si falta Coach asignado antes del arranque.
                </p>
                <p className="text-[11px] text-slate-400">
                  <strong>Acción:</strong> Selección de Coach y asignación en 1 clic desde el Dashboard o Slack.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#131726]/90 border border-emerald-400/30 space-y-2.5 shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-emerald-300">📦 4. Box (Carpetas y Entregables PDF)</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    En Expansión / API Oficial
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  <strong>Qué hace y qué sigue en Box:</strong> Automatiza la subida y validación de reportes PDF (ej. <em>Change Readiness</em> de Momenta) directo a la carpeta del cliente en Box, registrando el <code className="text-emerald-300">Box Folder ID</code> y <code className="text-emerald-300">Box File ID</code> sin hacerlo uno por uno.
                </p>
                <p className="text-[11px] text-slate-400">
                  <strong>Conexión:</strong> Box cuenta con API oficial y nodos directos para verificar qué archivos ya se subieron y cuáles faltan.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-[#131726]/90 border border-indigo-400/35 space-y-2.5 shadow-md md:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-indigo-300">
                    📋 5. Próxima Integración del Nido: Smartsheet + Box + Slack
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-200 border border-indigo-400/35">
                    🚀 Fase de Expansión (100% Conectable)
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Para consolidar a Ollie como el verdadero <strong>Nido Operativo de BTS</strong>, se contempla integrar también <strong>Smartsheet</strong> junto con <strong>Box</strong>:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-3 rounded-xl bg-[#0c111d] border border-slate-800 text-xs space-y-1">
                    <strong className="text-indigo-300 block">📌 Smartsheet (Trackers y Cronogramas)</strong>
                    <p className="text-slate-300 text-[11px] leading-relaxed">
                      Lectura y actualización automática de filas, fechas límite (milestones) y estatus de entregables en las hojas de seguimiento de cada proyecto sin tener que actualizar doble en Smartsheet y Salesforce.
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0c111d] border border-slate-800 text-xs space-y-1">
                    <strong className="text-emerald-300 block">📂 Box + ACT + Slack (Todo en un solo lugar)</strong>
                    <p className="text-slate-300 text-[11px] leading-relaxed">
                      Generación masiva de QRs para ACT en Word/PDF, control de reportes en carpetas de Box y avisos personalizados por miembro en Slack.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}