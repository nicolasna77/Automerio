import { useCurrentFrame } from "remotion";
import { Phone as PhoneIcon, PhoneOff } from "lucide-react";
import { LOGO_MARK_PATH, LOGO_MARK_TRANSFORM, LOGO_TILE_RADIUS } from "../../src/lib/brand-mark";
import { Card, Phone, Stage, useIsPortrait } from "./ui";
import { RADIUS, color, mono, progress, rise, sans } from "./theme";

// Données de démonstration, fictives : un plombier, Plomberie Martin, et son
// client, M. Durand. Semaine du lundi 7 décembre 2026.
const CALLER = "M. Durand";
const CALLER_NUMBER = "06 12 34 56 78";
const BUSINESS = "Plomberie Martin";

// --- 1. Le téléphone sonne --------------------------------------------------

export function IncomingCall() {
  const frame = useCurrentFrame();
  return (
    <Stage step={1} meta="08:12" caption="Vous êtes sur un chantier, votre téléphone sonne" visualWidth={320}>
      <div style={rise(frame, 6, 24)}>
        <Phone>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", height: "100%", paddingTop: 96 }}>
            <div style={{ position: "relative", width: 96, height: 96 }}>
              {/* Ondes de sonnerie : l'appel est en cours, la boucle a un sens. */}
              {[0, 15].map((offset) => {
                const t = ((frame + offset) % 30) / 30;
                return (
                  <div
                    key={offset}
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: 48,
                      border: `2px solid ${color.primary}`,
                      opacity: 0.5 * (1 - t),
                      transform: `scale(${1 + t * 0.7})`,
                    }}
                  />
                );
              })}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 48,
                  background: color.muted,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 36,
                  fontWeight: 500,
                  color: color.mutedForeground,
                }}
              >
                MD
              </div>
            </div>
            <div style={{ marginTop: 32, fontSize: 16, color: color.mutedForeground }}>Appel entrant</div>
            <div style={{ marginTop: 8, fontFamily: mono, fontSize: 24, color: color.foreground, fontVariantNumeric: "tabular-nums" }}>
              {CALLER_NUMBER}
            </div>
            <div style={{ marginTop: "auto", marginBottom: 56, display: "flex", gap: 88 }}>
              <RoundButton background="#b91c1c">
                <PhoneOff size={26} color="#ffffff" strokeWidth={1.75} />
              </RoundButton>
              <RoundButton background={color.primary}>
                <PhoneIcon size={26} color="#ffffff" strokeWidth={1.75} />
              </RoundButton>
            </div>
          </div>
        </Phone>
      </div>
    </Stage>
  );
}

function RoundButton({ background, children }: { background: string; children: React.ReactNode }) {
  return (
    <div style={{ width: 64, height: 64, borderRadius: 32, background, display: "flex", alignItems: "center", justifyContent: "center" }}>
      {children}
    </div>
  );
}

// --- 2. L'assistant décroche -----------------------------------------------

const DIALOGUE: { who: "caller" | "assistant"; text: string; at: number }[] = [
  { who: "assistant", text: `${BUSINESS}, bonjour. Que puis-je faire pour vous ?`, at: 14 },
  { who: "caller", text: "J'ai une fuite sous l'évier. Vous pouvez passer ?", at: 52 },
  { who: "assistant", text: "Je regarde l'agenda. Jeudi à 14 h, cela vous convient ?", at: 96 },
  { who: "caller", text: "Parfait, merci.", at: 140 },
];

export function AssistantAnswers() {
  const frame = useCurrentFrame();
  const seconds = Math.floor(frame / 30) + 3;
  return (
    <Stage step={2} meta="08:12" caption="L'assistant décroche et répond à votre place" visualWidth={520}>
      <Card width={520} style={rise(frame, 6, 24)}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "16px 20px", borderBottom: `1px solid ${color.border}` }}>
          <span style={{ width: 8, height: 8, borderRadius: 4, background: color.primary }} />
          <span style={{ fontSize: 16, fontWeight: 500 }}>Appel en cours</span>
          <Wave frame={frame} />
          <span style={{ marginLeft: "auto", fontFamily: mono, fontSize: 15, color: color.mutedForeground, fontVariantNumeric: "tabular-nums" }}>
            00:{String(seconds).padStart(2, "0")}
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: 20, minHeight: 400 }}>
          {DIALOGUE.map((line) => {
            const mine = line.who === "assistant";
            return (
              <div key={line.at} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "80%", ...rise(frame, line.at, 12) }}>
                <div style={{ fontSize: 13, color: color.mutedForeground, marginBottom: 6, textAlign: mine ? "right" : "left" }}>
                  {mine ? "Assistant" : CALLER}
                </div>
                <div
                  style={{
                    padding: "12px 16px",
                    borderRadius: 16,
                    borderTopRightRadius: mine ? 4 : 16,
                    borderTopLeftRadius: mine ? 16 : 4,
                    background: mine ? "rgba(21,128,61,0.1)" : color.muted,
                    fontSize: 17,
                    lineHeight: 1.4,
                  }}
                >
                  {line.text}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </Stage>
  );
}

function Wave({ frame }: { frame: number }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 3, height: 20 }}>
      {[0, 1, 2, 3, 4].map((i) => {
        const h = 6 + 12 * Math.abs(Math.sin(frame / 5 + i * 1.3));
        return <span key={i} style={{ width: 3, height: h, borderRadius: 2, background: color.primary, opacity: 0.7 }} />;
      })}
    </div>
  );
}

// --- 3. Le résumé dans le tableau de bord -----------------------------------

const SUMMARY: { label: string; value: string }[] = [
  { label: "Motif", value: "Fuite sous l'évier de la cuisine" },
  { label: "Résumé", value: "Fuite active, l'eau est coupée. Souhaite un passage rapide." },
  { label: "Suite à donner", value: "Rendez-vous pris jeudi 10 décembre à 14 h" },
];

export function CallSummary() {
  const frame = useCurrentFrame();
  return (
    <Stage step={3} meta="08:14" caption="Le résumé de l'appel arrive dans votre tableau de bord" visualWidth={540}>
      <Card width={540} style={rise(frame, 6, 24)}>
        <div style={{ padding: "20px 24px", borderBottom: `1px solid ${color.border}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 22, fontWeight: 500 }}>Appel de {CALLER}</span>
            <span
              style={{
                marginLeft: "auto",
                padding: "4px 10px",
                borderRadius: RADIUS,
                background: "rgba(180,83,9,0.1)",
                color: color.attention,
                fontSize: 14,
                fontWeight: 500,
                ...rise(frame, 40, 6),
              }}
            >
              Urgent
            </span>
          </div>
          <div style={{ marginTop: 6, fontFamily: mono, fontSize: 15, color: color.mutedForeground, fontVariantNumeric: "tabular-nums" }}>
            08:12 · 1 min 48 · {CALLER_NUMBER}
          </div>
        </div>
        <dl style={{ margin: 0, padding: "8px 24px 20px" }}>
          {SUMMARY.map((row, i) => (
            <div
              key={row.label}
              style={{ padding: "14px 0", borderTop: i === 0 ? "none" : `1px solid ${color.border}`, ...rise(frame, 18 + i * 14, 10) }}
            >
              <dt style={{ fontSize: 14, color: color.mutedForeground }}>{row.label}</dt>
              <dd style={{ margin: "4px 0 0", fontSize: 18, lineHeight: 1.4 }}>{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </Stage>
  );
}

// --- 4. Le rendez-vous dans l'agenda ----------------------------------------

const DAYS = ["Lun 7", "Mar 8", "Mer 9", "Jeu 10", "Ven 11"];
const FIRST_HOUR = 8;
const HOURS = 10; // 8 h → 18 h
const ROW = 34;
const EXISTING: { day: number; from: number; to: number; label: string }[] = [
  { day: 0, from: 9, to: 12, label: "Chantier Leroy" },
  { day: 1, from: 14, to: 17, label: "Salle de bain" },
  { day: 2, from: 8, to: 12, label: "Chantier Leroy" },
  { day: 3, from: 9, to: 11, label: "Devis chaudière" },
  { day: 4, from: 10, to: 12, label: "Entretien" },
];

export function CalendarBooking() {
  const frame = useCurrentFrame();
  const placed = progress(frame, 30, 22);
  return (
    <Stage step={4} meta="08:14" caption="Le créneau est réservé dans votre agenda" visualWidth={620}>
      <Card width={620} style={rise(frame, 6, 24)}>
        <div style={{ padding: "16px 20px", borderBottom: `1px solid ${color.border}`, fontSize: 18, fontWeight: 500 }}>
          Semaine du 7 décembre
        </div>
        <div style={{ display: "grid", gridTemplateColumns: `48px repeat(${DAYS.length}, 1fr)`, padding: "12px 16px 16px" }}>
          <div />
          {DAYS.map((day, i) => (
            <div
              key={day}
              style={{
                textAlign: "center",
                fontSize: 14,
                paddingBottom: 10,
                color: i === 3 && placed > 0.5 ? color.primary : color.mutedForeground,
                fontWeight: i === 3 ? 500 : 400,
              }}
            >
              {day}
            </div>
          ))}
          <div>
            {Array.from({ length: HOURS }, (_, h) => (
              <div key={h} style={{ height: ROW, fontFamily: mono, fontSize: 12, color: color.mutedForeground, transform: "translateY(-7px)" }}>
                {String(FIRST_HOUR + h).padStart(2, "0")}:00
              </div>
            ))}
          </div>
          {DAYS.map((day, d) => (
            <div key={day} style={{ position: "relative", height: HOURS * ROW, borderLeft: `1px solid ${color.border}` }}>
              {Array.from({ length: HOURS }, (_, h) => (
                <div key={h} style={{ position: "absolute", left: 0, right: 0, top: h * ROW, borderTop: `1px solid ${color.border}`, opacity: 0.6 }} />
              ))}
              {EXISTING.filter((e) => e.day === d).map((e) => (
                <Event key={e.label} from={e.from} to={e.to} label={e.label} />
              ))}
              {d === 3 && (
                <div style={{ position: "absolute", inset: 0, opacity: placed, transform: `translateY(${(1 - placed) * -24}px)` }}>
                  <Event from={14} to={16} label={CALLER} detail="Fuite" accent />
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>
    </Stage>
  );
}

function Event({ from, to, label, detail, accent = false }: { from: number; to: number; label: string; detail?: string; accent?: boolean }) {
  return (
    <div
      style={{
        position: "absolute",
        left: 4,
        right: 4,
        top: (from - FIRST_HOUR) * ROW + 2,
        height: (to - from) * ROW - 4,
        borderRadius: 6,
        padding: "4px 8px",
        background: accent ? color.primary : color.muted,
        color: accent ? color.primaryForeground : color.mutedForeground,
        fontSize: 12,
        lineHeight: 1.3,
        overflow: "hidden",
      }}
    >
      <div style={{ fontFamily: mono, fontVariantNumeric: "tabular-nums" }}>{String(from).padStart(2, "0")}:00</div>
      <div style={{ fontWeight: accent ? 500 : 400 }}>
        {label}
        {detail ? ` · ${detail}` : ""}
      </div>
    </div>
  );
}

// --- 5. Le SMS au client ----------------------------------------------------

const SMS: { at: number; time: string; text: string }[] = [
  { at: 14, time: "Lun. 08:15", text: `Bonjour ${CALLER}, votre rendez-vous est confirmé jeudi 10 décembre à 14 h. ${BUSINESS}` },
  { at: 62, time: "Mer. 17:00", text: `Rappel : ${BUSINESS} passe demain jeudi à 14 h.` },
];

export function CustomerSms() {
  const frame = useCurrentFrame();
  return (
    <Stage step={5} meta="08:15" caption="Votre client reçoit un SMS de confirmation, puis un rappel la veille" visualWidth={320}>
      <div style={rise(frame, 6, 24)}>
        <Phone>
          <div style={{ padding: "48px 16px 16px", borderBottom: `1px solid ${color.border}`, textAlign: "center", background: color.card }}>
            <div style={{ fontSize: 15, fontWeight: 500 }}>{BUSINESS}</div>
            <div style={{ fontSize: 12, color: color.mutedForeground, marginTop: 2 }}>SMS</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 16, padding: 16 }}>
            {SMS.map((sms) => (
              <div key={sms.at} style={rise(frame, sms.at, 12)}>
                <div style={{ fontFamily: mono, fontSize: 11, color: color.mutedForeground, textAlign: "center", marginBottom: 8 }}>{sms.time}</div>
                <div
                  style={{
                    maxWidth: "85%",
                    padding: "10px 14px",
                    borderRadius: 16,
                    borderTopLeftRadius: 4,
                    background: color.card,
                    border: `1px solid ${color.border}`,
                    fontSize: 14,
                    lineHeight: 1.4,
                  }}
                >
                  {sms.text}
                </div>
              </div>
            ))}
          </div>
        </Phone>
      </div>
    </Stage>
  );
}

// --- 6. Fin -----------------------------------------------------------------

export function Outro() {
  const frame = useCurrentFrame();
  const portrait = useIsPortrait();
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        padding: portrait ? 96 : 160,
        fontFamily: sans,
        color: color.foreground,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20, ...rise(frame, 0, 16) }}>
        <Mark size={88} />
        <span style={{ fontSize: 80, fontWeight: 600, letterSpacing: "-0.02em" }}>Automerio</span>
      </div>
      <div
        style={{
          marginTop: 48,
          maxWidth: 1100,
          fontSize: portrait ? 64 : 60,
          lineHeight: 1.15,
          fontWeight: 500,
          letterSpacing: "-0.02em",
          textWrap: "balance",
          ...rise(frame, 12, 20),
        }}
      >
        Vos appels et vos messages ont une réponse
      </div>
      <div style={{ marginTop: 28, fontSize: 30, color: color.mutedForeground, ...rise(frame, 24, 16) }}>
        Installé par notre équipe, sans engagement
      </div>
      <div
        style={{
          marginTop: 56,
          padding: "18px 32px",
          borderRadius: RADIUS,
          background: color.primary,
          color: color.primaryForeground,
          fontFamily: mono,
          fontSize: 30,
          ...rise(frame, 36, 16),
        }}
      >
        automerio.fr
      </div>
    </div>
  );
}

export function Mark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} aria-hidden="true">
      <rect width="256" height="256" rx={LOGO_TILE_RADIUS} fill={color.primary} />
      <path d={LOGO_MARK_PATH} transform={LOGO_MARK_TRANSFORM} fill={color.primaryForeground} />
    </svg>
  );
}
