'use client';

import { useEffect, useState } from 'react';

interface Ollie3DProps {
  isThinking?: boolean;
  state?: 'idle' | 'thinking' | 'success';
}

export default function Ollie3D({ isThinking = false, state = 'idle' }: Ollie3DProps) {
  const effectiveState = isThinking ? 'thinking' : state;
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);
  const [wingFlap, setWingFlap] = useState(false);

  // Seguimiento suave del cursor para ojos e inclinación 3D de cabeza/cuerpo
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      setMousePos({ x, y });
    };

    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Parpadeo natural orgánico cada 2.5 - 5 segundos (a veces doble parpadeo como un búho real)
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    const scheduleBlink = () => {
      const delay = 2400 + Math.random() * 2800;
      timeoutId = setTimeout(() => {
        setIsBlinking(true);
        setTimeout(() => {
          setIsBlinking(false);
          // 30% de probabilidad de doble parpadeo curioso
          if (Math.random() < 0.3) {
            setTimeout(() => {
              setIsBlinking(true);
              setTimeout(() => setIsBlinking(false), 130);
            }, 160);
          }
          scheduleBlink();
        }, 140);
      }, delay);
    };

    scheduleBlink();
    return () => clearTimeout(timeoutId);
  }, []);

  const eyeX = mousePos.x * 6;
  const eyeY = mousePos.y * 4.5;
  const headRotateZ = mousePos.x * 7;
  const tiltX = -mousePos.y * 12;
  const tiltY = mousePos.x * 14;

  return (
    <div
      onMouseEnter={() => setWingFlap(true)}
      onMouseLeave={() => setWingFlap(false)}
      className="relative w-full h-full flex items-center justify-center select-none cursor-pointer"
      style={{ perspective: '700px' }}
    >
      {/* Estilos de animación orgánica (respiración, aleteo, levitación, plumas) */}
      <style jsx>{`
        @keyframes breathe {
          0%, 100% {
            transform: translateY(0px) scale(1);
          }
          50% {
            transform: translateY(-4px) scale(1.025, 1.035);
          }
        }
        @keyframes scanFlight {
          0%, 100% {
            transform: translateY(-2px) rotate(-2deg) scale(1.04);
          }
          50% {
            transform: translateY(-10px) rotate(2deg) scale(1.06);
          }
        }
        @keyframes celebrateHop {
          0%, 100% {
            transform: translateY(0px) scale(1);
          }
          35% {
            transform: translateY(-12px) scale(1.07);
          }
          70% {
            transform: translateY(-4px) scale(1.03);
          }
        }
        @keyframes leftWingIdle {
          0%, 100% {
            transform: rotate(0deg);
          }
          50% {
            transform: rotate(5deg) translateX(-1px);
          }
        }
        @keyframes rightWingIdle {
          0%, 100% {
            transform: rotate(0deg);
          }
          50% {
            transform: rotate(-5deg) translateX(1px);
          }
        }
        @keyframes leftWingActive {
          0%, 100% {
            transform: rotate(0deg);
          }
          50% {
            transform: rotate(28deg) translateY(-6px);
          }
        }
        @keyframes rightWingActive {
          0%, 100% {
            transform: rotate(0deg);
          }
          50% {
            transform: rotate(-28deg) translateY(-6px);
          }
        }
        @keyframes tailSway {
          0%, 100% {
            transform: rotate(-2.5deg);
          }
          50% {
            transform: rotate(2.5deg);
          }
        }
        @keyframes floatParticle {
          0%, 100% {
            transform: translateY(0px) scale(0.9);
            opacity: 0.35;
          }
          50% {
            transform: translateY(-10px) scale(1.2);
            opacity: 0.9;
          }
        }
        @keyframes owlWalkPerch {
          0%, 100% {
            transform: translateX(-12px) translateY(0px) rotate(-1.5deg);
          }
          12% {
            transform: translateX(-6px) translateY(-3.5px) rotate(1.5deg);
          }
          25% {
            transform: translateX(0px) translateY(0px) rotate(-1.5deg);
          }
          37% {
            transform: translateX(6px) translateY(-3.5px) rotate(1.5deg);
          }
          50% {
            transform: translateX(12px) translateY(0px) rotate(1.5deg);
          }
          62% {
            transform: translateX(6px) translateY(-3.5px) rotate(-1.5deg);
          }
          75% {
            transform: translateX(0px) translateY(0px) rotate(1.5deg);
          }
          87% {
            transform: translateX(-6px) translateY(-3.5px) rotate(-1.5deg);
          }
        }
        @keyframes leftFootStep {
          0%, 25%, 50%, 75%, 100% {
            transform: translateY(0px);
          }
          12%, 62% {
            transform: translateY(-5.5px) rotate(-6deg);
          }
        }
        @keyframes rightFootStep {
          0%, 25%, 50%, 75%, 100% {
            transform: translateY(0px);
          }
          37%, 87% {
            transform: translateY(-5.5px) rotate(6deg);
          }
        }
        .ollie-walker {
          animation: owlWalkPerch 6.4s ease-in-out infinite;
          transform-origin: 110px 195px;
        }
        .foot-left-walk {
          animation: leftFootStep 6.4s ease-in-out infinite;
          transform-origin: 90px 195px;
        }
        .foot-right-walk {
          animation: rightFootStep 6.4s ease-in-out infinite;
          transform-origin: 130px 195px;
        }
        .ollie-body-idle {
          animation: breathe 3.4s ease-in-out infinite;
        }
        .ollie-body-thinking {
          animation: scanFlight 0.9s ease-in-out infinite;
        }
        .ollie-body-success {
          animation: celebrateHop 0.8s ease-in-out infinite;
        }
        .wing-left-idle {
          transform-origin: 64px 104px;
          animation: leftWingIdle 3.4s ease-in-out infinite;
        }
        .wing-right-idle {
          transform-origin: 156px 104px;
          animation: rightWingIdle 3.4s ease-in-out infinite;
        }
        .wing-left-flap {
          transform-origin: 64px 104px;
          animation: leftWingActive 0.42s ease-in-out infinite;
        }
        .wing-right-flap {
          transform-origin: 156px 104px;
          animation: rightWingActive 0.42s ease-in-out infinite;
        }
        .tail-alive {
          transform-origin: 110px 182px;
          animation: tailSway 4s ease-in-out infinite;
        }
        .sparkle-1 {
          animation: floatParticle 2.8s ease-in-out infinite;
        }
        .sparkle-2 {
          animation: floatParticle 3.5s ease-in-out infinite 0.9s;
        }
        .sparkle-3 {
          animation: floatParticle 2.4s ease-in-out infinite 1.5s;
        }
      `}</style>

      {/* Resplandor Guinda-Ciruela BTS + Dorado */}
      <div
        className={`absolute w-24 h-24 rounded-full blur-2xl transition-all duration-700 ${
          effectiveState === 'thinking'
            ? 'bg-[#6E2564]/45 scale-125 animate-pulse'
            : effectiveState === 'success'
            ? 'bg-amber-400/35 scale-115'
            : 'bg-[#5B1F56]/25'
        }`}
      />

      {/* Contenedor 3D interactivo que inclina a Ollie según tu cursor */}
      <div
        className="relative z-10 w-full h-full flex items-center justify-center transition-transform duration-200 ease-out"
        style={{
          transform: `rotateX(${tiltX}deg) rotateY(${tiltY}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        <svg
          viewBox="0 0 220 235"
          className={`w-full h-full max-w-[115px] max-h-[115px] drop-shadow-[0_10px_18px_rgba(91,31,86,0.32)] ${
            effectiveState === 'thinking'
              ? 'ollie-body-thinking'
              : effectiveState === 'success'
              ? 'ollie-body-success'
              : 'ollie-body-idle'
          }`}
        >
          <defs>
            {/* Plumaje crema perlado superior (Lechuza de Ga'Hoole) */}
            <linearGradient id="gahooleCrown" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fffdf9" />
              <stop offset="60%" stopColor="#f7efe2" />
              <stop offset="100%" stopColor="#e8dac5" />
            </linearGradient>

            {/* Pecho blanco nieve sedoso */}
            <linearGradient id="snowBelly" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="75%" stopColor="#fcfaf6" />
              <stop offset="100%" stopColor="#ede3d4" />
            </linearGradient>

            {/* Alas crema perlado con puntas doradas/canela */}
            <linearGradient id="gahooleWing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fdfaf5" />
              <stop offset="55%" stopColor="#eddcc4" />
              <stop offset="100%" stopColor="#c9ab82" />
            </linearGradient>

            {/* Disco facial en forma de corazón (icónico de Ga'Hoole) */}
            <radialGradient id="heartFaceDisc" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="82%" stopColor="#fdfbf7" />
              <stop offset="100%" stopColor="#e5d2b8" />
            </radialGradient>

            {/* Insignia Guinda-Morado Corporativo BTS + Oro */}
            <linearGradient id="btsBurgundy" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#862E78" />
              <stop offset="55%" stopColor="#5B1F56" />
              <stop offset="100%" stopColor="#381036" />
            </linearGradient>

            <linearGradient id="guardianGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#d97706" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>
          </defs>

          {/* Partículas mágicas flotantes alrededor de Ollie */}
          <circle cx="32" cy="68" r="2.2" fill="#e879f9" className="sparkle-1" />
          <circle cx="188" cy="62" r="2.5" fill="#fde68a" className="sparkle-2" />
          <circle cx="178" cy="122" r="1.8" fill="#e879f9" className="sparkle-3" />

          {/* --- RAMA DONDE SE POSA --- */}
          <path
            d="M 24 202 Q 110 194 196 202"
            stroke="#3f2e26"
            strokeWidth="10"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 24 200 Q 110 192 196 200"
            stroke="#5c4338"
            strokeWidth="3.5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Hojitas color Guinda-Morado BTS y Dorado */}
          <path d="M 172 195 Q 185 182 192 192 Q 181 201 172 195 Z" fill="#6E2564" />
          <path d="M 38 196 Q 26 184 21 194 Q 30 201 38 196 Z" fill="#d97706" />

          {/* --- GRUPO CAMINANTE DE OLLIE SOBRE LA RAMA --- */}
          <g className="ollie-walker">
          {/* --- COLA CON MOVIMIENTO SUAVE --- */}
          <g className="tail-alive">
            <path
              d="M 88 184 L 77 215 Q 110 222 143 215 L 132 184 Z"
              fill="#f3e9dc"
              stroke="#d5c2aa"
              strokeWidth="1.5"
            />
            <line x1="100" y1="188" x2="95" y2="214" stroke="#d5c2aa" strokeWidth="1.2" />
            <line x1="120" y1="188" x2="125" y2="214" stroke="#d5c2aa" strokeWidth="1.2" />
          </g>

          {/* --- ALA IZQUIERDA (Se mueve al respirar y aletea al pasar el mouse o auditar) --- */}
          <g
            className={
              effectiveState !== 'idle' || wingFlap ? 'wing-left-flap' : 'wing-left-idle'
            }
          >
            <path
              d="M 58 98 Q 18 128 42 178 Q 62 170 66 128 Z"
              fill="url(#gahooleWing)"
              stroke="#cfb697"
              strokeWidth="1.5"
            />
            <path d="M 40 136 Q 51 141 56 133" stroke="#b39268" strokeWidth="1.7" fill="none" strokeLinecap="round" />
            <path d="M 42 152 Q 53 157 58 149" stroke="#b39268" strokeWidth="1.7" fill="none" strokeLinecap="round" />
          </g>

          {/* --- ALA DERECHA --- */}
          <g
            className={
              effectiveState !== 'idle' || wingFlap ? 'wing-right-flap' : 'wing-right-idle'
            }
          >
            <path
              d="M 162 98 Q 202 128 178 178 Q 158 170 154 128 Z"
              fill="url(#gahooleWing)"
              stroke="#cfb697"
              strokeWidth="1.5"
            />
            <path d="M 180 136 Q 169 141 164 133" stroke="#b39268" strokeWidth="1.7" fill="none" strokeLinecap="round" />
            <path d="M 178 152 Q 167 157 162 149" stroke="#b39268" strokeWidth="1.7" fill="none" strokeLinecap="round" />
          </g>

          {/* --- TORSO BLANCO / CREMA --- */}
          <rect
            x="56"
            y="46"
            width="108"
            height="146"
            rx="52"
            fill="url(#gahooleCrown)"
            stroke="#e2d4c0"
            strokeWidth="1.5"
          />

          {/* --- PECHO BLANCO NIEVE CON PLUMITAS MOTEADAS DE GA'HOOLE --- */}
          <path
            d="M 68 114 Q 110 106 152 114 Q 156 178 110 187 Q 64 178 68 114 Z"
            fill="url(#snowBelly)"
          />
          {/* Bufanda / Insignia Ejecutiva Guinda BTS en el cuello */}
          <path
            d="M 74 117 Q 110 129 146 117 Q 140 127 110 133 Q 80 127 74 117 Z"
            fill="url(#btsBurgundy)"
          />
          <circle cx="110" cy="125" r="4" fill="url(#guardianGold)" />

          {/* Motitas características de lechuza blanca */}
          <circle cx="92" cy="142" r="1.6" fill="#b0926a" />
          <circle cx="110" cy="140" r="1.6" fill="#b0926a" />
          <circle cx="128" cy="142" r="1.6" fill="#b0926a" />
          <circle cx="85" cy="156" r="1.5" fill="#b0926a" />
          <circle cx="102" cy="154" r="1.6" fill="#b0926a" />
          <circle cx="118" cy="154" r="1.6" fill="#b0926a" />
          <circle cx="135" cy="156" r="1.5" fill="#b0926a" />
          <circle cx="97" cy="170" r="1.4" fill="#b0926a" />
          <circle cx="123" cy="170" r="1.4" fill="#b0926a" />

          {/* --- CABEZA ARTICULADA (Se inclina curiosa siguiendo tu mouse como un búho real) --- */}
          <g
            style={{
              transform: `rotate(${headRotateZ}deg)`,
              transformOrigin: '110px 86px',
              transition: 'transform 0.15s ease-out',
            }}
          >
            {/* Disco facial en forma de corazón (Soren - Ga'Hoole) */}
            <path
              d="M 110 56
                 C 94 40, 60 47, 60 79
                 C 60 106, 87 120, 110 128
                 C 133 120, 160 106, 160 79
                 C 160 47, 126 40, 110 56 Z"
              fill="url(#heartFaceDisc)"
              stroke="#c9ab82"
              strokeWidth="2.2"
            />
            <path
              d="M 110 60
                 C 95 46, 65 51, 65 79
                 C 65 103, 89 115, 110 123
                 C 131 115, 155 103, 155 79
                 C 155 51, 125 46, 110 60 Z"
              fill="none"
              stroke="#dfc7a7"
              strokeWidth="1"
              strokeDasharray="2 3"
            />

            {/* Corona con joya Guinda-Morado BTS */}
            <path
              d="M 95 45 L 110 31 L 125 45 L 110 54 Z"
              fill="url(#guardianGold)"
            />
            <circle cx="110" cy="43" r="3.2" fill="#6E2564" />

            {/* --- OJOS VIVOS CON PARPADEO NATURAL --- */}
            <g transform={`translate(${eyeX}, ${eyeY})`}>
              {/* Cuencas suaves */}
              <circle cx="88" cy="84" r="15.5" fill="#e7d6c1" />
              <circle cx="132" cy="84" r="15.5" fill="#e7d6c1" />

              {isBlinking ? (
                <>
                  {/* Párpados cerrados al parpadear */}
                  <path
                    d="M 74 84 Q 88 92 102 84"
                    fill="none"
                    stroke="#8c6d46"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 118 84 Q 132 92 146 84"
                    fill="none"
                    stroke="#8c6d46"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </>
              ) : (
                <>
                  {/* Iris: Guinda-Ciruela brillante al auditar, Ámbar Dorado en reposo */}
                  <circle
                    cx="88"
                    cy="84"
                    r="13.5"
                    fill={effectiveState === 'thinking' ? '#862E78' : '#d97706'}
                  />
                  <circle
                    cx="132"
                    cy="84"
                    r="13.5"
                    fill={effectiveState === 'thinking' ? '#862E78' : '#d97706'}
                  />

                  {/* Anillo luminoso interno */}
                  <circle
                    cx="88"
                    cy="84"
                    r="11"
                    fill="none"
                    stroke={effectiveState === 'thinking' ? '#e879f9' : '#fbbf24'}
                    strokeWidth="1.5"
                  />
                  <circle
                    cx="132"
                    cy="84"
                    r="11"
                    fill="none"
                    stroke={effectiveState === 'thinking' ? '#e879f9' : '#fbbf24'}
                    strokeWidth="1.5"
                  />

                  {/* Pupila */}
                  <circle cx="88" cy="84" r="8" fill="#090d16" />
                  <circle cx="132" cy="84" r="8" fill="#090d16" />

                  {/* Brillos vivos en los ojos */}
                  <circle cx="84" cy="79" r="4" fill="#ffffff" />
                  <circle cx="92" cy="88" r="1.8" fill="#ffffff" />
                  <circle cx="128" cy="79" r="4" fill="#ffffff" />
                  <circle cx="136" cy="88" r="1.8" fill="#ffffff" />
                </>
              )}
            </g>

            {/* Lentes finos dorados */}
            <circle cx="88" cy="84" r="19" fill="none" stroke="url(#guardianGold)" strokeWidth="2.4" />
            <circle cx="132" cy="84" r="19" fill="none" stroke="url(#guardianGold)" strokeWidth="2.4" />
            <path d="M 107 84 Q 110 80 113 84" fill="none" stroke="url(#guardianGold)" strokeWidth="2.4" strokeLinecap="round" />

            {/* Pico de lechuza */}
            <path
              d="M 105 92 Q 110 89 115 92 L 110 107 Z"
              fill="#eab308"
              stroke="#b45309"
              strokeWidth="1"
            />
          </g>

          {/* --- PATITAS Y GARRITAS CAMINANDO SOBRE LA RAMA --- */}
          <g className="foot-left-walk">
            <rect x="87" y="185" width="6" height="9" rx="3" fill="#d97706" />
            <ellipse cx="90" cy="195" rx="9" ry="4.5" fill="#d97706" stroke="#92400e" strokeWidth="0.8" />
          </g>
          <g className="foot-right-walk">
            <rect x="127" y="185" width="6" height="9" rx="3" fill="#d97706" />
            <ellipse cx="130" cy="195" rx="9" ry="4.5" fill="#d97706" stroke="#92400e" strokeWidth="0.8" />
          </g>
          </g>
        </svg>
      </div>
    </div>
  );
}

/**
 * Avatar interactivo con SOLO la cabeza real de Ollie (sin cuerpo).
 * Parpadea, mueve el pico como si estuviera hablando al responder o al pasar el mouse,
 * e inclina ligeramente la mirada.
 */
export function OllieAvatar({
  isTalking = false,
  speakOnMount = false,
}: {
  isTalking?: boolean;
  speakOnMount?: boolean;
}) {
  const [blinking, setBlinking] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [mountedSpeaking, setMountedSpeaking] = useState(speakOnMount);

  useEffect(() => {
    if (!speakOnMount) return;
    const timer = setTimeout(() => setMountedSpeaking(false), 3200);
    return () => clearTimeout(timer);
  }, [speakOnMount]);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    const loopBlink = () => {
      timeoutId = setTimeout(() => {
        setBlinking(true);
        setTimeout(() => {
          setBlinking(false);
          loopBlink();
        }, 140);
      }, 2200 + Math.random() * 2600);
    };
    loopBlink();
    return () => clearTimeout(timeoutId);
  }, []);

  const talkingNow = isTalking || hovered || mountedSpeaking;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title="¡Hoot! Pasa el cursor sobre Ollie para verlo hablar"
      className={`relative w-10 h-10 rounded-2xl bg-gradient-to-b from-[#1d1226] to-[#0f1526] border ${
        talkingNow
          ? 'border-fuchsia-400 shadow-lg shadow-[#6E2564]/40 scale-105'
          : 'border-[#6E2564]/50 shadow-md'
      } flex items-center justify-center shrink-0 overflow-visible transition-all duration-200 cursor-pointer`}
    >
      <style jsx>{`
        @keyframes headTalkBob {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
          }
          25% {
            transform: translateY(-1.5px) rotate(-3deg);
          }
          75% {
            transform: translateY(-1px) rotate(3deg);
          }
        }
        @keyframes beakMouthOpen {
          0%, 100% {
            transform: scaleY(0.15);
          }
          50% {
            transform: scaleY(1);
          }
        }
        .ollie-head-talking {
          animation: headTalkBob 0.45s ease-in-out infinite;
          transform-origin: 110px 82px;
        }
        .ollie-mouth-talking {
          animation: beakMouthOpen 0.24s ease-in-out infinite;
          transform-origin: 110px 98px;
        }
      `}</style>

      {/* Ondas de voz sutiles cuando Ollie está hablando */}
      {talkingNow && (
        <span className="absolute -top-1 -right-1 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-fuchsia-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-[#6E2564] border border-fuchsia-200" />
        </span>
      )}

      <svg viewBox="50 28 120 105" className="w-9 h-9 overflow-visible">
        <defs>
          <linearGradient id="avatarHeadCrown" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fffdf9" />
            <stop offset="65%" stopColor="#f7efe2" />
            <stop offset="100%" stopColor="#e8dac5" />
          </linearGradient>
          <radialGradient id="avatarFaceDisc" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="78%" stopColor="#fdf9f2" />
            <stop offset="100%" stopColor="#e6d5be" />
          </radialGradient>
          <linearGradient id="avatarGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
        </defs>

        <g className={talkingNow ? 'ollie-head-talking' : ''}>
          {/* Domo de la cabeza de lechuza blanca */}
          <ellipse cx="110" cy="78" rx="48" ry="44" fill="url(#avatarHeadCrown)" />

          {/* Disco facial en forma de corazón */}
          <path
            d="M 110 54
               C 94 38, 60 45, 60 78
               C 60 105, 87 119, 110 126
               C 133 119, 160 105, 160 78
               C 160 45, 126 38, 110 54 Z"
            fill="url(#avatarFaceDisc)"
            stroke="#c9ab82"
            strokeWidth="2.4"
          />

          {/* Insignia superior dorada con joya Guinda-Morado BTS */}
          <path d="M 95 44 L 110 30 L 125 44 L 110 53 Z" fill="url(#avatarGold)" />
          <circle cx="110" cy="42" r="3.5" fill="#6E2564" />

          {/* Ojos expresivos con parpadeo */}
          <circle cx="88" cy="82" r="15" fill="#e7d6c1" />
          <circle cx="132" cy="82" r="15" fill="#e7d6c1" />

          {blinking ? (
            <>
              <path
                d="M 74 82 Q 88 90 102 82"
                fill="none"
                stroke="#8c6d46"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d="M 118 82 Q 132 90 146 82"
                fill="none"
                stroke="#8c6d46"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <circle cx="88" cy="82" r="13" fill={talkingNow ? '#862E78' : '#d97706'} />
              <circle cx="132" cy="82" r="13" fill={talkingNow ? '#862E78' : '#d97706'} />
              <circle cx="88" cy="82" r="7.8" fill="#090d16" />
              <circle cx="132" cy="82" r="7.8" fill="#090d16" />
              <circle cx="84" cy="77" r="3.8" fill="#ffffff" />
              <circle cx="128" cy="77" r="3.8" fill="#ffffff" />
            </>
          )}

          {/* Lentes dorados */}
          <circle cx="88" cy="82" r="18.5" fill="none" stroke="url(#avatarGold)" strokeWidth="2.6" />
          <circle cx="132" cy="82" r="18.5" fill="none" stroke="url(#avatarGold)" strokeWidth="2.6" />
          <path d="M 106.5 82 Q 110 78 113.5 82" fill="none" stroke="url(#avatarGold)" strokeWidth="2.6" />

          {/* Pico articulado que se abre y cierra cuando Ollie habla */}
          {talkingNow && (
            <ellipse
              cx="110"
              cy="101"
              rx="4.8"
              ry="6.5"
              fill="#5B1F56"
              stroke="#fbbf24"
              strokeWidth="0.9"
              className="ollie-mouth-talking"
            />
          )}
          <path
            d={
              talkingNow
                ? 'M 104 91 Q 110 88 116 91 L 110 101 Z'
                : 'M 105 91 Q 110 88 115 91 L 110 105 Z'
            }
            fill="#eab308"
            stroke="#b45309"
            strokeWidth="1.1"
          />
        </g>
      </svg>
    </div>
  );
}
