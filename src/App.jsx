import { useState, useEffect, useRef, createContext, useContext } from "react";
import {
  SEED_STAFF, SEED_MINISTRIES, SEED_LIFE_GROUPS,
  SEED_PRAYER, SEED_EVENTS, SEED_TRANSACTIONS,
  SEED_CAMPAIGNS, SEED_ANNOUNCEMENTS, BUDGETS,
  LG_MEETINGS, LG_ATTENDANCE, MINISTRY_ROSTERS, DEACON_FAMILIES,
  PAYROLL, BUDGET_HISTORY, GIVING_HISTORY, FAMILY_DETAILS,
  WORSHIP_WEEKLY, LG_WEEKLY, FM_WEEKLY
} from "./data.js";

// ── Persistent storage hook ───────────────────────────────────────────────────
function useStored(key, defaultValue) {
  const [value, setValue] = useState(() => {
    try {
      if (window.storage) {
        const s = window.storage.getItem(key);
        return s !== null ? JSON.parse(s) : defaultValue;
      }
    } catch {}
    try {
      const s = localStorage.getItem(key);
      return s !== null ? JSON.parse(s) : defaultValue;
    } catch {}
    return defaultValue;
  });
  useEffect(() => {
    try { if (window.storage) { window.storage.setItem(key, JSON.stringify(value)); return; } } catch {}
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }, [key, value]);
  return [value, setValue];
}

const C = {
  bg: "#f0f4f8", surface: "#ffffff", card: "#ffffff", border: "#d1dce8",
  accent: "#1e3a5f", accent2: "#2c5282", gold: "#d97706", green: "#059669",
  red: "#dc2626", purple: "#7c3aed", pink: "#db2777", text: "#1e293b",
  muted: "#64748b", dim: "#475569",
};


const fmt$ = n => "$" + Number(n).toLocaleString();

// Phone numbers always display as (XXX) XXX-XXXX; formats progressively while typing.
const fmtPhone = (raw) => {
  if (!raw) return "";
  let digits = String(raw).replace(/\D/g, "");
  if (digits.length === 11 && digits[0] === "1") digits = digits.slice(1);
  if (digits.length === 7) digits = "817" + digits; // legacy numbers stored without area code
  digits = digits.slice(0, 10);
  if (digits.length === 0) return "";
  if (digits.length <= 3) return "(" + digits;
  if (digits.length <= 6) return "(" + digits.slice(0, 3) + ") " + digits.slice(3);
  return "(" + digits.slice(0, 3) + ") " + digits.slice(3, 6) + "-" + digits.slice(6);
};

// Which deacon shepherds the families of each life group
const GROUP_DEACON = {
  "Russell LifeGroup":  "Harold Simmons",
  "Keaton LifeGroup":   "Walter Green",
  "Jennings LifeGroup":  "Frank Delgado",
  "Love LifeGroup":      "Curtis Boyd",
  "Barnes LifeGroup":    "Leon Ashworth",
  "Smith LifeGroup":     "Walter Green",
  "Snow LifeGroup":      "Ray Whitfield",
  "Dickinson LifeGroup": "Curtis Boyd",
  "Saathoff LifeGroup":  "Leon Ashworth",
};
const fmtPct = (a, b) => b ? Math.round((a / b) * 100) + "%" : "0%";
const today = () => new Date().toISOString().slice(0, 10);
// Compact zero-padded date for tight tables: 01/08/26
const fmtDateShort = (d) => {
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[2]}/${m[3]}/${m[1].slice(2)}` : fmtDate(d);
};

// All dates display as MM/DD/YYYY, always.
const fmtDate = (d) => {
  if (!d) return "";
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${+m[2]}/${+m[3]}/${m[1]}`;
  const p = new Date(d);
  if (isNaN(p)) return d;
  return (p.getMonth() + 1) + "/" + p.getDate() + "/" + p.getFullYear();
};

// ── Universal person card: click any name, anywhere ──────────────────────────
const PersonCtx = createContext(null);

function PName({ name, style = {}, children }) {
  const openPerson = useContext(PersonCtx);
  if (!name || !openPerson) return <span style={style}>{children || name}</span>;
  return (
    <span className="pname" onClick={e => { e.stopPropagation(); openPerson(name); }}
      style={{ cursor: "pointer", ...style }} title={"View " + name}>
      {children || name}
    </span>
  );
}

function Badge({ label, color = C.accent }) {
  return (
    <span style={{ background: color + "10", color, border: `1px solid ${color}33`, borderRadius: 5, padding: "2px 10px", fontSize: 12, fontWeight: 600, letterSpacing: 0.2, whiteSpace: "nowrap" }}>
      {label}
    </span>
  );
}

// Professional line-style SVG icons, keyed by the emoji they replace.
// Unknown glyphs fall back to rendering the emoji itself.
const ICON_PATHS = {
  "🏠": "M3 10.5 12 3l9 7.5 M5 9.5V21h14V9.5 M9.5 21v-6h5v6",
  "📅": "M8 2v4 M16 2v4 M3 9h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  "⛪": "M12 3v4 M10 5h4 M6 21V11l6-4.5 6 4.5v10 M4 21h16 M10 21v-4.5h4V21",
  "💰": "M12 3v18 M16.5 6.5H10a2.75 2.75 0 0 0 0 5.5h4a2.75 2.75 0 0 1 0 5.5H7",
  "👔": "M4 8h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z M8.5 8V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v2",
  "📢": "M4 10v4h3.5l5 4.5v-13L7.5 10H4z M15.5 9.5a4 4 0 0 1 0 5 M18 7a7.5 7.5 0 0 1 0 10",
  "📣": "M4 10v4h3.5l5 4.5v-13L7.5 10H4z M15.5 9.5a4 4 0 0 1 0 5 M18 7a7.5 7.5 0 0 1 0 10",
  "👥": "M16.5 21v-2a4 4 0 0 0-4-4h-6a4 4 0 0 0-4 4v2 M9.5 11a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5 M21.5 21v-2a4 4 0 0 0-3-3.87 M15 3.63a3.75 3.75 0 0 1 0 7.25",
  "✅": "M21.5 11.2V12a9.5 9.5 0 1 1-5.6-8.65 M21.5 4.5 12 14l-2.75-2.75",
  "🏖": "M12 21.5a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19z M12 6.5V12l3.5 3.5",
  "🙏": "M20.6 5a5.3 5.3 0 0 0-7.5 0L12 6.1 10.9 5a5.3 5.3 0 0 0-7.5 7.5l1.1 1.1L12 21l7.5-7.4 1.1-1.1a5.3 5.3 0 0 0 0-7.5z",
  "📈": "M22 7l-8.5 8.5-4.5-4.5L2 18 M16.5 7H22v5.5",
  "📉": "M22 17l-8.5-8.5-4.5 4.5L2 6 M16.5 17H22v-5.5",
  "📊": "M18 20V10 M12 20V4 M6 20v-6",
  "🏢": "M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16 M3 21h18 M9.5 7h1 M14 7h1 M9.5 11h1 M14 11h1 M9.5 15h1 M14 15h1",
  "📝": "M11.5 4.5H5a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h12.5a2 2 0 0 0 2-2v-6.5 M17.9 2.9a2.2 2.2 0 0 1 3.1 3.1L12 15l-4.2 1.1L9 12 17.9 2.9z",
  "🟢": "M21.5 12h-4l-3 8.5-5-17-3 8.5h-4",
  "👁": "M2 12s3.75-7.5 10-7.5S22 12 22 12s-3.75 7.5-10 7.5S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  "📧": "M4 4.5h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2z M21.5 7 12 13.5 2.5 7",
  "🚨": "M12 9.5v4 M12 17h.01 M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  "⭐": "M12 2.5l2.9 5.9 6.6.95-4.75 4.6 1.1 6.55L12 17.4l-5.85 3.1 1.1-6.55L2.5 9.35l6.6-.95L12 2.5z",
};

function Icon({ glyph, size = 20, color = "currentColor", strokeWidth = 1.7 }) {
  const d = ICON_PATHS[glyph];
  if (!d) return <span style={{ fontSize: size, lineHeight: 1 }}>{glyph}</span>;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color}
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}>
      <path d={d} />
    </svg>
  );
}

function StatCard({ icon, label, value, sub, color = C.accent, onClick }) {
  const [hov, setHov] = useState(false);
  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: C.card, border: `1px solid ${hov && onClick ? color : C.border}`,
        borderRadius: 10, padding: "18px 20px", display: "flex", flexDirection: "column", gap: 12,
        cursor: onClick ? "pointer" : "default",
        transform: hov && onClick ? "translateY(-2px)" : "none",
        boxShadow: hov && onClick ? "0 8px 24px rgba(15,23,42,0.10)" : "0 1px 3px rgba(15,23,42,0.05)",
        transition: "all 0.15s ease",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ width: 36, height: 36, borderRadius: 8, background: color + "14", display: "flex", alignItems: "center", justifyContent: "center", color }}>
          <Icon glyph={icon} size={18} />
        </div>
        {sub && <span style={{ fontSize: 11.5, color, background: color + "14", padding: "3px 9px", borderRadius: 5, fontWeight: 600 }}>{sub}</span>}
      </div>
      <div>
        <div style={{ fontSize: 29, fontWeight: 700, color: C.text, lineHeight: 1.05, letterSpacing: "-0.02em" }}>{value}</div>
        <div style={{ fontSize: 14, color: C.muted, fontWeight: 500, marginTop: 4 }}>{label}</div>
      </div>
      {onClick && <div style={{ fontSize: 13, color, fontWeight: 600, letterSpacing: "0.02em" }}>View →</div>}
    </div>
  );
}

function ProgressBar({ value, max, color = C.accent }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div style={{ background: C.border, borderRadius: 99, height: 12, overflow: "hidden" }}>
      <div style={{ width: pct + "%", height: "100%", background: pct > 85 ? C.red : color, borderRadius: 99, transition: "width .4s" }} />
    </div>
  );
}

function Modal({ title, onClose, children, width = 640 }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "#000b", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center" }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20, width, maxWidth: "95vw", maxHeight: "92vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h2 style={{ fontSize: 19, fontWeight: 700, color: C.text }}>{title}</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, fontSize: 22, cursor: "pointer", lineHeight: 1 }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {label && <label style={{ fontSize: 12, fontWeight: 600, color: C.muted, textTransform: "uppercase", letterSpacing: 1 }}>{label}</label>}
      {children}
    </div>
  );
}

const inputStyle = { background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 13px", color: C.text, fontSize: 15, outline: "none", width: "100%" };

function Inp({ label, ...props }) {
  return <Field label={label}><input {...props} style={{ ...inputStyle, ...props.style }} /></Field>;
}

function Sel({ label, children, ...props }) {
  return <Field label={label}><select {...props} style={{ ...inputStyle, ...props.style }}>{children}</select></Field>;
}

// Multi-pick chips: toggles values in a comma-separated string
function MultiPick({ label, value, options, onChange }) {
  const picked = (value || "").split(",").map(s => s.trim()).filter(Boolean);
  options = [...options, ...picked.filter(p => !options.includes(p))];
  const toggle = opt => {
    const next = picked.includes(opt) ? picked.filter(p => p !== opt) : [...picked, opt];
    onChange(next.join(", "));
  };
  return (
    <Field label={label}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {options.map(opt => {
          const on = picked.includes(opt);
          return (
            <button key={opt} type="button" onClick={() => toggle(opt)}
              style={{ background: on ? C.accent : C.bg, color: on ? "#fff" : C.muted, border: `1px solid ${on ? C.accent : C.border}`, borderRadius: 8, padding: "7px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
              {on ? "✓ " : ""}{opt}
            </button>
          );
        })}
      </div>
    </Field>
  );
}

function Txt({ label, ...props }) {
  return <Field label={label}><textarea {...props} style={{ ...inputStyle, minHeight: 90, resize: "vertical", ...props.style }} /></Field>;
}

function Btn({ children, onClick, color = C.accent, outline, small, danger, style = {} }) {
  return (
    <button onClick={onClick} style={{ background: danger ? C.red : outline ? "transparent" : color, border: outline ? `2px solid ${color}` : danger ? `2px solid ${C.red}` : "none", color: outline ? color : "#fff", borderRadius: 8, padding: small ? "6px 14px" : "9px 18px", fontWeight: 600, fontSize: small ? 13.5 : 14.5, cursor: "pointer", ...style }}>
      {children}
    </button>
  );
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
function Dashboard({ staff, ministries, transactions, events, campaigns, prayerRequests, lifeGroups, setTab, showFinance = true }) {
  const income  = transactions.filter(t => t.type === "Income").reduce((s, t)  => s + t.amount, 0);
  const expense = transactions.filter(t => t.type === "Expense").reduce((s, t) => s + t.amount, 0);
  const upcoming = events.filter(e => e.date >= today()).sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || ""));
  const totalMembers = ministries.reduce((s, m) => s + m.members, 0);
  const lgMembers = lifeGroups.reduce((s, g) => s + g.members.length, 0);
  const activePrayers = prayerRequests.filter(p => p.status === "Active" || p.status === "Ongoing").length;
  // Active prayer requests grouped by life group (2 most recent per group), each with its deacon
  const activeByGroup = lifeGroups
    .map(g => [g.name, prayerRequests
      .filter(p => (p.status === "Active" || p.status === "Ongoing") && p.group === g.name)
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, 2)])
    .filter(([, list]) => list.length > 0);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <h1 style={{ fontSize: 23, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>Dashboard</h1>
      </div>

      {/* People stats — full width, prominent */}
      <div>
        <div style={{ fontSize: 12, fontWeight: 600, color: C.muted, textTransform: "uppercase", letterSpacing: "0.09em", marginBottom: 12 }}>People & Community</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
          <StatCard icon="👔" label="Pastors, Elders & Staff" value={staff.length} color={C.accent2} onClick={() => setTab("hr")} />
          <StatCard icon="👥" label="Life Groups"        value={lifeGroups.length}                                       color={C.accent}  onClick={() => setTab("lifegroups")} />
          <StatCard icon="⛪" label="Ministries"         value={ministries.filter(m => m.status === "Active").length}   color={C.green}   onClick={() => setTab("family")} />
          <StatCard icon="🙏" label="Prayer Requests" value={activePrayers}                                           color={C.text}  onClick={() => setTab("prayerpage")} />
        </div>
      </div>

      {/* Upcoming events + Prayer needs — the heart of the view */}
      <div className="np-2col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20 }}>
          <h3 style={{ fontWeight: 600, color: C.text, marginBottom: 14, fontSize: 16 }}>Upcoming Events ({upcoming.length})</h3>
          {upcoming.length === 0 && <p style={{ color: C.muted, fontSize: 13 }}>No upcoming events.</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 520, overflowY: "auto" }}>
            {upcoming.map(e => (
              <div key={e.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: C.bg, borderRadius: 10, border: `1px solid ${C.border}` }}>
                <div>
                  <div style={{ fontWeight: 600, color: C.text, fontSize: 15 }}>{e.title}</div>
                  <div style={{ fontSize: 13, color: C.muted }}>{e.location}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 12, color: C.accent, fontWeight: 700 }}>{fmtDate(e.date)}</div>
                  <div style={{ fontSize: 13, color: C.muted }}>{e.time}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
            <h3 style={{ fontWeight: 600, color: C.text, fontSize: 15, margin: 0 }}>Prayer Requests</h3>
            <button onClick={() => setTab("prayerpage")} style={{ fontSize: 12, color: C.accent, background: "none", border: "none", cursor: "pointer", fontWeight: 700 }}>View all →</button>
          </div>
          {activeByGroup.length === 0 && <p style={{ color: C.muted, fontSize: 13 }}>No active prayer requests.</p>}
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {activeByGroup.map(([gname, prayers]) => (
              <div key={gname}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: C.accent }}>{gname}</span>
                  {GROUP_DEACON[gname] && <span style={{ fontSize: 11.5, color: C.muted }}>Deacon: <PName name={GROUP_DEACON[gname]} style={{ fontWeight: 600, color: C.dim }} /></span>}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {prayers.map(p => (
                    <div key={p.id} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 12px", background: C.bg, borderRadius: 9, border: `1px solid ${C.border}` }}>
                      <span style={{ flexShrink: 0, color: C.text, display: "flex", paddingTop: 2 }}><Icon glyph="🙏" size={15} /></span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, color: C.text, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.private ? "Anonymous" : <PName name={p.requester || "Member"} />}</div>
                        <div style={{ fontSize: 12.5, color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.request || p.title || ""}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Ministry roster — people-focused, no budget bars */}
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h3 style={{ fontWeight: 600, color: C.text, fontSize: 15, margin: 0 }}>Ministry Roster</h3>
          <button onClick={() => setTab("family")} style={{ fontSize: 12, color: C.accent, background: "none", border: "none", cursor: "pointer", fontWeight: 700 }}>Open Family Ministries →</button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
          {ministries.map(m => (
            <div key={m.id} style={{ padding: "14px 16px", background: C.bg, borderRadius: 12, border: `1px solid ${C.border}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 6 }}>
                <span style={{ fontWeight: 600, color: C.text, fontSize: 15 }}>{m.name}</span>
              </div>
              <div style={{ fontSize: 13.5, color: C.muted }}><PName name={m.leader} /></div>
              <div style={{ display: "flex", gap: 14, marginTop: 10 }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: C.accent }}>{m.members}</div>
                  <div style={{ fontSize: 13, color: C.muted }}>Members</div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: C.green }}>{m.volunteers}</div>
                  <div style={{ fontSize: 13, color: C.muted }}>Volunteers</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Finance — present but quiet, at the bottom; leadership only */}
      {showFinance && <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ fontWeight: 800, color: C.text, fontSize: 14, margin: 0 }}>Financial Summary</h3>
          <button onClick={() => setTab("finance")} style={{ fontSize: 13, color: C.muted, background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}>View Finance →</button>
        </div>
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div><div style={{ fontSize: 11.5, color: C.muted, textTransform: "uppercase", letterSpacing: "0.08em" }}>Monthly Giving</div><div style={{ fontSize: 20, fontWeight: 700, color: C.green, marginTop: 2 }}>{fmt$(income)}</div></div>
          <div><div style={{ fontSize: 11.5, color: C.muted, textTransform: "uppercase", letterSpacing: "0.08em" }}>Monthly Expenses</div><div style={{ fontSize: 20, fontWeight: 700, color: C.text, marginTop: 2 }}>{fmt$(expense)}</div></div>
          <div><div style={{ fontSize: 11.5, color: C.muted, textTransform: "uppercase", letterSpacing: "0.08em" }}>Net</div><div style={{ fontSize: 20, fontWeight: 700, color: income - expense >= 0 ? C.green : C.red, marginTop: 2 }}>{fmt$(income - expense)}</div></div>
        </div>
      </div>}
    </div>
  );
}

// ── Administrative ────────────────────────────────────────────────────────────
function Administrative({ events, setEvents, title = "Calendar & Events", subtitle = "Full church calendar — month view, scheduling & coordination" }) {
  const [calView, setCalView] = useState("calendar"); // calendar | list
  const [calMonth, setCalMonth] = useState(() => { const n = new Date(); return [n.getFullYear(), n.getMonth()]; });
  const [lbYear, setLbYear]   = useState(new Date().getFullYear() - 1); // look back: default last year
  const [lbMonth, setLbMonth] = useState(new Date().getMonth());
  const [modal, setModal] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const types = ["All","Worship","Meeting","Youth","Bible Study","Outreach"];
  const typeColor = { Worship: C.accent, Meeting: C.purple, Youth: C.pink, "Bible Study": C.green, Study: C.green, Outreach: C.accent2 };
  const emptyForm = { title:"", date:today(), time:"10:00 AM", location:"", type:"Worship", lead:"", attendees:"", notes:"" };
  const [form, setForm] = useState(emptyForm);

  const filtered = events
    .filter(e => (filter === "All" || e.type === filter) && e.title.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.date.localeCompare(b.date));

  function save() {
    if (!form.title || !form.date) return;
    if (form.id) setEvents(ev => ev.map(e => e.id === form.id ? { ...form, attendees: +form.attendees || 0 } : e));
    else setEvents(ev => [...ev, { ...form, id: Date.now(), attendees: +form.attendees || 0 }]);
    setModal(false); setForm(emptyForm);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div><h1 style={{ fontSize: 23, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>{title}</h1><p style={{ color: C.muted, marginTop: 4, fontSize: 14.5 }}>{subtitle}</p></div>
        <Btn onClick={() => { setForm(emptyForm); setModal(true); }}>+ Add Event</Btn>
      </div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search events..." style={{ ...inputStyle, flex: 1, minWidth: 200 }} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {types.map(t => (
            <button key={t} onClick={() => setFilter(t)} style={{ background: filter === t ? C.accent : C.card, color: filter === t ? "#fff" : C.muted, border: `1px solid ${filter === t ? C.accent : C.border}`, borderRadius: 8, padding: "8px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{t}</button>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        {["calendar", "list", "look back"].map(v => (
          <button key={v} onClick={() => setCalView(v)} style={{ background: calView === v ? C.accent : C.card, color: calView === v ? "#fff" : C.muted, border: `1px solid ${calView === v ? C.accent : C.border}`, borderRadius: 8, padding: "7px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer", textTransform: "capitalize" }}>{v === "look back" ? "Look Back" : v + " view"}</button>
        ))}
        {calView === "look back" && <>
          <select value={lbYear} onChange={e => setLbYear(+e.target.value)} style={{ ...inputStyle, width: 100 }}>
            {Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - i).map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={lbMonth} onChange={e => setLbMonth(+e.target.value)} style={{ ...inputStyle, width: 130 }}>
            {["January","February","March","April","May","June","July","August","September","October","November","December"].map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
        </>}
      </div>

      {calView === "look back" && (() => {
        const pfx = `${lbYear}-${String(lbMonth + 1).padStart(2, "0")}`;
        const real = events.filter(e => e.date.startsWith(pfx)).sort((a, b) => a.date.localeCompare(b.date));
        // Synthesize a historical sample for past months with nothing stored
        const nowPfx = today().slice(0, 7);
        let shown = real, sample = false;
        if (!real.length && pfx < nowPfx) {
          sample = true;
          const days = new Date(lbYear, lbMonth + 1, 0).getDate();
          shown = [];
          for (let d = 1; d <= days; d++) {
            const dt = new Date(lbYear, lbMonth, d), dow = dt.getDay();
            const iso = `${pfx}-${String(d).padStart(2, "0")}`;
            if (dow === 0) shown.push({ id: "h" + iso, date: iso, title: "Sunday Worship — 8:30 & 11:00", time: "8:30 AM", location: "Worship Center", type: "Worship", lead: "Landon Dees" });
            if (dow === 3) shown.push({ id: "hw" + iso, date: iso, title: "Midweek Worship & Students", time: "6:30 PM", location: "Worship Center", type: "Youth", lead: "Landon Wink" });
            if (dow === 6 && d <= 7) shown.push({ id: "hm" + iso, date: iso, title: "Men's Breakfast & Bible Study", time: "8:00 AM", location: "Fellowship Hall", type: "Bible Study", lead: "Rex Russell" });
            if (dow === 2 && d > 7 && d <= 14) shown.push({ id: "hd" + iso, date: iso, title: "Deacon Meeting", time: "6:30 PM", location: "Rm 201", type: "Meeting", lead: "Rob Davis" });
          }
        }
        const monthName = new Date(lbYear, lbMonth, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
              <span style={{ fontSize: 16, fontWeight: 800, color: C.text }}>{monthName}</span>
              <span style={{ fontSize: 12.5, color: C.muted }}>{shown.length} event{shown.length !== 1 ? "s" : ""}{sample ? " · Historical sample" : ""}</span>
            </div>
            {!shown.length && <div style={{ padding: 26, textAlign: "center", background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, color: C.muted, fontSize: 13.5 }}>No events on record for {monthName}.</div>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
              {shown.map(e => (
                <div key={e.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <Badge label={e.type} color={typeColor[e.type] || C.accent} />
                    <span style={{ fontSize: 13, color: C.muted }}>{fmtDate(e.date)}</span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: 15, color: C.text }}>{e.title}</div>
                  <div style={{ fontSize: 13, color: C.dim }}>{e.time} · {e.location}</div>
                  {e.lead && <div style={{ fontSize: 13, color: C.dim }}>Lead: <PName name={e.lead} /></div>}
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {calView === "calendar" && (() => {
        const [cy, cm] = calMonth;
        const monthName = new Date(cy, cm, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
        const firstDow = new Date(cy, cm, 1).getDay();
        const daysIn = new Date(cy, cm + 1, 0).getDate();
        const cells = [];
        for (let i = 0; i < firstDow; i++) cells.push(null);
        for (let d = 1; d <= daysIn; d++) cells.push(d);
        const iso = d => `${cy}-${String(cm + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const todayIso = today();
        const move = dir => setCalMonth(([y, m]) => { const n = new Date(y, m + dir, 1); return [n.getFullYear(), n.getMonth()]; });
        return (
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <button onClick={() => move(-1)} style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: "5px 14px", fontSize: 15, cursor: "pointer", color: C.text }}>‹</button>
              <span style={{ fontSize: 16, fontWeight: 800, color: C.text }}>{monthName}</span>
              <button onClick={() => move(1)} style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: "5px 14px", fontSize: 15, cursor: "pointer", color: C.text }}>›</button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4, marginBottom: 4 }}>
              {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d => <div key={d} style={{ textAlign: "center", fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase", padding: "2px 0" }}>{d}</div>)}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
              {cells.map((d, i) => {
                if (!d) return <div key={"e" + i} />;
                const dayEvents = events.filter(e => e.date === iso(d));
                const isToday = iso(d) === todayIso;
                return (
                  <div key={d} onClick={() => { if (!dayEvents.length) { setForm({ ...emptyForm, date: iso(d) }); setModal(true); } }}
                    style={{ minHeight: 76, background: isToday ? C.accent + "0e" : C.bg, border: `1px solid ${isToday ? C.accent : C.border}`, borderRadius: 8, padding: "4px 5px", cursor: dayEvents.length ? "default" : "pointer", minWidth: 0 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: isToday ? C.accent : C.muted }}>{d}</div>
                    {dayEvents.slice(0, 3).map(e => (
                      <div key={e.id} onClick={ev => { ev.stopPropagation(); setForm({ ...e, attendees: String(e.attendees) }); setModal(true); }}
                        title={e.title + " · " + e.time}
                        style={{ marginTop: 2, background: (typeColor[e.type] || C.accent) + "18", color: typeColor[e.type] || C.accent, border: `1px solid ${(typeColor[e.type] || C.accent)}44`, borderRadius: 5, padding: "1px 5px", fontSize: 10.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", cursor: "pointer" }}>
                        {e.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 && <div style={{ fontSize: 10, color: C.muted, marginTop: 1 }}>+{dayEvents.length - 3} more</div>}
                  </div>
                );
              })}
            </div>
            <div style={{ fontSize: 11.5, color: C.muted, marginTop: 10 }}>Click an event to edit it · click an empty day to add an event on that date</div>
          </div>
        );
      })()}

      {calView === "list" && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
        {filtered.map(e => (
          <div key={e.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <Badge label={e.type} color={typeColor[e.type] || C.accent} />
              <span style={{ fontSize: 13, color: C.muted }}>{fmtDate(e.date)}</span>
            </div>
            <div style={{ fontWeight: 600, fontSize: 15, color: C.text }}>{e.title}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <div style={{ fontSize: 13, color: C.dim }}>{e.time} · {e.location}</div>
              <div style={{ fontSize: 13, color: C.dim }}>Lead: <PName name={e.lead} /></div>
              {e.attendees > 0 && <div style={{ fontSize: 13, color: C.dim }}>{e.attendees} expected</div>}
              {e.notes && <div style={{ fontSize: 13, color: C.muted, fontStyle: "italic" }}>{e.notes}</div>}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <Btn small outline color={C.accent} onClick={() => { setForm({ ...e, attendees: String(e.attendees) }); setModal(true); }}>Edit</Btn>
              <Btn small danger onClick={() => setEvents(ev => ev.filter(x => x.id !== e.id))}>Delete</Btn>
            </div>
          </div>
        ))}
      </div>}
      {modal && (
        <Modal title={form.id ? "Edit Event" : "New Event"} onClose={() => setModal(false)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Inp label="Title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Event title" />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Inp label="Date" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              <Inp label="Time" value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))} placeholder="10:00 AM" />
            </div>
            <Inp label="Location" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Sel label="Type" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                {["Worship","Meeting","Youth","Bible Study","Outreach"].map(t => <option key={t}>{t}</option>)}
              </Sel>
              <Inp label="Lead" value={form.lead} onChange={e => setForm(f => ({ ...f, lead: e.target.value }))} />
            </div>
            <Inp label="Expected Attendees" type="number" value={form.attendees} onChange={e => setForm(f => ({ ...f, attendees: e.target.value }))} />
            <Txt label="Notes" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              {form.id && <Btn danger onClick={() => { setEvents(ev => ev.filter(x => x.id !== form.id)); setModal(false); setForm(emptyForm); }}>Delete Event</Btn>}
              <Btn outline color={C.muted} onClick={() => setModal(false)}>Cancel</Btn>
              <Btn onClick={save}>Save Event</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── Attendance dot strip ──────────────────────────────────────────────────────
function AttendanceDots({ record, size = 12, meetings }) {
  return (
    <div style={{ display: "flex", gap: 3, alignItems: "center", flexWrap: "wrap" }}>
      {record.map((present, i) => (
        <div key={i} title={`${meetings[i]?.label}: ${present ? "Present" : "Absent"}`}
          style={{ width: size, height: size, borderRadius: "50%", background: present ? C.green : C.red, opacity: present ? 1 : 0.5, flexShrink: 0, cursor: "default" }} />
      ))}
    </div>
  );
}

// ── Member detail panel ───────────────────────────────────────────────────────
function MemberDetailPanel({ member, onClose, prayerRequests, meetings }) {
  const att = LG_ATTENDANCE[String(member.id)];
  const memberPrayers = prayerRequests.filter(p =>
    !p.private && (
      p.requester.toLowerCase().includes(member.name.split(" ")[0].toLowerCase()) ||
      p.requester.toLowerCase().includes(member.name.split(" ").slice(-1)[0].toLowerCase())
    )
  );
  const attColor = p => p >= 90 ? C.green : p >= 70 ? C.gold : C.red;
  const statusColor = { Active: C.accent, Ongoing: C.dim, Update: C.gold, Answered: C.green, Praise: C.gold };
  const [lookback, setLookback] = useState(365); // days back from last Sunday
  const PRAYER_LOOKBACKS = [
    { label: "1 Week", days: 7 }, { label: "2 Weeks", days: 14 }, { label: "4 Weeks", days: 28 },
    { label: "2 Months", days: 61 }, { label: "90 Days", days: 90 }, { label: "6 Months", days: 183 },
    { label: "1 Year", days: 365 }, { label: "All Time", days: 36500 },
  ];
  // Sunday that starts each request's week (weeks run Sunday-Saturday)
  const weekOf = iso => {
    const d = new Date(iso + "T12:00:00");
    d.setDate(d.getDate() - d.getDay());
    return d.toISOString().slice(0, 10);
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "#000b", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ width: 480, maxWidth: "95vw", background: C.surface, borderLeft: `1px solid ${C.border}`, height: "100vh", overflowY: "auto", display: "flex", flexDirection: "column" }}>
        {/* Header */}
        <div style={{ padding: "24px 28px 20px", borderBottom: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
            <div style={{ width: 52, height: 52, borderRadius: "50%", background: C.accent + "22", border: `2px solid ${C.accent}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 700, color: C.accent, flexShrink: 0 }}>
              {member.name.split(" ").map(n => n[0]).slice(0,2).join("")}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 18, color: C.text }}>{member.name}</div>
              <div style={{ fontSize: 13, color: C.muted, marginTop: 3 }}>{member.role} · Joined {fmtDate(member.joined)}</div>
            </div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, fontSize: 20, cursor: "pointer", lineHeight: 1 }}>✕</button>
        </div>

        <div style={{ padding: "20px 28px", display: "flex", flexDirection: "column", gap: 22 }}>
          {/* Contact */}
          <div style={{ background: C.card, borderRadius: 12, padding: "14px 18px", display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 4 }}>Contact</div>
            <div style={{ fontSize: 13, color: C.dim }}>{member.email}</div>
            <div style={{ fontSize: 13, color: C.dim }}>{fmtPhone(member.phone)}</div>
            <div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>Last contact: {fmtDate(member.lastContact)}</div>
          </div>

          {/* Attendance summary */}
          {att && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>3-Month Attendance</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 10, marginBottom: 16 }}>
                {[
                  ["Attended", att.attended, C.green],
                  ["Absent", att.absent, C.red],
                  ["Rate", att.pct + "%", attColor(att.pct)],
                  ["Consec. Absent", att.consecAbsent, att.consecAbsent >= 3 ? C.red : att.consecAbsent >= 1 ? C.gold : C.green],
                ].map(([l, v, color]) => (
                  <div key={l} style={{ background: C.bg, borderRadius: 10, padding: "10px 12px", textAlign: "center", border: `1px solid ${C.border}` }}>
                    <div style={{ fontSize: 10, color: C.muted, textTransform: "uppercase", fontWeight: 700 }}>{l}</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color, marginTop: 4 }}>{v}</div>
                  </div>
                ))}
              </div>

              {/* Week-by-week dots with labels */}
              <div style={{ background: C.card, borderRadius: 12, padding: "14px 18px" }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Week by Week (May → July)</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {att.record.map((present, i) => (
                    <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                      <div style={{ width: 28, height: 28, borderRadius: 6, background: present ? C.green : C.red + "bb", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>
                        {present ? "✓" : "✗"}
                      </div>
                      <div style={{ fontSize: 9, color: C.muted, textAlign: "center", lineHeight: 1.2 }}>{meetings[i]?.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {att.consecAbsent >= 2 && (
                <div style={{ marginTop: 12, padding: "12px 16px", background: C.red + "15", border: `1px solid ${C.red}44`, borderRadius: 10 }}>
                  <div style={{ fontWeight: 700, color: C.red, fontSize: 13 }}>
                    {att.consecAbsent >= 4 ? "🚨 Urgent — " : "⚠️ Follow-Up — "}
                    {att.consecAbsent} consecutive {att.consecAbsent === 1 ? "week" : "weeks"} absent
                  </div>
                  <div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>
                    {att.consecAbsent >= 4 ? "This member has been absent for a month or more. A personal call or visit is recommended." : "Consider reaching out to check in before next meeting."}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Meeting log — which meetings they missed */}
          {att && att.absent > 0 && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Missed Meetings</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {meetings.map((m, i) => !att.record[i] ? (
                  <div key={m.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 14px", background: C.card, borderRadius: 9, border: `1px solid ${C.border}` }}>
                    <span style={{ fontSize: 13, color: C.dim }}>{fmtDate(m.date)}</span>
                    <Badge label="Absent" color={C.red} />
                  </div>
                ) : null)}
              </div>
            </div>
          )}

          {/* Prayer requests */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Prayer Requests</div>
            {memberPrayers.length === 0 ? (
              <div style={{ fontSize: 13.5, color: C.muted, padding: "12px 16px", background: C.card, borderRadius: 10 }}>No prayer requests on file</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {memberPrayers.map(p => (
                  <div key={p.id} style={{ padding: "14px 16px", background: C.card, borderRadius: 12, border: `1px solid ${p.status === "Answered" ? C.green + "44" : C.border}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                      <Badge label={p.category} color={C.accent} />
                      <Badge label={p.status} color={statusColor[p.status] || C.muted} />
                    </div>
                    <div style={{ fontSize: 13, color: C.dim, lineHeight: 1.6 }}>{p.request}</div>
                    <div style={{ fontSize: 13, color: C.muted, marginTop: 6 }}>{fmtDate(p.date)}</div>
                    {p.followUpNote && (
                      <div style={{ marginTop: 8, padding: "8px 12px", background: C.green + "11", borderRadius: 8, fontSize: 12, color: C.dim }}>
                        <span style={{ color: C.green, fontWeight: 700 }}>Update: </span>{p.followUpNote}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Meeting detail modal ──────────────────────────────────────────────────────
function MeetingDetailModal({ meeting, groupMembers, onClose }) {
  const presentIds = new Set(meeting.attendees);
  const present = groupMembers.filter(m => presentIds.has(m.id));
  const absent  = groupMembers.filter(m => !presentIds.has(m.id));

  return (
    <Modal title={`Meeting: ${fmtDate(meeting.date)}`} onClose={onClose} width={600}>
      <div style={{ display: "flex", gap: 14, marginBottom: 20 }}>
        {[
          ["Present", present.length, C.green],
          ["Absent",  absent.length,  C.red],
          ["Rate", Math.round(present.length / groupMembers.length * 100) + "%", C.accent],
        ].map(([l, v, color]) => (
          <div key={l} style={{ flex: 1, background: C.bg, borderRadius: 10, padding: "12px 16px", textAlign: "center", border: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 11.5, color: C.muted, textTransform: "uppercase", fontWeight: 700 }}>{l}</div>
            <div style={{ fontSize: 19, fontWeight: 700, color, marginTop: 3 }}>{v}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.green, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Present ({present.length})</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {present.map(m => (
              <div key={m.id} style={{ fontSize: 14, color: C.text, padding: "6px 12px", background: C.green + "11", borderRadius: 8, border: `1px solid ${C.green}33` }}>
                {m.name}
              </div>
            ))}
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.red, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>Absent ({absent.length})</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {absent.map(m => {
              const att = LG_ATTENDANCE[String(m.id)];
              const consec = att?.consecAbsent || 0;
              return (
                <div key={m.id} style={{ fontSize: 14, color: C.text, padding: "6px 12px", background: C.red + "11", borderRadius: 8, border: `1px solid ${C.red}33`, display: "flex", justifyContent: "space-between" }}>
                  <span>{m.name}</span>
                  {consec >= 3 && <span style={{ fontSize: 11, color: C.red, fontWeight: 700 }}>⚠ {consec}wk</span>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

// ── LG Quick View ────────────────────────────────────────────────────────────
const LOOKBACKS = [
  { label: "1 Week",   days: 7   },
  { label: "2 Weeks",  days: 14  },
  { label: "3 Weeks",  days: 21  },
  { label: "4 Weeks",  days: 28  },
  { label: "6 Weeks",  days: 42  },
  { label: "2 Months", days: 61  },
  { label: "90 Days",  days: 90  },
  { label: "6 Months", days: 183 },
  { label: "1 Year",   days: 365 },
];

function LGQuickView({ group, prayerRequests, meetings, onNavigate }) {
  const [lookback, setLookback] = useState(90);
  const cutoff = new Date(Date.now() - lookback * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const windowMeetings = meetings.filter(m => m.date >= cutoff);
  const avgPct = windowMeetings.length
    ? Math.round(windowMeetings.reduce((s, m) => s + m.count / group.members.length, 0) / windowMeetings.length * 100)
    : 0;
  const atRisk = group.members.filter(m => (LG_ATTENDANCE[String(m.id)]?.consecAbsent || 0) >= 3).length;
  const consistent = group.members.filter(m => (LG_ATTENDANCE[String(m.id)]?.pct || 0) >= 90).length;
  const groupPrayers = prayerRequests.filter(p =>
    p.group === group.name ||
    group.members.some(m => p.requester.toLowerCase().includes(m.name.split(" ")[0].toLowerCase()))
  );
  const attColor = p => p >= 90 ? C.green : p >= 70 ? C.gold : C.red;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <label style={{ fontSize: 12, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.08em" }}>Look Back</label>
        <select value={lookback} onChange={e => setLookback(+e.target.value)} style={{ ...inputStyle, width: 160 }}>
          {LOOKBACKS.map(lb => <option key={lb.days} value={lb.days}>{lb.label}</option>)}
        </select>
        <span style={{ fontSize: 13, color: C.muted }}>{windowMeetings.length} Sunday meeting{windowMeetings.length !== 1 ? "s" : ""} in this window</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 12 }}>
        {[
          ["👥","Members",group.members.length,C.accent,"deep dive"],
          ["📊","Avg Attend.",avgPct+"%",attColor(avgPct),"deep dive"],
          ["🚨","Follow-Up Needed",atRisk,C.red,"deep dive"],
          ["⭐","Consistent",consistent,C.gold,"deep dive"],
          ["🙏","Prayer Requests",groupPrayers.length,C.text,"prayer"],
          ["📅","Meetings",windowMeetings.length,C.accent2,"attendance"],
        ].map(([icon,label,value,color,dest]) => (
          <div key={label} onClick={() => onNavigate && onNavigate(dest)}
            style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "14px 16px", cursor: "pointer", transition: "all 0.15s" }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = color; e.currentTarget.style.boxShadow = "0 4px 14px rgba(15,23,42,0.10)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.transform = "none"; }}>
            <div style={{ fontSize: 20 }}>{icon}</div>
            <div style={{ fontSize: 19, fontWeight: 700, color, marginTop: 4 }}>{value}</div>
            <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{label}</div>
            <div style={{ fontSize: 11.5, color, fontWeight: 600, marginTop: 5 }}>View →</div>
          </div>
        ))}
      </div>
      <div className="np-2col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 18 }}>
          <div style={{ fontWeight: 800, color: C.text, marginBottom: 12, fontSize: 14 }}>Meetings — Last {LOOKBACKS.find(l => l.days === lookback)?.label}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 320, overflowY: "auto" }}>
            {[...windowMeetings].reverse().map(m => {
              const pct = Math.round(m.count / group.members.length * 100);
              return (
                <div key={m.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", background: C.bg, borderRadius: 9, border: `1px solid ${C.border}` }}>
                  <span style={{ fontSize: 14, color: C.text }}>{fmtDate(m.date)}</span>
                  <span style={{ fontSize: 13, fontWeight: 800, color: pct >= 75 ? C.green : pct >= 55 ? C.gold : C.red }}>{m.count}/{group.members.length} · {pct}%</span>
                </div>
              );
            })}
          </div>
        </div>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 18 }}>
          <div style={{ fontWeight: 800, color: C.text, marginBottom: 12, fontSize: 14 }}>Needs Follow-Up</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {group.members
              .map(m => ({ m, att: LG_ATTENDANCE[String(m.id)] }))
              .filter(({ att }) => att && att.consecAbsent >= 2)
              .sort((a, b) => b.att.consecAbsent - a.att.consecAbsent)
              .slice(0, 5)
              .map(({ m, att }) => (
                <div key={m.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", background: C.bg, borderRadius: 9, border: `1px solid ${att.consecAbsent >= 4 ? C.red+"55" : C.gold+"44"}` }}>
                  <span style={{ fontSize: 14, color: C.text }}><PName name={m.name} /></span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: att.consecAbsent >= 4 ? C.red : C.gold }}>{att.consecAbsent}wk out</span>
                </div>
              ))}
            {atRisk === 0 && <div style={{ fontSize: 13, color: C.green, padding: "10px 12px", background: C.green+"11", borderRadius: 9 }}>All active! 🎉</div>}
          </div>
        </div>
      </div>
      {groupPrayers.length > 0 && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 18 }}>
          <div style={{ fontWeight: 800, color: C.text, marginBottom: 12, fontSize: 14 }}>Recent Prayer Requests</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {groupPrayers.slice(0, 3).map(p => (
              <div key={p.id} style={{ padding: "10px 14px", background: C.bg, borderRadius: 10, border: `1px solid ${C.border}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontWeight: 600, color: C.text, fontSize: 14 }}><PName name={p.requester} /></span>
                  <Badge label={p.category} color={C.purple} />
                </div>
                <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.5 }}>{p.request.substring(0, 120)}{p.request.length > 120 ? "..." : ""}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── LG Deep Dive (today's attendance + attendance patterns) ──────────────────
function LGDeepDiveTab({ group }) {
  // Reads the same stored session that LG Today writes, so today's marks flow straight in
  const [session] = useStored("cos2-lg-today-" + group.id, { date: today(), present: [], notes: "" });

  const byLast = (a, b) => {
    const la = a.name.trim().split(" ").slice(-1)[0].toLowerCase();
    const lb = b.name.trim().split(" ").slice(-1)[0].toLowerCase();
    return la.localeCompare(lb) || a.name.localeCompare(b.name);
  };
  const lastFirst = n => { const p = n.trim().split(" "); return p.slice(-1)[0] + ", " + p.slice(0, -1).join(" "); };

  // ── Historical date picker: Year (2016-2026) · Month · Sunday ──
  // Defaults to the most recent Sunday
  const prevSunday = (() => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return d.toISOString().slice(0, 10); })();
  const [selYear,  setSelYear]  = useState(+prevSunday.slice(0, 4));
  const [selMonth, setSelMonth] = useState(+prevSunday.slice(5, 7)); // 1-12
  const [selDate,  setSelDate]  = useState(prevSunday);
  const YEARS = Array.from({ length: 11 }, (_, i) => 2026 - i);
  const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const sundaysIn = (y, mo) => {
    const out = [];
    const d = new Date(y, mo - 1, 1);
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    while (d.getMonth() === mo - 1) { out.push(d.toISOString().slice(0, 10)); d.setDate(d.getDate() + 7); }
    return out;
  };
  const monthSundays = sundaysIn(selYear, selMonth);
  const activeDate = monthSundays.includes(selDate) ? selDate : (monthSundays[monthSundays.length - 1] || prevSunday);

  // Attendance for any Sunday: real meeting data when it exists, otherwise a
  // stable per-member sample derived from their attendance profile
  const meetingByDate = {};
  for (const m of LG_MEETINGS) meetingByDate[m.date] = m;
  const h01 = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const baseProb = m => (LG_ATTENDANCE[String(m.id)]?.pct ?? m.attendance ?? 70) / 100;
  const attendedOn = (m, date) => meetingByDate[date] ? meetingByDate[date].attendees.includes(m.id) : h01(m.id + "|" + date) < baseProb(m);

  // 12-Sunday window ending at the selected date drives all the pattern columns
  const windowSundays = [];
  { const d = new Date(activeDate + "T12:00:00"); for (let i = 0; i < 12; i++) { windowSundays.unshift(d.toISOString().slice(0, 10)); d.setDate(d.getDate() - 7); } }
  const winRec = {};
  for (const m of group.members) winRec[m.id] = windowSundays.map(s => attendedOn(m, s));
  const att = m => {
    const r = winRec[m.id] || [];
    const a = r.filter(Boolean).length;
    let c = 0; for (let i = r.length - 1; i >= 0; i--) { if (r[i]) break; c++; }
    return { pct: r.length ? Math.round(a / r.length * 100) : 0, consecAbsent: c, record: r, attended: a, absent: r.length - a };
  };

  // Live LG Today marks only apply when viewing the current (most recent) Sunday
  const viewingLatest = activeDate === prevSunday;
  const usingToday = viewingLatest && session.present.length > 0;
  const presentIds = usingToday ? session.present : group.members.filter(m => attendedOn(m, activeDate)).map(m => m.id);
  const sourceDate = usingToday ? session.date : activeDate;

  const here    = group.members.filter(m => presentIds.includes(m.id)).sort(byLast);
  const notHere = group.members.filter(m => !presentIds.includes(m.id)).sort(byLast);
  const [hereThresh, setHereThresh]     = useState(80); // attended ≥ X% of meetings
  const [absentThresh, setAbsentThresh] = useState(60); // absent ≥ X% of meetings
  const [fuThresh, setFuThresh]         = useState(50); // missed ≥ X% of the last 4 weeks
  const PCTS = [30, 40, 50, 60, 70, 80, 90, 100];
  const missed4 = m => { const r = (att(m).record || []).slice(-4); return r.length ? Math.round(r.filter(x => !x).length / r.length * 100) : 0; };
  const consistentlyHere   = group.members.filter(m => att(m).pct >= hereThresh).sort((a, b) => att(b).pct - att(a).pct || byLast(a, b));
  const consistentlyAbsent = group.members.filter(m => (100 - att(m).pct) >= absentThresh).sort((a, b) => att(a).pct - att(b).pct || byLast(a, b));
  const followUpNeeded     = group.members.filter(m => missed4(m) >= fuThresh && (100 - att(m).pct) < absentThresh).sort((a, b) => missed4(b) - missed4(a) || byLast(a, b));

  const PctSelect = ({ value, onChange, options = PCTS }) => (
    <select value={value} onChange={e => onChange(+e.target.value)} onClick={e => e.stopPropagation()}
      style={{ ...inputStyle, width: 74, padding: "3px 6px", fontSize: 12.5, fontWeight: 700, flex: "none" }}>
      {options.map(p => <option key={p} value={p}>{p}%</option>)}
    </select>
  );

  // Compact row: just the name (and a check for the Here column)
  const NameRow = ({ m, check }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 8px", background: C.bg, borderRadius: 6, border: `1px solid ${C.border}` }}>
      {check && <span style={{ fontSize: 11, fontWeight: 700, color: C.green, flexShrink: 0 }}>✓</span>}
      <span style={{ fontSize: 12.5, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}><PName name={m.name}>{lastFirst(m.name)}</PName></span>
    </div>
  );

  const Col = ({ label, color, list, check, empty, control }) => (
    <div style={{ background: C.card, border: `1px solid ${color}33`, borderRadius: 10, padding: "12px 10px", minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: control ? 6 : 8, padding: "0 2px" }}>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
        <span style={{ fontSize: 11.5, fontWeight: 700, color, background: color + "16", borderRadius: 9, padding: "0 7px", flexShrink: 0 }}>{list.length}</span>
      </div>
      {control && <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8, padding: "0 2px", flexWrap: "wrap" }}>{control}</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
        {list.map(m => <NameRow key={m.id} m={m} check={check} />)}
        {list.length === 0 && <div style={{ fontSize: 12, color: C.muted, fontStyle: "italic", padding: "2px 4px" }}>{empty || "None"}</div>}
      </div>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div style={{ fontSize: 15.5, fontWeight: 700, color: C.text }}>Deep Dive — {fmtDate(sourceDate)}</div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <select value={selYear} onChange={e => { setSelYear(+e.target.value); }} style={{ ...inputStyle, width: 86, padding: "6px 8px", fontSize: 13, fontWeight: 700, flex: "none" }}>
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={selMonth} onChange={e => { setSelMonth(+e.target.value); }} style={{ ...inputStyle, width: 120, padding: "6px 8px", fontSize: 13, fontWeight: 700, flex: "none" }}>
            {MONTH_NAMES.map((mn, i) => <option key={mn} value={i + 1}>{mn}</option>)}
          </select>
          <select value={activeDate} onChange={e => setSelDate(e.target.value)} style={{ ...inputStyle, width: 130, padding: "6px 8px", fontSize: 13, fontWeight: 700, flex: "none" }}>
            {monthSundays.map(s => <option key={s} value={s}>Sun {fmtDate(s)}</option>)}
          </select>
        </div>
        <div style={{ fontSize: 12.5, color: C.muted }}>
          {usingToday ? "Live from LG Today" : (meetingByDate[activeDate] ? "Recorded meeting" : "Historical sample")} · {here.length} of {group.members.length} present
        </div>
      </div>

      {/* All five lists side by side */}
      <div className="np-5col" style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 10, alignItems: "start" }}>
        <Col label="Here Today"          color={C.green} list={here}               check   empty="No one marked yet" />
        <Col label="Not Here Today"      color={C.red}   list={notHere}            empty="Everyone is here!" />
        <Col label="Consistently Here"   color={C.green} list={consistentlyHere}
          control={<><span style={{ fontSize: 11.5, color: C.muted, fontWeight: 600 }}>here ≥</span><PctSelect value={hereThresh} onChange={setHereThresh} /></>} />
        <Col label="Consistently Absent" color={C.red}   list={consistentlyAbsent} empty="None — great sign"
          control={<><span style={{ fontSize: 11.5, color: C.muted, fontWeight: 600 }}>absent ≥</span><PctSelect value={absentThresh} onChange={setAbsentThresh} /></>} />
        <Col label="Follow-Up Needed"    color={C.gold}  list={followUpNeeded}     empty="All caught up"
          control={<><span style={{ fontSize: 11.5, color: C.muted, fontWeight: 600 }}>missed ≥</span><PctSelect value={fuThresh} onChange={setFuThresh} options={[25, 50, 75, 100]} /><span style={{ fontSize: 11.5, color: C.muted, fontWeight: 600 }}>of last 4 wks</span></>} />
      </div>
    </div>
  );
}

// ── LG Today (live attendance marking) ───────────────────────────────────────
// Most recent Sunday (today if it is Sunday)
const lastSunday = () => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return d.toISOString().slice(0, 10); };

function LGTodayTab({ group }) {
  const [session, setSession] = useStored("cos2-lg-today-" + group.id, { date: lastSunday(), present: [], notes: "" });
  // A stale saved date with no attendance marked rolls forward to this past Sunday
  useEffect(() => {
    setSession(s => (s.present.length === 0 && s.date !== lastSunday()) ? { ...s, date: lastSunday() } : s);
  }, [group.id]);
  const [saved, setSaved] = useState(false);

  const toggle = id => { setSession(s => ({ ...s, present: s.present.includes(id) ? s.present.filter(x => x !== id) : [...s.present, id] })); setSaved(false); };
  const markAll  = () => setSession(s => ({ ...s, present: group.members.map(m => m.id) }));
  const clearAll = () => setSession(s => ({ ...s, present: [] }));
  const pct = group.members.length ? Math.round(session.present.length / group.members.length * 100) : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 18 }}>
        <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
          <div>
            <label style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, display: "block", marginBottom: 6 }}>Meeting Date</label>
            <input type="date" value={session.date} onChange={e => setSession(s => ({ ...s, date: e.target.value }))} style={{ ...inputStyle, width: 180 }} />
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 26, fontWeight: 700, color: pct >= 75 ? C.green : pct >= 55 ? C.gold : C.red }}>{session.present.length}</div>
            <div style={{ fontSize: 13, color: C.muted }}>of {group.members.length} present · {pct}%</div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Btn small outline color={C.green} onClick={markAll}>Mark All</Btn>
            <Btn small outline color={C.muted} onClick={clearAll}>Clear</Btn>
            <Btn small color={C.green} onClick={() => setSaved(true)}>{saved ? "✓ Saved" : "Save Session"}</Btn>
          </div>
        </div>
        {saved && <div style={{ marginTop: 10, fontSize: 13, color: C.green }}>✓ Attendance saved for {fmtDate(session.date)}</div>}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 8 }}>
        {group.members.map(m => {
          const isPresent = session.present.includes(m.id);
          return (
            <div key={m.id} onClick={() => toggle(m.id)}
              style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", background: isPresent ? C.green+"22" : C.card, borderRadius: 11, border: `2px solid ${isPresent ? C.green : C.border}`, cursor: "pointer", transition: "all .15s" }}>
              <div style={{ width: 30, height: 30, borderRadius: "50%", background: isPresent ? C.green : C.border, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: "#fff", fontWeight: 700, flexShrink: 0 }}>
                {isPresent ? "✓" : m.name[0]}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</div>
                {m.role !== "Member" && <div style={{ fontSize: 10, color: C.purple, fontWeight: 700 }}>{m.role}</div>}
              </div>
            </div>
          );
        })}
      </div>
      <div>
        <label style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, display: "block", marginBottom: 6 }}>Session Notes</label>
        <textarea value={session.notes} onChange={e => setSession(s => ({ ...s, notes: e.target.value }))} placeholder="Notes about today's meeting..."
          style={{ ...inputStyle, minHeight: 80, resize: "vertical" }} />
      </div>
    </div>
  );
}

// ── LG Joined Us Tab ──────────────────────────────────────────────────────────
// Seed visitors (sample) — keyed by life group id
const LG_VISITOR_SEED = {
  1: [
    { id: 9101, name: "Dale & Connie Pruett",  email: "dale.pruett@email.com",   phone: "(817) 555-7301", invitedBy: "Shane Hasty",      connection: "Dale works with Shane at Lockheed", notes: "Second visit — asked about membership class.", date: "2026-12-06" },
    { id: 9102, name: "Marcus Tibbs",          email: "marcus.tibbs@email.com",  phone: "(817) 555-7302", invitedBy: "CJ Newell",        connection: "CJ's neighbor on Caddo Creek Dr", notes: "New to the area from Oklahoma.", date: "2026-12-06" },
    { id: 9103, name: "Renee Calloway",        email: "renee.calloway@email.com", phone: "(817) 555-7303", invitedBy: "Tonda Palmer",     connection: "Tonda's coworker at the dental office", notes: "Asked for prayer for her mother.", date: "2026-11-29" },
    { id: 9104, name: "Grant & Lacey Oswald",  email: "grant.oswald@email.com",  phone: "(817) 555-7304", invitedBy: "Ryan Kendrick",    connection: "Ryan's college roommate — just moved to Joshua", notes: "Two kids, 6 and 9 — introduced to Kids ministry.", date: "2026-11-29" },
    { id: 9105, name: "Pearl Hutchins",        email: "",                        phone: "(817) 555-7305", invitedBy: "Jeanene Russell",  connection: "Jeanene's aunt visiting for the holidays", notes: "In town through January.", date: "2026-11-22" },
    { id: 9106, name: "Terrence Boyd",         email: "terrence.boyd@email.com", phone: "(817) 555-7306", invitedBy: "John Barnett",     connection: "Plays softball with John", notes: "First time in church in years — very open.", date: "2026-11-22" },
    { id: 9107, name: "Silvia Marquez",        email: "silvia.marquez@email.com", phone: "(817) 555-7307", invitedBy: "Kathy Aylwin",    connection: "Kathy's physical therapist", notes: "Looking for a women's Bible study.", date: "2026-11-15" },
    { id: 9108, name: "Buddy & Fran Tillman",  email: "buddy.tillman@email.com", phone: "(817) 555-7308", invitedBy: "Ken Whitaker",     connection: "The Whitakers' longtime friends from Cleburne", notes: "Recently retired, church shopping.", date: "2026-11-15" },
    { id: 9109, name: "Jamal Weatherspoon",    email: "jamal.w@email.com",       phone: "(817) 555-7309", invitedBy: "Mike Scarbrough",  connection: "Mike's crew — facilities contractor", notes: "Came for the food, stayed for the study!", date: "2026-11-08" },
    { id: 9110, name: "Annette Grigsby",       email: "annette.grigsby@email.com", phone: "(817) 555-7310", invitedBy: "Pam Swaim",      connection: "Related to the Swaims — Pam's cousin", notes: "Moving to Burleson in the spring.", date: "2026-11-08" },
    { id: 9111, name: "Cory & Beth Lankford",  email: "cory.lankford@email.com", phone: "(817) 555-7311", invitedBy: "Travis Ellington", connection: "Kids on the same Joshua little-league team", notes: "Asked about student ministry for their 7th grader.", date: "2026-11-01" },
  ],
};

function VisitorCard({ visitor, group, onClose }) {
  const deacon = GROUP_DEACON[group.name];
  const surname = (visitor.name || "").replace(/^.*& /, "").trim().split(" ").slice(-1)[0].toLowerCase();

  // Scan every church list for people sharing the visitor's family name
  const matches = [];
  for (const g of SEED_LIFE_GROUPS) for (const m of g.members)
    if (m.name.toLowerCase().endsWith(" " + surname)) matches.push({ name: m.name, where: g.name });
  for (const s of SEED_STAFF) if (s.name.toLowerCase().endsWith(" " + surname)) matches.push({ name: s.name, where: "Staff — " + s.role });
  for (const d of SEED_DEACONS) if (d.name.toLowerCase().endsWith(" " + surname)) matches.push({ name: d.name, where: "Deacon · Team " + d.team });
  for (const [aid, label] of [["high", "High School"], ["middle", "Middle School"], ["college", "Young Adults"]])
    for (const p of (MINISTRY_ROSTERS[aid] || [])) if (p.name.toLowerCase().endsWith(" " + surname)) matches.push({ name: p.name, where: label });

  const Sect = ({ t }) => <div style={{ fontSize: 12, fontWeight: 700, color: C.text, textTransform: "uppercase", letterSpacing: "0.09em", marginTop: 16, marginBottom: 8 }}>{t}</div>;
  const Row = ({ l, v }) => (
    <div style={{ display: "grid", gridTemplateColumns: "110px 1fr", gap: 8, padding: "6px 0", borderBottom: `1px solid ${C.border}` }}>
      <span style={{ fontSize: 11.5, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.06em", paddingTop: 2 }}>{l}</span>
      <span style={{ fontSize: 13.5, color: v ? C.text : C.muted }}>{v || "—"}</span>
    </div>
  );

  return (
    <div style={{ position: "fixed", inset: 0, background: "#000b", zIndex: 1200, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "24px 16px", overflowY: "auto" }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, width: "100%", maxWidth: 560, boxShadow: "0 20px 60px rgba(0,0,0,0.20)" }}>
        <div style={{ background: C.accent + "10", borderBottom: `1px solid ${C.accent}33`, borderRadius: "12px 12px 0 0", padding: "16px 22px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: C.text }}>{visitor.name}</div>
            <div style={{ fontSize: 12.5, color: C.muted, marginTop: 2 }}>Visitor · first logged {fmtDate(visitor.date)} · {group.name}</div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, fontSize: 20, cursor: "pointer" }}>×</button>
        </div>
        <div style={{ padding: "12px 22px 22px" }}>
          <Sect t="Contact" />
          <Row l="Phone" v={visitor.phone ? fmtPhone(visitor.phone) : ""} />
          <Row l="Email" v={visitor.email} />

          <Sect t="How They're Connected" />
          <Row l="Invited By" v={visitor.invitedBy ? <PName name={visitor.invitedBy} style={{ fontWeight: 700, color: C.accent }} /> : ""} />
          <Row l="Connection" v={visitor.connection} />
          <Row l="Life Group" v={group.name} />
          <Row l="Deacon" v={deacon ? <PName name={deacon} style={{ fontWeight: 700, color: C.text }} /> : ""} />

          <Sect t={"Other NorthPointe Connections (" + matches.length + ")"} />
          {matches.length === 0 && <div style={{ fontSize: 13, color: C.muted, fontStyle: "italic" }}>No other members found with the {surname.charAt(0).toUpperCase() + surname.slice(1)} family name.</div>}
          {matches.map((m, i) => (
            <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 12px", background: C.bg, borderRadius: 8, border: `1px solid ${C.border}`, marginBottom: 5 }}>
              <span style={{ fontSize: 13.5, fontWeight: 600, color: C.text }}><PName name={m.name} /></span>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: C.text, flexShrink: 0 }}>{m.where}</span>
            </div>
          ))}

          {visitor.notes && (<><Sect t="Notes" /><div style={{ fontSize: 13.5, color: C.text, background: C.bg, borderRadius: 8, padding: "10px 14px", lineHeight: 1.6 }}>{visitor.notes}</div></>)}
        </div>
      </div>
    </div>
  );
}

function LGJoinedUsTab({ group }) {
  const [visitors, setVisitors] = useStored("cos2-lg-visitors-v2-" + group.id, LG_VISITOR_SEED[group.id] || []);
  const emptyVisitor = { name:"", email:"", phone:"", invitedBy:"", connection:"", notes:"", date: today() };
  const [form, setForm] = useState(emptyVisitor);
  const [showForm, setShowForm] = useState(false);
  const [openVisitor, setOpenVisitor] = useState(null);

  function save() {
    if (!form.name.trim()) return;
    setVisitors(v => [{ ...form, id: Date.now() }, ...v]);
    setForm(emptyVisitor);
    setShowForm(false);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {openVisitor && <VisitorCard visitor={openVisitor} group={group} onClose={() => setOpenVisitor(null)} />}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontWeight: 800, color: C.text, fontSize: 16 }}>Visitors</div>
          <div style={{ fontSize: 13.5, color: C.muted, marginTop: 3 }}>Track guests and first-time visitors · {visitors.length} on file</div>
        </div>
        <Btn onClick={() => setShowForm(!showForm)}>+ Add Visitor</Btn>
      </div>
      {showForm && (
        <div style={{ background: C.card, border: `1px solid ${C.accent}44`, borderRadius: 10, padding: 20 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Inp label="Name *" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Full name" />
            <Inp label="Date" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
            <Inp label="Email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            <Inp label="Phone" value={fmtPhone(form.phone)} onChange={e => setForm(f => ({ ...f, phone: fmtPhone(e.target.value) }))} placeholder="(817) 555-1234" />
            <Inp label="Invited By" value={form.invitedBy} onChange={e => setForm(f => ({ ...f, invitedBy: e.target.value }))} placeholder="Who brought or invited them" />
            <Inp label="Family / Connection at Church" value={form.connection} onChange={e => setForm(f => ({ ...f, connection: e.target.value }))} placeholder="Related to the Kendricks; Amber's coworker…" />
            <div style={{ gridColumn: "1/-1" }}>
              <Txt label="Notes" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="How they heard about us, prayer needs..." />
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 14 }}>
            <Btn outline color={C.muted} onClick={() => setShowForm(false)}>Cancel</Btn>
            <Btn onClick={save}>Save Visitor</Btn>
          </div>
        </div>
      )}
      {visitors.length === 0 && !showForm ? (
        <div style={{ padding: "30px", textAlign: "center", background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, color: C.muted }}>
          <div style={{ fontSize: 22, marginBottom: 6, opacity: 0.6 }}>👋</div>
          <div style={{ fontSize: 15, color: C.text, marginBottom: 6 }}>No visitors recorded yet</div>
          <div style={{ fontSize: 13 }}>Add guests who joined your group for the first time</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {visitors.map(v => (
            <div key={v.id} onClick={() => setOpenVisitor(v)}
              style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", cursor: "pointer", transition: "border-color .15s" }}
              onMouseEnter={e => e.currentTarget.style.borderColor = C.accent}
              onMouseLeave={e => e.currentTarget.style.borderColor = C.border}>
              <div>
                <div style={{ fontWeight: 700, color: C.text, fontSize: 15 }}><PName name={v.name} /></div>
                {v.email && <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{v.email}</div>}
                {v.phone && <div style={{ fontSize: 13, color: C.muted }}>{fmtPhone(v.phone)}</div>}
                {v.invitedBy && <div style={{ fontSize: 13, color: C.text, marginTop: 5 }}>Invited by <PName name={v.invitedBy} style={{ fontWeight: 600, color: C.accent }} /></div>}
                {v.connection && <div style={{ fontSize: 13, color: C.text }}>Connection: <span style={{ fontWeight: 600 }}>{v.connection}</span></div>}
                {v.notes && <div style={{ fontSize: 12, color: C.dim, marginTop: 6, fontStyle: "italic" }}>{v.notes}</div>}
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
                <Badge label={fmtDate(v.date)} color={C.accent2} />
                <Btn small danger onClick={() => setVisitors(vs => vs.filter(x => x.id !== v.id))}>✕</Btn>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── LG Prayer Tab ─────────────────────────────────────────────────────────────
function LGPrayerTab({ group, prayerRequests, setPrayerRequests }) {
  const [modal, setModal] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(null); // prayer id with updates panel open
  const [updateText, setUpdateText] = useState("");
  function addUpdate(id) {
    if (!updateText.trim()) return;
    setPrayerRequests(ps => ps.map(x => x.id === id ? { ...x, status: "Update", updates: [...(x.updates || []), { date: today(), note: updateText.trim() }] } : x));
    setUpdateText("");
  }
  const [pform, setPform] = useState({ requester:"", request:"", category:"Health", private:false });
  const statusColor = { Active: C.accent, Ongoing: C.dim, Update: C.gold, Answered: C.green, Praise: C.gold };
  const [lookback, setLookback] = useState(365); // days back from last Sunday
  const PRAYER_LOOKBACKS = [
    { label: "1 Week", days: 7 }, { label: "2 Weeks", days: 14 }, { label: "4 Weeks", days: 28 },
    { label: "2 Months", days: 61 }, { label: "90 Days", days: 90 }, { label: "6 Months", days: 183 },
    { label: "1 Year", days: 365 }, { label: "All Time", days: 36500 },
  ];
  // Sunday that starts each request's week (weeks run Sunday-Saturday)
  const weekOf = iso => {
    const d = new Date(iso + "T12:00:00");
    d.setDate(d.getDate() - d.getDay());
    return d.toISOString().slice(0, 10);
  };

  const groupPrayers = prayerRequests.filter(p =>
    p.group === group.name ||
    group.members.some(m =>
      p.requester.toLowerCase().includes(m.name.split(" ")[0].toLowerCase()) ||
      p.requester.toLowerCase().includes(m.name.split(" ").slice(-1)[0].toLowerCase())
    )
  );

  function savePrayer() {
    if (!pform.requester || !pform.request) return;
    setPrayerRequests(p => [...p, { ...pform, id: Date.now(), date: today(), status:"Active", group: group.name }]);
    setPform({ requester:"", request:"", category:"Health", private:false });
    setModal(false);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <div style={{ fontWeight: 800, color: C.text, fontSize: 16 }}>Prayer Requests</div>
          <div style={{ fontSize: 13.5, color: C.muted, marginTop: 3 }}>{group.name} · {groupPrayers.length} requests</div>
        </div>
        <Btn color={C.text} onClick={() => setModal(true)}>+ Prayer Request</Btn>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 12 }}>
        {[["🙏","Total Requests",groupPrayers.length,C.text],["⏳","Active & Ongoing",groupPrayers.filter(p=>p.status==="Active"||p.status==="Ongoing").length,C.accent],["📝","Updates",groupPrayers.filter(p=>p.status==="Update").length,C.gold]].map(([icon,label,val,color]) => (
          <div key={label} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "14px 16px", textAlign: "center" }}>
            <div style={{ fontSize: 20 }}>{icon}</div>
            <div style={{ fontSize: 19, fontWeight: 700, color, marginTop: 3 }}>{val}</div>
            <div style={{ fontSize: 13, color: C.muted }}>{label}</div>
          </div>
        ))}
      </div>
      {groupPrayers.length === 0 ? (
        <div style={{ padding: "30px", textAlign: "center", background: C.card, borderRadius: 14, border: `1px solid ${C.border}` }}>
          <div style={{ fontSize: 22, marginBottom: 6, opacity: 0.6 }}>🙏</div>
          <div style={{ fontSize: 15, color: C.text, marginBottom: 6 }}>No prayer requests yet</div>
          <div style={{ fontSize: 13.5, color: C.muted }}>Add the first prayer request for {group.name}</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.08em" }}>Look Back</span>
            <select value={lookback} onChange={e => setLookback(+e.target.value)} style={{ ...inputStyle, width: 140 }}>
              {PRAYER_LOOKBACKS.map(lb => <option key={lb.days} value={lb.days}>{lb.label}</option>)}
            </select>
          </div>
          {(() => {
            const cutoff = new Date(Date.now() - lookback * 86400000).toISOString().slice(0, 10);
            const inWindow = groupPrayers.filter(p => p.date >= cutoff);
            const byWeek = {};
            for (const p of inWindow) { const w = weekOf(p.date); (byWeek[w] = byWeek[w] || []).push(p); }
            const weeks = Object.keys(byWeek).sort().reverse();
            if (!weeks.length) return <div style={{ fontSize: 13.5, color: C.muted, fontStyle: "italic" }}>No prayer requests in this window.</div>;
            return weeks.map(w => (
              <div key={w}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: C.accent }}>Week of {fmtDate(w)}</span>
                  <span style={{ flex: 1, height: 1, background: C.border }} />
                  <span style={{ fontSize: 12, color: C.muted, fontWeight: 600 }}>{byWeek[w].length} request{byWeek[w].length !== 1 ? "s" : ""}</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {byWeek[w].sort((a, b) => b.date.localeCompare(a.date)).map(p => (
            <div key={p.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "16px 18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <span style={{ fontWeight: 700, color: C.text }}>{p.private ? "Anonymous" : <PName name={p.requester} />}</span>
                  <Badge label={p.category} color={C.accent} />
                  {(p.status === "Answered" || p.status === "Follow-Up") ? <span style={{ background: C.green + "14", color: C.green, border: `1.5px solid ${C.green}`, borderRadius: 5, padding: "2px 10px", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap" }}>{p.status}</span> : <Badge label={p.status} color={statusColor[p.status]||C.muted} />}
                </div>
                <span style={{ fontSize: 13, color: C.muted, flexShrink: 0 }}>{fmtDate(p.date)}</span>
              </div>
              <p style={{ fontSize: 13, color: C.dim, lineHeight: 1.6, margin: 0 }}>{p.request}</p>
              {p.followUpNote && (
                <div style={{ marginTop: 10, padding: "10px 14px", background: C.green+"11", borderRadius: 9 }}>
                  <div style={{ fontSize: 11, color: C.green, fontWeight: 800, marginBottom: 4 }}>FOLLOW-UP</div>
                  <div style={{ fontSize: 12, color: C.green, fontWeight: 700 }}>{p.followUpNote}</div>
                </div>
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
                {["Active","Ongoing","Answered"].map(s => (
                  <button key={s} onClick={() => setPrayerRequests(ps => ps.map(x => x.id === p.id ? { ...x, status: s } : x))}
                    style={{ background: p.status===s?(statusColor[s]+"22"):"transparent", border: `${s==="Answered"?"1.5px":"1px"} solid ${p.status===s?statusColor[s]:(s==="Answered"?C.green:C.border)}`, color: p.status===s?statusColor[s]:(s==="Answered"?C.green:C.muted), borderRadius: 6, padding: "4px 10px", fontSize: 11, fontWeight: s==="Answered"?800:700, cursor: "pointer" }}>{s}</button>
                ))}
                <button onClick={() => { setUpdateOpen(updateOpen === p.id ? null : p.id); setUpdateText(""); }}
                  style={{ background: "#ffffff", border: `1.5px solid ${C.text}`, color: C.text, borderRadius: 6, padding: "4px 12px", fontSize: 11, fontWeight: 800, cursor: "pointer" }}>
                  Update{(p.updates?.length || 0) > 0 ? " (" + p.updates.length + ")" : ""}
                </button>
              </div>

              {updateOpen === p.id && (
                <div style={{ marginTop: 10, background: "#ffffff", border: `1px solid ${C.text}33`, borderRadius: 9, padding: "12px 14px" }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: C.text, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 8 }}>Updates</div>
                  {(p.updates || []).length === 0 && <div style={{ fontSize: 12.5, color: C.muted, fontStyle: "italic", marginBottom: 8 }}>No updates yet.</div>}
                  {(p.updates || []).map((u, i) => (
                    <div key={i} style={{ display: "flex", gap: 10, padding: "6px 0", borderBottom: `1px solid ${C.border}` }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: C.muted, whiteSpace: "nowrap" }}>{fmtDate(u.date)}</span>
                      <span style={{ fontSize: 13, color: C.text, lineHeight: 1.5 }}>{u.note}</span>
                    </div>
                  ))}
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    <input value={updateText} onChange={e => setUpdateText(e.target.value)} onKeyDown={e => e.key === "Enter" && addUpdate(p.id)}
                      placeholder="New information…" style={{ ...inputStyle, flex: 1, background: "#fff" }} />
                    <Btn small color={C.text} onClick={() => addUpdate(p.id)}>Add Update</Btn>
                  </div>
                </div>
              )}
                    </div>
                  ))}
                </div>
              </div>
            ));
          })()}
        </div>
      )}
      {modal && (
        <Modal title="New Prayer Request" onClose={() => setModal(false)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Inp label="Name / Requester" value={pform.requester} onChange={e => setPform(f => ({ ...f, requester: e.target.value }))} />
            <Txt label="Prayer Request" value={pform.request} onChange={e => setPform(f => ({ ...f, request: e.target.value }))} />
            <Sel label="Category" value={pform.category} onChange={e => setPform(f => ({ ...f, category: e.target.value }))}>
              {["Health","Family","Career","Missions","Finances","Praise","Other"].map(c => <option key={c}>{c}</option>)}
            </Sel>
            <label style={{ display: "flex", gap: 10, alignItems: "center", color: C.dim, fontSize: 14, cursor: "pointer" }}>
              <input type="checkbox" checked={pform.private} onChange={e => setPform(f => ({ ...f, private: e.target.checked }))} />
              Keep requester anonymous
            </label>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn outline color={C.muted} onClick={() => setModal(false)}>Cancel</Btn>
              <Btn color={C.text} onClick={savePrayer}>Submit</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── LG Events Tab ─────────────────────────────────────────────────────────────
const LG_EVENT_TYPES = [
  { value:"breakfast", icon:"🍳", label:"Breakfast" },
  { value:"dinner", icon:"🍽", label:"Dinner" },
  { value:"cookout", icon:"🔥", label:"Cookout" },
  { value:"game night", icon:"🎲", label:"Game Night" },
  { value:"study", icon:"📖", label:"Bible Study" },
  { value:"prayer", icon:"🙏", label:"Prayer Night" },
  { value:"service", icon:"🤝", label:"Service" },
  { value:"celebration", icon:"🎉", label:"Celebration" },
  { value:"retreat", icon:"⛺", label:"Retreat" },
  { value:"other", icon:"📌", label:"Other" },
];

// Seed events (sample) — keyed by life group id
const LG_EVENT_SEED = {
  1: [
    { id: 9201, title: "LifeGroup Christmas Breakfast", type: "breakfast", date: "2026-12-20", time: "8:45 AM", location: "NorthPointe Campus – Rm 201", host: "Rex & Jeanene Russell",
      description: "Full breakfast spread before class the Sunday before Christmas. Sign-up sheet on the room door: Whitakers bringing breakfast casseroles (2), Hooks bringing cinnamon rolls, Palmers on fruit trays, Kendricks on juice/coffee cups. Russells supply the coffee urns and paper goods. Setup crew (Scarbroughs + Barnetts) arrive 8:15. We'll eat at 8:45 sharp so teaching starts on time at 9:45 — short devotional from Luke 2 between plates.",
      rsvpList: [], notes: "Headcount by Dec 17 for table setup. Bring a wrapped $10 white-elephant gift if you want in on the game after class. Cleanup done by 11:05 for second service.", status: "upcoming" },
    { id: 9202, title: "Game Night at the Hastys'", type: "game night", date: "2027-01-16", time: "6:00 PM", location: "Shane & Ashley Hasty's home — 412 Boling Ranch Rd, Joshua", host: "Shane & Ashley Hasty",
      description: "Bring-a-snack game night. Tables for Codenames, Rook, 42 (dominoes — Gary Killian defending his title), and Catan in the back room for the serious crowd. Kids welcome — the Hastys' game room downstairs will have a movie and popcorn with two student-ministry babysitters (love offering for them at the door). Chili and cornbread provided by the hosts; bring a snack or dessert to share and your own drinks.",
      rsvpList: [], notes: "Park along the north side of Boling Ranch Rd — leave the driveway for the Aylwins and Renauds. Text Ashley for the gate code. Wrap up around 9:30.", status: "upcoming" },
    { id: 9203, title: "Men's Retreat — Glen Rose", type: "retreat", date: "2027-02-20", time: "4:00 PM", location: "Riverbend Retreat Center, Glen Rose, TX", host: "Rex Russell & Mike Scarbrough",
      description: "Friday 4 PM through Saturday 4 PM at Riverbend Retreat Center on the Brazos. Theme: 'Men of the Word' — three sessions through 1 Timothy led by Rex, with breakout discussion circles after each. Friday night brisket cooked on-site by the Scarbrough crew, late-night horseshoes and fire pit; Saturday sunrise fishing on the river for the early risers, group hike at 10, final session and commissioning at 2. Lodge bunks — bring a sleeping bag, pillow, Bible, journal, and a camp chair.",
      rsvpList: [], notes: "$55/man covers lodging and all meals — cash or check to Mike by Feb 8. Carpool from the church north lot, leaving 2:30 PM Friday. Scholarships quietly available — talk to Rex, nobody stays home over money.", status: "upcoming" },
  ],
};

function LGEventsTab({ group }) {
  const [lgEvents, setLGEvents] = useStored("cos2-lg-events-v2-" + group.id, LG_EVENT_SEED[group.id] || []);
  const [editingEvent, setEditingEvent] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [filter, setFilter] = useState("all");

  const blankEvent = type => ({ id: Date.now(), title:"", type: type||"other", date: today(), time:"", location:"", description:"", host:"", rsvpList:[], notes:"", status:"upcoming" });
  const getType = v => LG_EVENT_TYPES.find(t => t.value === v) || { icon:"📌", label:"Other" };

  const save = () => {
    if (!editingEvent?.title) return;
    setLGEvents(prev => prev.some(e => e.id === editingEvent.id) ? prev.map(e => e.id === editingEvent.id ? editingEvent : e) : [editingEvent, ...prev]);
    setEditingEvent(null);
  };

  const filtered = lgEvents.filter(e => filter === "all" || e.status === filter);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div>
          <div style={{ fontWeight: 800, color: C.text, fontSize: 16 }}>Events</div>
          <div style={{ fontSize: 13.5, color: C.muted, marginTop: 3 }}>{group.name} · {lgEvents.length} event{lgEvents.length !== 1 ? "s" : ""}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {["all","upcoming","past"].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              style={{ background: filter===f?C.accent:C.card, color: filter===f?"#fff":C.muted, border: `1px solid ${filter===f?C.accent:C.border}`, borderRadius: 8, padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer", textTransform: "capitalize" }}>{f}</button>
          ))}
        </div>
      </div>

      {/* Quick Create */}
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 12 }}>Quick Create</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))", gap: 8 }}>
          {LG_EVENT_TYPES.map(et => (
            <button key={et.value} onClick={() => setEditingEvent(blankEvent(et.value))}
              style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 10, padding: "10px 6px", cursor: "pointer", textAlign: "center", color: C.text, fontSize: 11, fontWeight: 700 }}>
              <div style={{ fontSize: 20, marginBottom: 4 }}>{et.icon}</div>
              <div>{et.label}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Edit form */}
      {editingEvent && (
        <div style={{ background: C.card, border: `1px solid ${C.accent}44`, borderRadius: 10, padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
            <div style={{ fontWeight: 600, color: C.text, fontSize: 14 }}>{getType(editingEvent.type).icon} {lgEvents.find(e => e.id === editingEvent.id) ? "Edit Event" : "New Event"}</div>
            <button onClick={() => setEditingEvent(null)} style={{ background: "none", border: "none", color: C.muted, fontSize: 20, cursor: "pointer" }}>✕</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div style={{ gridColumn: "1/-1" }}><Inp label="Title" value={editingEvent.title} onChange={e => setEditingEvent(ev => ({ ...ev, title: e.target.value }))} placeholder="Event title" /></div>
            <Sel label="Type" value={editingEvent.type} onChange={e => setEditingEvent(ev => ({ ...ev, type: e.target.value }))}>
              {LG_EVENT_TYPES.map(t => <option key={t.value} value={t.value}>{t.icon} {t.label}</option>)}
            </Sel>
            <Sel label="Status" value={editingEvent.status} onChange={e => setEditingEvent(ev => ({ ...ev, status: e.target.value }))}>
              <option value="upcoming">Upcoming</option><option value="past">Past</option><option value="cancelled">Cancelled</option>
            </Sel>
            <Inp label="Date" type="date" value={editingEvent.date} onChange={e => setEditingEvent(ev => ({ ...ev, date: e.target.value }))} />
            <Inp label="Time" value={editingEvent.time} onChange={e => setEditingEvent(ev => ({ ...ev, time: e.target.value }))} placeholder="6:30 PM" />
            <Inp label="Location" value={editingEvent.location} onChange={e => setEditingEvent(ev => ({ ...ev, location: e.target.value }))} />
            <Inp label="Host" value={editingEvent.host} onChange={e => setEditingEvent(ev => ({ ...ev, host: e.target.value }))} />
            <div style={{ gridColumn: "1/-1" }}><Txt label="Description" value={editingEvent.description} onChange={e => setEditingEvent(ev => ({ ...ev, description: e.target.value }))} placeholder="Details, what to bring, theme..." /></div>
          </div>
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 10 }}>RSVP — Who is Coming ({(editingEvent.rsvpList||[]).length})</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 6, maxHeight: 200, overflowY: "auto" }}>
              {group.members.map(m => {
                const rsvped = (editingEvent.rsvpList||[]).includes(m.id);
                return (
                  <div key={m.id} onClick={() => setEditingEvent(ev => ({ ...ev, rsvpList: rsvped ? ev.rsvpList.filter(x => x !== m.id) : [...(ev.rsvpList||[]), m.id] }))}
                    style={{ background: rsvped?C.accent+"33":C.bg, border: `1px solid ${rsvped?C.accent:C.border}`, borderRadius: 8, padding: "7px 10px", cursor: "pointer", fontSize: 12, color: rsvped?C.accent:C.muted, fontWeight: rsvped?700:400 }}>
                    {rsvped ? "✓ " : ""}{m.name}
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 }}>
            <Btn outline color={C.muted} onClick={() => setEditingEvent(null)}>Cancel</Btn>
            <Btn onClick={save}>Save Event</Btn>
          </div>
        </div>
      )}

      {filtered.length === 0 && !editingEvent && (
        <div style={{ padding: "30px", textAlign: "center", background: C.card, borderRadius: 14, border: `1px solid ${C.border}` }}>
          <div style={{ fontSize: 22, marginBottom: 6, opacity: 0.6 }}>🎉</div>
          <div style={{ fontSize: 15, color: C.text, marginBottom: 6 }}>No events yet</div>
          <div style={{ fontSize: 13.5, color: C.muted }}>Use Quick Create above to schedule your first event</div>
        </div>
      )}

      {["upcoming","past","cancelled"].map(status => {
        const grp = filtered.filter(e => e.status === status);
        if (!grp.length) return null;
        const labels = { upcoming:"Upcoming", past:"Past Events", cancelled:"Cancelled" };
        return (
          <div key={status}>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, borderBottom: `1px solid ${C.border}`, paddingBottom: 8, marginBottom: 12 }}>{labels[status]} ({grp.length})</div>
            {grp.map(ev => (
              <div key={ev.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, marginBottom: 10, overflow: "hidden" }}>
                <div onClick={() => setExpandedId(expandedId === ev.id ? null : ev.id)}
                  style={{ padding: "14px 18px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 4 }}>
                      <span style={{ fontSize: 18 }}>{getType(ev.type).icon}</span>
                      <span style={{ fontWeight: 600, color: C.text, fontSize: 15 }}>{ev.title || "(Untitled)"}</span>
                    </div>
                    <div style={{ fontSize: 13, color: C.muted }}>{fmtDate(ev.date)}{ev.time ? " · "+ev.time : ""}{ev.location ? " · "+ev.location : ""}</div>
                    {ev.rsvpList?.length > 0 && <div style={{ fontSize: 13, color: C.accent, marginTop: 2 }}>{ev.rsvpList.length} RSVP{ev.rsvpList.length !== 1 ? "s" : ""}</div>}
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <Btn small outline color={C.accent} onClick={e => { e.stopPropagation(); setEditingEvent(ev); }}>Edit</Btn>
                    <Btn small danger onClick={e => { e.stopPropagation(); setLGEvents(es => es.filter(x => x.id !== ev.id)); }}>✕</Btn>
                    <span style={{ color: C.muted }}>{expandedId === ev.id ? "▲" : "▼"}</span>
                  </div>
                </div>
                {expandedId === ev.id && (
                  <div style={{ borderTop: `1px solid ${C.border}`, padding: "14px 18px", background: C.bg }}>
                    {ev.description && <p style={{ fontSize: 13, color: C.dim, marginBottom: 10 }}>{ev.description}</p>}
                    {ev.host && <div style={{ fontSize: 13.5, color: C.muted, marginBottom: 8 }}>Host: {ev.host}</div>}
                    {ev.rsvpList?.length > 0 && (
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>RSVPs ({ev.rsvpList.length})</div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {ev.rsvpList.map(id => {
                            const member = group.members.find(m => m.id === id);
                            return member ? <span key={id} style={{ background: C.accent+"22", color: C.accent, border: `1px solid ${C.accent}44`, borderRadius: 6, padding: "3px 10px", fontSize: 12, fontWeight: 700 }}>{member.name}</span> : null;
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

// ── LG Teaching Hub ───────────────────────────────────────────────────────────
// Curated video resource library for life group teaching (real public sites)
const VIDEO_LIBRARY = [
  { title: "BibleProject", url: "https://bibleproject.com/explore/", source: "bibleproject.com", category: "Bible Study", desc: "Free animated book overviews, themes, and word studies — great 5-10 minute discussion starters." },
  { title: "RightNow Media", url: "https://www.rightnowmedia.org", source: "rightnowmedia.org", category: "Series Library", desc: "Huge streaming library of group studies (church subscription) — Francis Chan, Matt Chandler, J.D. Greear, and more." },
  { title: "The Chosen", url: "https://watch.thechosen.tv", source: "thechosen.tv", category: "Series", desc: "Free multi-season series on the life of Jesus — episode-by-episode discussion guides available." },
  { title: "Alpha Film Series", url: "https://alphausa.org/alpha-film-series/", source: "alphausa.org", category: "Evangelism", desc: "Video series exploring the basics of the Christian faith — built for group conversation." },
  { title: "Christianity Explored", url: "https://www.christianityexplored.org", source: "christianityexplored.org", category: "Evangelism", desc: "Seven-week video journey through Mark's Gospel for seekers and new believers." },
  { title: "Look at the Book (John Piper)", url: "https://www.desiringgod.org/labs", source: "desiringgod.org", category: "Bible Study", desc: "Short screen-draw studies walking phrase by phrase through Scripture." },
  { title: "Ligonier Teaching Series", url: "https://www.ligonier.org/learn/series", source: "ligonier.org", category: "Theology", desc: "R.C. Sproul and Ligonier teachers on doctrine, church history, and apologetics." },
  { title: "The Gospel Coalition — Courses", url: "https://www.thegospelcoalition.org/courses/", source: "thegospelcoalition.org", category: "Theology", desc: "Free video courses on books of the Bible, theology, and ministry." },
  { title: "Lifeway Smallgroup Studies", url: "https://www.lifeway.com/en/shop/bible-studies", source: "lifeway.com", category: "Series Library", desc: "Video-based group studies with leader guides and member books." },
  { title: "The Art of Marriage (FamilyLife)", url: "https://www.familylife.com/art-of-marriage/", source: "familylife.com", category: "Marriage & Family", desc: "Six-session video event on God's design for marriage." },
  { title: "Paul Tripp Ministries", url: "https://www.paultripp.com/video", source: "paultripp.com", category: "Marriage & Family", desc: "Short videos on marriage, parenting, and everyday gospel living." },
  { title: "Crazy Love (Francis Chan)", url: "https://www.crazylove.org/videos", source: "crazylove.org", category: "Discipleship", desc: "Francis Chan videos and study content on wholehearted discipleship." },
  { title: "Eyewitness Bible Series", url: "https://eyewitnessbible.org", source: "eyewitnessbible.org", category: "Series", desc: "Free first-person monologue videos through books of the Bible — strong discussion springboards." },
  { title: "The Bible Recap", url: "https://www.thebiblerecap.com", source: "thebiblerecap.com", category: "Bible Study", desc: "Daily recap videos/podcasts pairing with a chronological read-through plan." },
  { title: "Explore God", url: "https://www.exploregod.com/videos", source: "exploregod.com", category: "Apologetics", desc: "Short, honest videos on life's big questions — built for skeptic-friendly discussion." },
  { title: "Village Church Resources", url: "https://www.tvcresources.net", source: "tvcresources.net", category: "Sermons & Studies", desc: "Free sermons, studies, and group guides from The Village Church." },
];

// Seed teaching plan (sample) — keyed by life group id
const LG_TEACHING_SEED = {
  1: [
    { id: 9301, title: "Sound Doctrine, Amazing Grace", scripture: "1 Timothy 1", date: "2026-12-13", speaker: "Rex Russell", keyVerses: "1 Timothy 1:15", outline: "I. Why Paul left Timothy in Ephesus (1:3-7) — guard the message\nII. The law is good when used lawfully (1:8-11)\nIII. Paul's testimony: the worst sinner, saved (1:12-17)\nIV. Fight the good fight; hold faith and a good conscience (1:18-20)", application: "Where have you drifted toward 'different doctrine' — adding to or subtracting from the gospel? Share one area where grace found you at your worst.", resources: "BibleProject — 1 Timothy overview video (bibleproject.com); Ligonier: 'The Pastoral Epistles' series intro", notes: "" },
    { id: 9302, title: "A Praying, Peaceable People", scripture: "1 Timothy 2:1-7", date: "2026-12-20", speaker: "Rex Russell", keyVerses: "1 Timothy 2:5", outline: "I. First of all: pray for all people (2:1-2)\nII. Pray for kings and authorities — even hard ones\nIII. Why: God desires all to be saved (2:3-4)\nIV. One God, one Mediator, one ransom (2:5-7)", application: "Build a group prayer list for leaders — local, state, national — and actually pray it weekly. Who is one 'unlikely' person you'll pray toward salvation?", resources: "TGC course on the Pastorals; printable prayer-for-leaders card for the group", notes: "" },
    { id: 9303, title: "Men and Women in the Household of God", scripture: "1 Timothy 2:8-15", date: "2026-12-27", speaker: "Mike Scarbrough", keyVerses: "1 Timothy 2:8", outline: "I. Holy hands without anger or quarreling (2:8)\nII. Adornment that fits godliness (2:9-10)\nIII. The hard verses — reading 11-15 with care and context\nIV. What this looks like at NorthPointe", application: "Come having read the passage twice. What does 'adorning the gospel' look like for men and for women in our group this year?", resources: "Ligonier articles on 1 Tim 2; Look at the Book (desiringgod.org/labs) on 2:8-15", notes: "" },
    { id: 9304, title: "Qualified to Lead", scripture: "1 Timothy 3", date: "2027-01-03", speaker: "Rex Russell", keyVerses: "1 Timothy 3:15", outline: "I. Overseers: above reproach at home first (3:1-7)\nII. Deacons and their households (3:8-13)\nIII. Why it matters: the church is the pillar of truth (3:14-15)\nIV. Great indeed is the mystery of godliness (3:16)", application: "Pray by name for our elders and deacons this week. Which qualification challenges you personally — regardless of office?", resources: "NorthPointe elder/deacon rosters in this app; BibleProject word study: 'Servant'", notes: "" },
    { id: 9305, title: "Train Yourself for Godliness", scripture: "1 Timothy 4", date: "2027-01-10", speaker: "Shane Hasty", keyVerses: "1 Timothy 4:7-8", outline: "I. Deceitful spirits and good gifts received with thanks (4:1-5)\nII. Train for godliness — value in every way (4:6-10)\nIII. Set an example: speech, conduct, love, faith, purity (4:11-14)\nIV. Keep a close watch on yourself and the teaching (4:15-16)", application: "Pick one 'training rep' for the next 30 days — a fixed time in the Word, a fast, a serving commitment — and tell your table so they can ask you about it.", resources: "Donald Whitney, 'Spiritual Disciplines' (summary handout); The Bible Recap reading plan", notes: "" },
    { id: 9306, title: "Godliness with Contentment", scripture: "1 Timothy 6", date: "2027-01-17", speaker: "Rex Russell", keyVerses: "1 Timothy 6:6", outline: "I. Honor in every station (5:1-2; 6:1-2 overview)\nII. Great gain: godliness with contentment (6:3-10)\nIII. Flee, pursue, fight, take hold (6:11-16)\nIV. A charge to the rich: generous, ready to share (6:17-19)\nV. Guard the deposit (6:20-21)", application: "Where is 'the love of money' quietly steering a decision in your life right now? What would radical generosity look like for our group this spring?", resources: "Randy Alcorn, 'The Treasure Principle' (group copies available); tie-in: spring serve project planning", notes: "" },
  ],
};

function LGTeachingTab({ group }) {
  const [teachSessions, setTeachSessions] = useStored("cos2-lg-teaching-v2-" + group.id, LG_TEACHING_SEED[group.id] || []);
  const [videoLinks, setVideoLinks] = useStored("cos2-lg-videos-" + group.id, []);
  const [subTab, setSubTab] = useState("sessions");
  const [editSession, setEditSession] = useState(null);
  const [showVideoForm, setShowVideoForm] = useState(false);
  const [newVideo, setNewVideo] = useState({ title:"", url:"", speaker:"", date: today(), notes:"" });

  const blankSession = () => ({ id: Date.now(), title:"", scripture:"", date: today(), speaker:"", outline:"", notes:"", keyVerses:"", application:"", resources:"" });

  const saveSession = () => {
    if (!editSession?.title) return;
    setTeachSessions(prev => prev.some(s => s.id === editSession.id) ? prev.map(s => s.id === editSession.id ? editSession : s) : [editSession, ...prev]);
    setEditSession(null);
  };

  const addVideo = () => {
    if (!newVideo.title.trim()) return;
    setVideoLinks(v => [{ ...newVideo, id: Date.now() }, ...v]);
    setNewVideo({ title:"", url:"", speaker:"", date: today(), notes:"" });
    setShowVideoForm(false);
  };

  const getYTId = url => { const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/); return m ? m[1] : null; };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {[["sessions","Sessions"],["videos","Videos"],["resources","Resources"]].map(([v,l]) => (
          <button key={v} onClick={() => setSubTab(v)}
            style={{ background: subTab===v?C.accent:C.card, color: subTab===v?"#fff":C.muted, border: `1px solid ${subTab===v?C.accent:C.border}`, borderRadius: 8, padding: "8px 18px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{l}</button>
        ))}
      </div>

      {subTab === "sessions" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 13.5, color: C.muted }}>{teachSessions.length} session{teachSessions.length !== 1 ? "s" : ""}</div>
            <Btn onClick={() => setEditSession(blankSession())}>+ New Session</Btn>
          </div>
          {editSession && (
            <div style={{ background: C.card, border: `1px solid ${C.accent}44`, borderRadius: 10, padding: 20 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <div style={{ gridColumn: "1/-1" }}><Inp label="Title / Series" value={editSession.title} onChange={e => setEditSession(s => ({ ...s, title: e.target.value }))} placeholder="Teaching title or series" /></div>
                <Inp label="Scripture" value={editSession.scripture} onChange={e => setEditSession(s => ({ ...s, scripture: e.target.value }))} placeholder="John 3:16" />
                <Inp label="Date" type="date" value={editSession.date} onChange={e => setEditSession(s => ({ ...s, date: e.target.value }))} />
                <div style={{ gridColumn: "1/-1" }}><Inp label="Speaker / Teacher" value={editSession.speaker} onChange={e => setEditSession(s => ({ ...s, speaker: e.target.value }))} /></div>
              </div>
              <div style={{ marginTop: 12 }}><Txt label="Key Verses" value={editSession.keyVerses} onChange={e => setEditSession(s => ({ ...s, keyVerses: e.target.value }))} /></div>
              <div style={{ marginTop: 12 }}><Txt label="Teaching Outline" value={editSession.outline} onChange={e => setEditSession(s => ({ ...s, outline: e.target.value }))} style={{ minHeight: 140, fontFamily: "monospace" }} /></div>
              <div style={{ marginTop: 12 }}><Txt label="Application / Discussion Questions" value={editSession.application} onChange={e => setEditSession(s => ({ ...s, application: e.target.value }))} /></div>
              <div style={{ marginTop: 12 }}><Txt label="Notes" value={editSession.notes} onChange={e => setEditSession(s => ({ ...s, notes: e.target.value }))} /></div>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16 }}>
                <Btn outline color={C.muted} onClick={() => setEditSession(null)}>Cancel</Btn>
                <Btn onClick={saveSession}>Save Session</Btn>
              </div>
            </div>
          )}
          {!teachSessions.length && !editSession && (
            <div style={{ padding: "30px", textAlign: "center", background: C.card, borderRadius: 14, border: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 22, marginBottom: 6, opacity: 0.6 }}>📖</div>
              <div style={{ fontSize: 15, color: C.text, marginBottom: 6 }}>No sessions yet</div>
              <div style={{ fontSize: 13.5, color: C.muted }}>Click New Session to log a teaching</div>
            </div>
          )}
          {teachSessions.map(s => (
            <div key={s.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "16px 18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>{s.title || "Untitled"}</div>
                  <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{s.scripture}{s.date ? " · "+s.date : ""}{s.speaker ? " · "+s.speaker : ""}</div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <Btn small outline color={C.accent} onClick={() => setEditSession(s)}>Edit</Btn>
                  <Btn small danger onClick={() => setTeachSessions(prev => prev.filter(x => x.id !== s.id))}>✕</Btn>
                </div>
              </div>
              {s.outline && <pre style={{ fontSize: 12, color: C.dim, whiteSpace: "pre-wrap", margin: "10px 0 0", fontFamily: "monospace", lineHeight: 1.6, background: C.bg, borderRadius: 8, padding: "10px 14px" }}>{s.outline.substring(0,300)}{s.outline.length > 300 ? "..." : ""}</pre>}
              {s.application && <div style={{ marginTop: 10, padding: "10px 14px", background: C.accent+"11", borderRadius: 9, fontSize: 12, color: C.dim }}><div style={{ fontWeight: 700, color: C.accent, marginBottom: 4 }}>Discussion</div>{s.application.substring(0,200)}{s.application.length > 200 ? "..." : ""}</div>}
            </div>
          ))}
        </div>
      )}

      {subTab === "videos" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 18 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text, marginBottom: 4 }}>Video Library — Recommended for Life Groups</div>
            <div style={{ fontSize: 12.5, color: C.muted, marginBottom: 14 }}>Click any resource to open the site in a new tab.</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 10 }}>
              {VIDEO_LIBRARY.map(v => (
                <a key={v.title} href={v.url} target="_blank" rel="noreferrer"
                  style={{ display: "block", background: C.bg, border: `1px solid ${C.border}`, borderRadius: 10, padding: "12px 14px", textDecoration: "none", minWidth: 0 }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = C.accent; e.currentTarget.style.boxShadow = "0 4px 14px rgba(15,23,42,0.08)"; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.boxShadow = "none"; }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 700, color: C.text }}>{v.title}</span>
                    <span style={{ fontSize: 14, color: C.accent, flexShrink: 0 }}>↗</span>
                  </div>
                  <div style={{ marginBottom: 6 }}><Badge label={v.category} color={C.purple} /></div>
                  <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.5 }}>{v.desc}</div>
                  <div style={{ fontSize: 11.5, color: C.accent, fontWeight: 600, marginTop: 6 }}>{v.source}</div>
                </a>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text }}>{group.name} Saved Videos · {videoLinks.length}</div>
            <Btn onClick={() => setShowVideoForm(!showVideoForm)}>+ Add Video</Btn>
          </div>
          {showVideoForm && (
            <div style={{ background: C.card, border: `1px solid ${C.accent}44`, borderRadius: 10, padding: 20 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <Inp label="Title" value={newVideo.title} onChange={e => setNewVideo(v => ({ ...v, title: e.target.value }))} />
                <Inp label="Speaker" value={newVideo.speaker} onChange={e => setNewVideo(v => ({ ...v, speaker: e.target.value }))} />
                <div style={{ gridColumn: "1/-1" }}><Inp label="YouTube URL" value={newVideo.url} onChange={e => setNewVideo(v => ({ ...v, url: e.target.value }))} placeholder="https://youtu.be/..." /></div>
                <Inp label="Date" type="date" value={newVideo.date} onChange={e => setNewVideo(v => ({ ...v, date: e.target.value }))} />
                <Inp label="Notes" value={newVideo.notes} onChange={e => setNewVideo(v => ({ ...v, notes: e.target.value }))} />
              </div>
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 14 }}>
                <Btn outline color={C.muted} onClick={() => setShowVideoForm(false)}>Cancel</Btn>
                <Btn onClick={addVideo}>Save</Btn>
              </div>
            </div>
          )}
          {!videoLinks.length && !showVideoForm && (
            <div style={{ padding: "30px", textAlign: "center", background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, color: C.muted }}>
              <div style={{ fontSize: 22, marginBottom: 6, opacity: 0.6 }}>🎬</div>
              <div style={{ fontSize: 15, color: C.text, marginBottom: 6 }}>No videos saved yet</div>
              <div style={{ fontSize: 13 }}>Save YouTube links to teaching videos for your group</div>
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 14 }}>
            {videoLinks.map(v => {
              const ytId = getYTId(v.url);
              return (
                <div key={v.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, overflow: "hidden" }}>
                  {ytId && <iframe width="100%" height="160" src={`https://www.youtube.com/embed/${ytId}`} frameBorder="0" allowFullScreen style={{ display: "block" }} />}
                  <div style={{ padding: "12px 14px" }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: C.text, marginBottom: 3 }}>{v.title}</div>
                    <div style={{ fontSize: 13, color: C.muted }}>{v.speaker}{v.date ? " · "+v.date : ""}</div>
                    {v.notes && <div style={{ fontSize: 12, color: C.dim, marginTop: 4, fontStyle: "italic" }}>{v.notes}</div>}
                    <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                      {v.url && <a href={v.url} target="_blank" rel="noreferrer" style={{ background: C.bg, color: C.accent, border: `1px solid ${C.border}`, borderRadius: 6, padding: "4px 10px", textDecoration: "none", fontSize: 12 }}>Open ↗</a>}
                      <Btn small danger onClick={() => setVideoLinks(vl => vl.filter(x => x.id !== v.id))}>Remove</Btn>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === "resources" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontWeight: 600, color: C.text, fontSize: 15, marginBottom: 6 }}>Biblical Reference Resources</div>
          {[
            { name:"Blue Letter Bible", desc:"Strong's concordance, Greek/Hebrew lexicons, commentaries, interlinear", url:"https://www.blueletterbible.org" },
            { name:"Bible Gateway", desc:"All major translations, parallel Bible, verse search", url:"https://www.biblegateway.com" },
            { name:"Bible Hub", desc:"Parallel commentaries, Strong's, Treasury of Scripture", url:"https://biblehub.com" },
            { name:"Got Questions", desc:"Theological Q&A, doctrine explanations, life application", url:"https://www.gotquestions.org" },
            { name:"Desiring God", desc:"John Piper sermons, articles, devotionals", url:"https://www.desiringgod.org" },
            { name:"The Gospel Coalition", desc:"Reformed theology, sermons, book reviews, discipleship", url:"https://www.thegospelcoalition.org" },
            { name:"Ligonier Ministries", desc:"R.C. Sproul teachings, Tabletalk magazine, theology", url:"https://www.ligonier.org" },
            { name:"Open Bible", desc:"Topical studies, daily verses, concordance", url:"https://www.openbible.info" },
          ].map(r => (
            <a key={r.name} href={r.url} target="_blank" rel="noreferrer"
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, background: C.card, border: `1px solid ${C.border}`, borderRadius: 11, padding: "14px 18px", textDecoration: "none" }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{r.name}</div>
                <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{r.desc}</div>
              </div>
              <span style={{ fontSize: 18, color: C.accent }}>↗</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Life Groups View ──────────────────────────────────────────────────────────
// ── LG Export (pull member lists with chosen fields) ─────────────────────────
const EXPORT_FIELDS = [
  { key: "email",      label: "Email" },
  { key: "phone",      label: "Phone" },
  { key: "address",    label: "Address" },
  { key: "birthday",   label: "Birthday" },
  { key: "joined",     label: "Joined" },
  { key: "attendance", label: "Attendance %" },
  { key: "lastContact",label: "Last Contact" },
];
const EXPORT_PRESETS = {
  "Names Only":                   [],
  "Names + Emails":               ["email"],
  "Names + Emails + Phones":      ["email", "phone"],
  "Names + Phones":               ["phone"],
  "Contact Sheet (Email, Phone, Address)": ["email", "phone", "address"],
  "Full Details":                 EXPORT_FIELDS.map(f => f.key),
};

function LGExportTab({ group }) {
  const [extras] = useStored("cos2-people", {});
  const [fields, setFields] = useState(["email", "phone"]);
  const [preset, setPreset] = useState("Names + Emails + Phones");
  const [copied, setCopied] = useState(false);

  const byLast = (a, b) => a.name.split(" ").slice(-1)[0].localeCompare(b.name.split(" ").slice(-1)[0]) || a.name.localeCompare(b.name);
  const members = [...group.members].sort(byLast);

  const valueFor = (m, key) => {
    const ex = extras[(m.name || "").toLowerCase()] || {};
    switch (key) {
      case "email":       return ex.email || m.email || "";
      case "phone":       return fmtPhone(ex.cell || m.phone || "");
      case "address":     return ex.address || "";
      case "birthday":    return ex.birthday ? fmtDate(ex.birthday) : "";
      case "joined":      return fmtDate(m.joined);
      case "attendance":  { const a = LG_ATTENDANCE[String(m.id)]; return a ? a.pct + "%" : (m.attendance != null ? m.attendance + "%" : ""); }
      case "lastContact": return fmtDate(m.lastContact);
      default:            return "";
    }
  };

  const cols = ["Name", ...EXPORT_FIELDS.filter(f => fields.includes(f.key)).map(f => f.label)];
  const rows = members.map(m => [m.name, ...EXPORT_FIELDS.filter(f => fields.includes(f.key)).map(f => valueFor(m, f.key))]);

  function applyPreset(name) {
    setPreset(name);
    if (EXPORT_PRESETS[name]) setFields(EXPORT_PRESETS[name]);
  }
  function toggleField(key) {
    setFields(f => f.includes(key) ? f.filter(x => x !== key) : [...f, key]);
    setPreset("Custom");
  }
  function copyList() {
    const text = [cols.join("\t"), ...rows.map(r => r.join("\t"))].join("\n");
    navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }
  function downloadCSV() {
    const esc = v => '"' + String(v).replace(/"/g, '""') + '"';
    const csv = [cols.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = group.name.replace(/\s+/g, "-").toLowerCase() + "-" + (preset === "Custom" ? "list" : preset.replace(/\s+/g, "-").toLowerCase()) + ".csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "14px 18px", display: "flex", gap: 14, alignItems: "flex-end", flexWrap: "wrap" }}>
        <div style={{ minWidth: 260 }}>
          <Sel label="What do you want to pull?" value={preset} onChange={e => applyPreset(e.target.value)}>
            {Object.keys(EXPORT_PRESETS).map(p => <option key={p}>{p}</option>)}
            <option>Custom</option>
          </Sel>
        </div>
        <div style={{ flex: 1, minWidth: 280 }}>
          <Field label="Fields (click to add or remove — Name is always included)">
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <span style={{ background: C.accent, color: "#fff", borderRadius: 7, padding: "6px 12px", fontSize: 12.5, fontWeight: 600 }}>✓ Name</span>
              {EXPORT_FIELDS.map(f => {
                const on = fields.includes(f.key);
                return (
                  <button key={f.key} onClick={() => toggleField(f.key)}
                    style={{ background: on ? C.accent : C.bg, color: on ? "#fff" : C.muted, border: `1px solid ${on ? C.accent : C.border}`, borderRadius: 7, padding: "6px 12px", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>
                    {on ? "✓ " : ""}{f.label}
                  </button>
                );
              })}
            </div>
          </Field>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Btn small outline color={C.accent} onClick={copyList}>{copied ? "✓ Copied" : "Copy List"}</Btn>
          <Btn small onClick={downloadCSV}>Download CSV</Btn>
        </div>
      </div>

      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ background: C.accent }}>
                {cols.map(c => <th key={c} style={{ textAlign: "left", padding: "9px 14px", color: "#fff", fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap" }}>{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} style={{ background: i % 2 ? C.bg : C.card, borderTop: `1px solid ${C.border}` }}>
                  {r.map((v, j) => (
                    <td key={j} style={{ padding: "7px 14px", color: v ? C.text : C.muted, whiteSpace: "nowrap" }}>
                      {j === 0 ? <PName name={v} style={{ fontWeight: 600 }} /> : (v || "—")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ padding: "8px 14px", fontSize: 12, color: C.muted, borderTop: `1px solid ${C.border}` }}>{rows.length} members · Copy List pastes straight into Excel, Sheets, or an email</div>
      </div>
    </div>
  );
}

function LifeGroupsView({ lifeGroups, prayerRequests, setPrayerRequests }) {
  const [selectedGroup, setSelectedGroup] = useState(lifeGroups.find(g => g.name === "Russell LifeGroup")?.id ?? lifeGroups[0]?.id ?? null);
  const [lgTab, setLgTab] = useState("quick view");  // quick view | lg today | roster | joined us | follow-up | prayer | events | teaching | attendance | meetings
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [memberDetail, setMemberDetail] = useState(null);
  const [meetingDetail, setMeetingDetail] = useState(null);
  const [filterAbsent, setFilterAbsent] = useState("all"); // all | at-risk | perfect
  const headerRef = useRef(null);

  // When switching sub-tabs, slide the group header to the top of the viewport
  const goTab = (t) => {
    setLgTab(t);
    setTimeout(() => headerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 0);
  };

  const group = lifeGroups.find(g => g.id === selectedGroup);
  // Only Russell LifeGroup (id=1) has full attendance tracking
  const hasTracking = selectedGroup === 1;

  const attColor = p => p >= 90 ? C.green : p >= 70 ? C.gold : C.red;
  const totalMembers = lifeGroups.reduce((s, g) => s + g.members.length, 0);
  const atRiskCount = group ? group.members.filter(m => {
    const att = LG_ATTENDANCE[String(m.id)];
    return att && att.consecAbsent >= 3;
  }).length : 0;

  const getMembers = () => {
    if (!group) return [];
    let ms = group.members.filter(m => m.name.toLowerCase().includes(search.toLowerCase()));
    if (filterAbsent === "at-risk") ms = ms.filter(m => { const a = LG_ATTENDANCE[String(m.id)]; return a && a.consecAbsent >= 2; });
    if (filterAbsent === "perfect") ms = ms.filter(m => { const a = LG_ATTENDANCE[String(m.id)]; return a && a.pct >= 90; });
    return ms.sort((a, b) => {
      if (sortBy === "name") return a.name.localeCompare(b.name);
      const aa = LG_ATTENDANCE[String(a.id)], ba = LG_ATTENDANCE[String(b.id)];
      if (sortBy === "attendance") return (ba?.pct || 0) - (aa?.pct || 0);
      if (sortBy === "absent") return (ba?.consecAbsent || 0) - (aa?.consecAbsent || 0);
      return 0;
    });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Top stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 14 }}>
        <StatCard icon="⛪" label="Groups"       value={lifeGroups.length}   color={C.accent}  onClick={() => setLgTab("roster")} />
        <StatCard icon="👥" label="Total Members" value={totalMembers}         color={C.green}   onClick={() => setLgTab("roster")} />
        {hasTracking && <StatCard icon="🚨" label="Follow-Up Needed" value={lifeGroups.find(g=>g.id===1)?.members.filter(m => (LG_ATTENDANCE[String(m.id)]?.consecAbsent||0) >= 3).length || 0} color={C.red} onClick={() => setLgTab("deep dive")} />}
        {hasTracking && <StatCard icon="⭐" label="Consistent" value={lifeGroups.find(g=>g.id===1)?.members.filter(m => (LG_ATTENDANCE[String(m.id)]?.pct||0) >= 90).length || 0} color={C.gold} onClick={() => setLgTab("deep dive")} />}
      </div>

      {/* Group switcher — one pill per life group, labeled by its leaders */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {lifeGroups.map(g => (
          <button key={g.id} onClick={() => { setSelectedGroup(g.id); setLgTab(g.id === 1 ? "quick view" : "roster"); }}
            style={{ background: selectedGroup === g.id ? C.accent : C.card, color: selectedGroup === g.id ? "#fff" : C.muted, border: `1px solid ${selectedGroup === g.id ? C.accent : C.border}`, borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            {g.leader}
          </button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 16 }}>
        {/* Main panel — full width */}
        {group && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
            {/* Group header */}
            <div ref={headerRef} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "16px 20px", scrollMarginTop: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <h3 style={{ fontWeight: 700, color: C.text, fontSize: 18, margin: 0 }}>{group.name}</h3>
                  <div style={{ fontSize: 13.5, color: C.muted, marginTop: 5 }}>{group.day}s · {group.time} · {group.location}</div>
                  <div style={{ fontSize: 13, color: C.dim, marginTop: 2 }}>Led by {group.leader}</div>
                </div>
                {hasTracking && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Badge label={`${LG_MEETINGS.length} meetings logged`} color={C.accent} />
                  </div>
                )}
              </div>
            </div>

            {/* Sub-tabs */}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {(hasTracking
                ? ["quick view","lg today","deep dive","roster","list pull","visitors","follow-up","prayer","events","teaching","attendance"]
                : ["roster","list pull","events","teaching"]
              ).map(t => (
                <button key={t} onClick={() => goTab(t)} style={{ background: lgTab===t?C.accent:C.card, color: lgTab===t?"#fff":C.muted, border: `1px solid ${lgTab===t?C.accent:C.border}`, borderRadius: 8, padding: "7px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer", textTransform: "capitalize" }}>{t.startsWith("lg ") ? "LG" + t.slice(2) : t === "prayer" ? "prayer requests" : t}</button>
              ))}
            </div>

            {/* ── Quick View tab ── */}
            {lgTab === "quick view" && hasTracking && <LGQuickView group={group} prayerRequests={prayerRequests} meetings={LG_MEETINGS} onNavigate={goTab} />}

            {/* ── LG Today tab ── */}
            {lgTab === "lg today" && hasTracking && <LGTodayTab group={group} />}

            {lgTab === "deep dive" && hasTracking && <LGDeepDiveTab group={group} />}

            {lgTab === "list pull" && <LGExportTab group={group} />}

            {/* ── Joined Us tab ── */}
            {lgTab === "visitors" && <LGJoinedUsTab group={group} />}

            {/* ── Prayer tab ── */}
            {lgTab === "prayer" && <LGPrayerTab group={group} prayerRequests={prayerRequests} setPrayerRequests={setPrayerRequests} />}

            {/* ── Events tab ── */}
            {lgTab === "events" && <LGEventsTab group={group} />}

            {/* ── Teaching tab ── */}
            {lgTab === "teaching" && <LGTeachingTab group={group} />}

            {/* ── Roster tab ── */}
            {lgTab === "roster" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search members..."
                    style={{ ...inputStyle, flex: 1, minWidth: 180 }} />
                  <Sel style={{ width: 160 }} value={sortBy} onChange={e => setSortBy(e.target.value)}>
                    <option value="name">Sort: Name</option>
                    <option value="attendance">Sort: Attendance %</option>
                    <option value="absent">Sort: Absent Streak</option>
                  </Sel>
                  {hasTracking && (
                    <Sel style={{ width: 160 }} value={filterAbsent} onChange={e => setFilterAbsent(e.target.value)}>
                      <option value="all">All Members</option>
                      <option value="at-risk">At Risk (2+ weeks)</option>
                      <option value="perfect">High Attendance</option>
                    </Sel>
                  )}
                </div>
                <div className="np-2col" style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6 }}>
                  {getMembers().map(m => {
                    const att = LG_ATTENDANCE[String(m.id)];
                    const risk = att && att.consecAbsent >= 3;
                    const warn = att && att.consecAbsent >= 1 && att.consecAbsent < 3;
                    return (
                      <div key={m.id} onClick={() => setMemberDetail(m)}
                        style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 12px", background: C.card, borderRadius: 9, border: `1px solid ${risk ? C.red + "55" : warn ? C.gold + "44" : C.border}`, cursor: "pointer", transition: "border-color .15s", minWidth: 0 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, color: C.text, fontSize: 13.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.name}</div>
                          <div style={{ fontSize: 12, color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.email}</div>
                        </div>
                        {att && (
                          <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexShrink: 0 }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: C.green }}>{att.attended}</span>
                            <span style={{ fontSize: 11, color: C.muted }}>/</span>
                            <span style={{ fontSize: 13, fontWeight: 700, color: att.absent > 4 ? C.red : C.muted }}>{att.absent}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── Attendance grid tab ── */}
            {lgTab === "attendance" && hasTracking && (
              <div style={{ overflowX: "auto" }}>
                <div style={{ minWidth: 800 }}>
                  {/* Header row */}
                  <div style={{ display: "grid", gridTemplateColumns: `200px repeat(${LG_MEETINGS.length}, 52px) 70px 80px`, gap: 2, marginBottom: 6 }}>
                    <div style={{ fontSize: 13, color: C.muted, fontWeight: 700, padding: "4px 8px" }}>Member</div>
                    {LG_MEETINGS.map(m => (
                      <div key={m.id} style={{ fontSize: 10, color: C.muted, fontWeight: 700, textAlign: "center", lineHeight: 1.3, padding: "2px 0" }}>{m.label}</div>
                    ))}
                    <div style={{ fontSize: 13, color: C.muted, fontWeight: 700, textAlign: "center" }}>Att %</div>
                    <div style={{ fontSize: 13, color: C.muted, fontWeight: 700, textAlign: "center" }}>Streak</div>
                  </div>
                  {group.members.map(m => {
                    const att = LG_ATTENDANCE[String(m.id)];
                    if (!att) return null;
                    return (
                      <div key={m.id} onClick={() => setMemberDetail(m)}
                        style={{ display: "grid", gridTemplateColumns: `200px repeat(${LG_MEETINGS.length}, 52px) 70px 80px`, gap: 2, marginBottom: 3, cursor: "pointer", borderRadius: 8, padding: "2px 0" }}>
                        <div style={{ fontSize: 14, color: C.text, padding: "6px 8px", background: C.card, borderRadius: "8px 0 0 8px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</div>
                        {att.record.map((present, i) => (
                          <div key={i} style={{ background: present ? C.green + "33" : C.red + "33", border: `1px solid ${present ? C.green + "55" : C.red + "44"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, borderRadius: 4 }}>
                            {present ? "✓" : "✗"}
                          </div>
                        ))}
                        <div style={{ background: C.card, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 4, fontSize: 13, fontWeight: 800, color: attColor(att.pct) }}>{att.pct}%</div>
                        <div style={{ background: C.card, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "0 8px 8px 0", fontSize: 12, fontWeight: 700, color: att.consecAbsent >= 3 ? C.red : att.consecAbsent >= 1 ? C.gold : C.green }}>
                          {att.consecAbsent === 0 ? "Active" : `${att.consecAbsent}wk ✗`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ── Meetings tab ── */}

            {/* ── Follow-Up tab ── */}
            {lgTab === "follow-up" && hasTracking && (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div style={{ padding: "14px 18px", background: C.red + "11", border: `1px solid ${C.red}33`, borderRadius: 12 }}>
                  <div style={{ fontWeight: 700, color: C.red, marginBottom: 4 }}>Members needing immediate follow-up</div>
                  <div style={{ fontSize: 13.5, color: C.muted }}>Sorted by consecutive absences. Click any row to view full profile and prayer requests.</div>
                </div>
                {group.members
                  .map(m => ({ m, att: LG_ATTENDANCE[String(m.id)] }))
                  .filter(({ att }) => att && att.consecAbsent >= 1)
                  .sort((a, b) => b.att.consecAbsent - a.att.consecAbsent)
                  .map(({ m, att }) => (
                    <div key={m.id} onClick={() => setMemberDetail(m)}
                      style={{ padding: "16px 18px", background: C.card, borderRadius: 12, border: `1px solid ${att.consecAbsent >= 4 ? C.red + "77" : att.consecAbsent >= 2 ? C.gold + "55" : C.border}`, cursor: "pointer" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div>
                          <div style={{ fontWeight: 600, color: C.text, fontSize: 15, marginBottom: 4 }}>{m.name}</div>
                          <div style={{ fontSize: 13, color: C.muted }}>{m.email} · {fmtPhone(m.phone)}</div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontWeight: 700, fontSize: 18, color: att.consecAbsent >= 4 ? C.red : C.gold }}>{att.consecAbsent} wk</div>
                          <div style={{ fontSize: 13, color: C.muted }}>consecutive</div>
                        </div>
                      </div>
                      <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <AttendanceDots record={att.record} size={14} meetings={LG_MEETINGS} />
                        <div style={{ display: "flex", gap: 8 }}>
                          <Badge label={att.pct + "% overall"} color={attColor(att.pct)} />
                          {att.consecAbsent >= 4
                            ? <Badge label="Urgent" color={C.red} />
                            : att.consecAbsent >= 2
                            ? <Badge label="Follow Up" color={C.gold} />
                            : <Badge label="Watch" color={C.muted} />
                          }
                        </div>
                      </div>
                      <div style={{ marginTop: 10, fontSize: 12, color: att.consecAbsent >= 4 ? C.red : C.gold }}>
                        {att.consecAbsent >= 4 ? "🚨 A personal visit or phone call is strongly recommended." :
                         att.consecAbsent >= 2 ? "⚠️ Reach out before next meeting to check in." :
                         "👁 Keep an eye on attendance trend."}
                      </div>
                    </div>
                  ))}
                {group.members.filter(m => (LG_ATTENDANCE[String(m.id)]?.consecAbsent || 0) >= 1).length === 0 && (
                  <div style={{ padding: "20px", textAlign: "center", color: C.green, fontWeight: 700, background: C.card, borderRadius: 12 }}>
                    All members attended last meeting!
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Member detail panel */}
      {memberDetail && (
        <MemberDetailPanel
          member={memberDetail}
          onClose={() => setMemberDetail(null)}
          prayerRequests={prayerRequests}
          meetings={LG_MEETINGS}
        />
      )}

      {/* Meeting detail modal */}
      {meetingDetail && (
        <MeetingDetailModal
          meeting={meetingDetail}
          groupMembers={group?.members || []}
          onClose={() => setMeetingDetail(null)}
        />
      )}
    </div>
  );
}

// ── Ministry Leadership ───────────────────────────────────────────────────────
// ── Ministry areas (departments with people & resources) ─────────────────────
const MINISTRY_AREAS = [
  {
    id: "family", name: "Family Ministry", icon: "👨‍👩‍👧‍👦", color: "#1e3a5f",
    leader: "Sarah Williams", meets: "Sundays · 9:30 AM · Family Center",
    members: 140, volunteers: 24,
    description: "Marriage, parenting, and whole-family discipleship.",
    overseer: "Jeremy Dooley",
    memberList: ["Olive Abbott", "Faith Abbott", "Blake Abbott", "Seth Abbott", "Faith Ashby", "Bella Ashby", "Cole Ashby", "Wade Ashby", "Uriah Ashby", "Vera Barrett", "Yara Barrett", "Finn Bowden", "Tobias Bowden", "Faith Bowden", "Isaac Bowden", "Noah Chandler", "Kara Chandler", "Bella Chandler", "Anna Crane", "Yara Crane", "Nina Crane", "Mia Dawson", "Lily Dawson", "Sadie Dawson", "Nina Dawson", "Violet Duffield", "Ivy Duffield", "Bella Eastman", "Quinn Eastman", "Sadie Ellison", "Tessa Ellison", "Aiden Falk", "Abby Falk", "Chloe Falk", "Uriah Falk", "Mason Fleming", "Isaac Fleming", "Olive Fleming", "Noah Fleming", "Kyle Gentry", "Abby Gentry", "Tessa Goss", "Noah Hargrove", "Dylan Hollis", "Kara Hollis", "Paige Hollis", "Vera Hollis", "Noah Ingram", "Jade Ingram", "Ruth Ingram", "Grace Irwin", "Jonah Irwin", "Blake Irwin", "Zoe Jarvis", "Mia Keller", "Finn Keller", "Chloe Keller", "Lily Keller", "Anna Keller", "Yara Keller", "Kyle Kemp", "Gavin Kemp", "Mason Lockhart", "Chloe Lockhart", "Ethan Loften", "Anna Mabry", "Caleb Mabry", "Mason Mabry", "Tessa Mercer", "Peyton Mercer", "Abby Mercer", "Tessa Nix", "Faith Nix", "Noah Nix", "Violet Norwood", "Ruth Norwood", "Caleb Norwood", "Paige Norwood", "Uriah Norwood", "Dylan Ogden", "Finn Ogden", "Nina Orr", "Yara Orr", "Ruth Pearce", "Gavin Pearce", "Owen Pearce", "Reese Pearce", "Gavin Pratt", "Jade Quigley", "Henry Quigley", "Aiden Quigley", "Ivy Quigley", "Peyton Quigley", "Nina Quigley", "Olive Rafferty", "Daisy Rafferty", "Kyle Rafferty", "Peyton Rhodes", "Mason Rhodes", "Kara Rhodes", "Nina Rhodes", "Uriah Sperry", "Zoe Sperry", "Ivy Sperry", "Peyton Sperry", "Yara Sperry", "Jade Tate", "Olive Tate", "Mia Thorne", "Levi Thorne", "Abby Thorne", "Grace Thorne", "Olive Underhill", "Kara Upton", "Willa Upton", "Faith Vaughn", "Paige Vaughn", "Aiden Vaughn", "Chloe Vick", "Ivy Vick", "Tobias Wray", "Sadie Wray", "Violet Wray", "Quinn Wray", "Caleb Yancey", "Faith York", "Gavin York", "Jade York", "Levi York", "Anna York", "Daisy York", "Henry Zeller", "Paige Zeller", "Sadie Zeller", "Jade Zeller", "Blake Zink", "Lily Zink", "Hope Zink", "Wyatt Zink", "Uriah Zink"],
    volunteerList: ["Lily Ashby", "Zoe Ashby", "Hope Barrett", "Mason Barrett", "Yara Duffield", "Owen Eastman", "Owen Goss", "Jade Hargrove", "Olive Hollis", "Tessa Ingram", "Paige Irwin", "Caleb Jarvis", "Uriah Loften", "Seth Orr", "Ella Pearce", "Tessa Pearce", "Ella Quigley", "Henry Slater", "Ethan Upton", "Ella Upton", "Anna Vaughn", "Tobias Vaughn", "Owen Vick", "Willa Yancey"],
    people: [
      { name: "Sarah Williams", role: "Family Pastor" },
      { name: "James Patterson", role: "Marriage Ministry Lead" },
      { name: "Diana Cole", role: "Parenting Classes Coordinator" },
      { name: "Mark & Lisa Reynolds", role: "Family Events Team" },
      { name: "Karen Mitchell", role: "Volunteer Coordinator" },
    ],
    resources: [
      { name: "Family Center — Main Hall", detail: "Seats 200 · reserved Sundays" },
      { name: "Marriage Course Curriculum", detail: "12-week series · 30 workbooks on hand" },
      { name: "Parenting Toolkit Library", detail: "45 titles · checkout system" },
      { name: "Annual Budget", detail: "$14,000 · $8,100 used" },
    ],
  },
  {
    id: "high", name: "High School", icon: "🏈", color: "#7c3aed", parent: "Student Ministry",
    leader: "Josh Turner", meets: "Wednesdays · 6:30 PM · Student Building",
    members: 52, volunteers: 10,
    description: "Grades 9–12 — discipleship, camps, and student leadership.",
    overseer: "Jeremy Dooley",
    memberList: ["Abby Abbott", "Zoe Ashby", "Wyatt Ashby", "Ivy Ashby", "Wade Barrett", "Willa Barrett", "Henry Bowden", "Jade Eastman", "Faith Ellison", "Noah Fleming", "Tobias Fleming", "Violet Gentry", "Chloe Hargrove", "Caleb Irwin", "Tobias Irwin", "Jade Irwin", "Noah Irwin", "Kyle Judd", "Ivy Keller", "Tessa Lockhart", "Lily Mabry", "Nina Mabry", "Gavin Mabry", "Chloe Mercer", "Aiden Nix", "Abby Nix", "Reese Nix", "Yara Norwood", "Caleb Pearce", "Abby Quigley", "Jonah Quigley", "Grace Quimby", "Ivy Rafferty", "Kara Rafferty", "Tobias Rafferty", "Henry Rhodes", "Olive Tate", "Seth Tate", "Ruth Tate", "Willa Tate", "Nina Thorne", "Xander Thorne", "Faith Underhill", "Zoe Underhill", "Ruth Vaughn", "Levi Wheeler", "Tessa Wray", "Uriah Wray", "Abby Wray", "Cole Yancey", "Caleb York", "Jonah Zeller"],
    volunteerList: ["Ruth Barrett", "Reese Ellison", "Xander Goss", "Xander Hollis", "Owen Irwin", "Olive Norwood", "Uriah Norwood", "Quinn Underhill", "Paige Upton", "Gavin Zeller"],
    people: [
      { name: "Landon Wink", role: "Preteen & Student Ministries Coordinator" },
    ],
    resources: [
      { name: "Student Building — Main Room", detail: "Stage, sound, lighting" },
      { name: "Summer Camp Deposits", detail: "38 students registered" },
      { name: "Curriculum — 'Rooted'", detail: "Fall semester series" },
      { name: "Annual Budget", detail: "$9,500 · $6,200 used" },
    ],
  },
  {
    id: "middle", name: "Middle School", icon: "🏀", color: "#0e7490", parent: "Student Ministry",
    leader: "Katie Sanders", meets: "Wednesdays · 6:30 PM · Room 200",
    members: 44, volunteers: 9,
    description: "Grades 6–8 — foundations of faith and belonging.",
    overseer: "Jeremy Dooley",
    memberList: ["Jade Ashby", "Ruth Barrett", "Ella Dawson", "Violet Duffield", "Mason Duffield", "Seth Eastman", "Caleb Eastman", "Reese Ellison", "Levi Fleming", "Gavin Gentry", "Wyatt Goss", "Ruth Hargrove", "Tessa Hargrove", "Cole Irwin", "Tessa Judd", "Ivy Keller", "Wade Keller", "Blake Kemp", "Abby Lockhart", "Mia Loften", "Dylan Loften", "Uriah Mabry", "Peyton Mabry", "Seth Nix", "Bella Orr", "Ivy Quimby", "Violet Rafferty", "Sadie Rafferty", "Tessa Rafferty", "Zoe Slater", "Finn Sperry", "Ivy Sperry", "Ruth Sperry", "Violet Underhill", "Chloe Upton", "Seth Vaughn", "Daisy Vick", "Seth Wray", "Nina Yancey", "Abby Zeller", "Vera Zeller", "Paige Zeller", "Paige Zink", "Abby Zink"],
    volunteerList: ["Isaac Ellison", "Ivy Falk", "Bella Jarvis", "Hope Judd", "Finn Loften", "Seth Quigley", "Yara Vick", "Grace York", "Ivy Zeller"],
    people: [
      { name: "Landon Wink", role: "Preteen & Student Ministries Coordinator" },
    ],
    resources: [
      { name: "Room 200 Wing", detail: "3 breakout rooms" },
      { name: "Curriculum — 'Grow'", detail: "Year-long track" },
      { name: "Fall Retreat Fund", detail: "$2,800 reserved" },
      { name: "Annual Budget", detail: "$6,500 · $3,900 used" },
    ],
  },
  {
    id: "children", name: "Kids", icon: "🎨", color: "#059669", parent: "Student Ministry",
    leader: "Melissa Grant", meets: "Sundays · both services · Kids Wing",
    members: 96, volunteers: 26,
    description: "K–5th grade — Sunday large group plus small groups.",
    overseer: "Jeremy Dooley",
    memberList: ["Violet Abbott", "Peyton Abbott", "Wade Ashby", "Kara Barrett", "Nina Barrett", "Seth Barrett", "Faith Chandler", "Blake Crane", "Reese Dawson", "Ruth Dawson", "Xander Dawson", "Jonah Dawson", "Seth Dawson", "Cole Eastman", "Ivy Ellison", "Jonah Falk", "Chloe Falk", "Sadie Falk", "Uriah Fleming", "Chloe Fleming", "Paige Goss", "Kyle Goss", "Jade Goss", "Sadie Goss", "Violet Goss", "Gavin Hollis", "Mia Hollis", "Reese Hollis", "Gavin Ingram", "Paige Ingram", "Peyton Ingram", "Ella Irwin", "Olive Irwin", "Cole Judd", "Blake Judd", "Uriah Judd", "Kyle Keller", "Daisy Keller", "Owen Keller", "Mia Keller", "Henry Kemp", "Owen Lockhart", "Finn Loften", "Sadie Loften", "Ruth Loften", "Daisy Loften", "Peyton Mabry", "Anna Mabry", "Yara Mabry", "Henry Mabry", "Jonah Mercer", "Cole Nix", "Isaac Norwood", "Chloe Norwood", "Quinn Ogden", "Grace Ogden", "Chloe Ogden", "Wade Orr", "Violet Orr", "Daisy Pearce", "Yara Quimby", "Zoe Quimby", "Bella Quimby", "Dylan Quimby", "Jade Rhodes", "Jonah Slater", "Mason Tate", "Abby Tate", "Nina Thorne", "Paige Thorne", "Isaac Thorne", "Quinn Thorne", "Zoe Underhill", "Gavin Underhill", "Willa Upton", "Ella Vaughn", "Paige Vaughn", "Owen Vaughn", "Kyle Vaughn", "Nina Vaughn", "Ethan Vick", "Willa Vick", "Tessa Vick", "Aiden Wheeler", "Aiden Wray", "Henry Wray", "Kyle Wray", "Henry Yancey", "Seth Yancey", "Zoe Yancey", "Caleb York", "Bella York", "Mason Zeller", "Jonah Zeller", "Henry Zink", "Ella Zink"],
    volunteerList: ["Wyatt Ashby", "Noah Barrett", "Mason Barrett", "Yara Chandler", "Olive Crane", "Grace Falk", "Vera Fleming", "Levi Goss", "Faith Irwin", "Ethan Kemp", "Olive Mabry", "Willa Nix", "Jonah Orr", "Owen Quigley", "Wyatt Quigley", "Kyle Rafferty", "Gavin Rhodes", "Chloe Rhodes", "Ruth Thorne", "Aiden Underhill", "Owen Underhill", "Aiden Upton", "Violet Wray", "Caleb Yancey", "Anna Yancey", "Cole Zeller"],
    people: [
      { name: "Stefanie Petkau", role: "Director of Kids & Preschool Ministries" },
      { name: "Rachel Leger", role: "Kids Ministry Coordinator" },
    ],
    resources: [
      { name: "Kids Wing", detail: "6 classrooms + theater room" },
      { name: "Check-in System", detail: "2 kiosks · security tags" },
      { name: "Curriculum — 'Orange'", detail: "Licensed through 2027" },
      { name: "Annual Budget", detail: "$15,500 · $10,300 used" },
    ],
  },
  {
    id: "preschool", name: "Preschool", icon: "🧸", color: "#0e7490", parent: "Student Ministry",
    leader: "Ashley Hasty", meets: "Sundays · both services · Preschool Wing",
    members: 34, volunteers: 14,
    description: "Ages 3 through pre-K — play-based Bible learning.",
    overseer: "Jeremy Dooley",
    memberList: ["Finn Abbott", "Mason Barrett", "Hope Bowden", "Jade Chandler", "Olive Chandler", "Tessa Crane", "Tessa Dawson", "Ella Fleming", "Quinn Fleming", "Aiden Gentry", "Jade Goss", "Dylan Goss", "Mason Hargrove", "Paige Ingram", "Seth Ingram", "Mason Irwin", "Chloe Jarvis", "Dylan Keller", "Noah Keller", "Kara Norwood", "Ethan Norwood", "Dylan Ogden", "Lily Ogden", "Jonah Ogden", "Gavin Pearce", "Mia Rafferty", "Levi Rafferty", "Finn Slater", "Blake Slater", "Zoe Thorne", "Abby Thorne", "Nina Thorne", "Olive Wheeler", "Aiden Wheeler"],
    volunteerList: ["Ruth Chandler", "Nina Dawson", "Hope Eastman", "Seth Hargrove", "Mason Hargrove", "Bella Ingram", "Faith Jarvis", "Seth Jarvis", "Paige Mabry", "Sadie Norwood", "Chloe Norwood", "Owen Slater", "Kara Thorne", "Caleb Wheeler"],
    people: [
      { name: "Stefanie Petkau", role: "Director of Kids & Preschool Ministries" },
      { name: "Ashley Hasty", role: "Preschool Ministry Coordinator" },
    ],
    resources: [
      { name: "Preschool Wing", detail: "3 classrooms · secure check-in" },
      { name: "Curriculum", detail: "Play-based Bible lessons" },
      { name: "Supplies Inventory", detail: "Restocked monthly" },
    ],
  },
  {
    id: "nursery", name: "Nursery", icon: "🍼", color: "#db2777", parent: "Student Ministry",
    leader: "Beth Caldwell", meets: "Sundays · both services · Nursery Suite",
    members: 38, volunteers: 18,
    description: "Birth through pre-K — safe, loving early care.",
    overseer: "Jeremy Dooley",
    memberList: ["Caleb Abbott", "Paige Abbott", "Hope Barrett", "Lily Barrett", "Wade Crane", "Lily Crane", "Hope Ellison", "Isaac Falk", "Levi Fleming", "Henry Gentry", "Ella Goss", "Jonah Hargrove", "Faith Hollis", "Tessa Hollis", "Wade Hollis", "Isaac Irwin", "Dylan Judd", "Gavin Nix", "Kara Nix", "Finn Nix", "Anna Norwood", "Reese Norwood", "Noah Orr", "Isaac Orr", "Ivy Pearce", "Aiden Quigley", "Kara Rhodes", "Jonah Slater", "Jade Tate", "Ruth Thorne", "Chloe Underhill", "Paige Underhill", "Mason Vaughn", "Ruth Vick", "Lily Vick", "Uriah Wray", "Ivy York", "Daisy Zeller"],
    volunteerList: ["Dylan Hargrove", "Hope Hargrove", "Jonah Lockhart", "Chloe Lockhart", "Wade Loften", "Willa Nix", "Faith Norwood", "Jade Norwood", "Bella Pearce", "Levi Pratt", "Jade Rafferty", "Tessa Sperry", "Olive Sperry", "Abby Thorne", "Dylan Upton", "Olive York", "Quinn York", "Sadie Zink"],
    people: [
      { name: "Stefanie Petkau", role: "Director of Kids & Preschool Ministries" },
      { name: "Ashley Hasty", role: "Preschool Ministry Coordinator" },
    ],
    resources: [
      { name: "Nursery Suite", detail: "4 rooms · pager system" },
      { name: "Background Checks", detail: "18 of 18 current" },
      { name: "Supplies Inventory", detail: "Restocked monthly" },
      { name: "Annual Budget", detail: "$5,000 · $2,600 used" },
    ],
  },
  {
    id: "college", name: "Young Adults", icon: "🎓", color: "#2c5282",
    leader: "Robert Garcia", meets: "Thursdays · 7:00 PM · The Loft",
    members: 48, volunteers: 8,
    description: "Ages 18–25 — students, young professionals, and singles.",
    overseer: "Dr. Travis Dickinson",
    memberList: ["Caleb Abbott", "Nina Ashby", "Gavin Barrett", "Faith Bowden", "Anna Crane", "Ethan Duffield", "Anna Eastman", "Kara Eastman", "Mason Ellison", "Noah Fleming", "Kyle Gentry", "Owen Gentry", "Sadie Gentry", "Grace Hargrove", "Reese Hargrove", "Hope Hollis", "Levi Hollis", "Daisy Ingram", "Mia Irwin", "Hope Irwin", "Sadie Jarvis", "Violet Judd", "Jade Judd", "Wade Judd", "Gavin Keller", "Wyatt Kemp", "Jonah Mabry", "Kara Mabry", "Faith Mabry", "Jonah Nix", "Willa Nix", "Xander Nix", "Bella Norwood", "Ruth Norwood", "Caleb Orr", "Willa Orr", "Wade Pearce", "Peyton Pratt", "Willa Rafferty", "Bella Rhodes", "Seth Rhodes", "Wade Slater", "Noah Tate", "Tobias Thorne", "Abby Upton", "Vera Vick", "Mason Yancey", "Noah Zink"],
    volunteerList: ["Vera Barrett", "Blake Gentry", "Xander Goss", "Daisy Hollis", "Olive Keller", "Jonah Nix", "Kyle Sperry", "Wyatt Zeller"],
    people: [
    ],
    resources: [
      { name: "The Loft", detail: "Dedicated space · coffee bar" },
      { name: "Campus Outreach Kit", detail: "TCU / UTA / Tarleton materials" },
      { name: "Spring Retreat Fund", detail: "$4,500 reserved" },
      { name: "Annual Budget", detail: "$8,000 · $4,700 used" },
    ],
  },
];

function AreaBreakout({ area }) {
  const roster = MINISTRY_ROSTERS[area.id] || null;
  const memberList = roster || area.memberList || [];
  const volunteerList = area.volunteerList || [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ background: C.card, border: `1px solid ${area.color}44`, borderRadius: 12, padding: "18px 22px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span style={{ fontSize: 28 }}>{area.icon}</span>
          <div style={{ flex: 1, minWidth: 200 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
              <span style={{ fontSize: 19, fontWeight: 700, color: C.text }}>{area.name}</span>
              {area.overseer && (
                <span style={{ fontSize: 13, color: C.dim }}>
                  Led by <PName name={area.overseer} style={{ fontWeight: 700, color: C.accent }} />
                </span>
              )}
            </div>
            <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{area.description}</div>
            <div style={{ fontSize: 12.5, color: C.dim, marginTop: 4 }}>{area.meets}</div>
          </div>
          <div style={{ textAlign: "center", padding: "8px 14px" }}>
            <div style={{ fontSize: 20, fontWeight: 700, color: area.color }}>{volunteerList.length || area.volunteers}</div>
            <div style={{ fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: "0.06em" }}>Volunteers</div>
          </div>
        </div>
      </div>

      {/* Members — always visible */}
      {[["Members", memberList], ["Volunteers", volunteerList]].map(([label, list]) => list.length > 0 && (
        <div key={label} style={{ background: C.card, border: `1px solid ${area.color}44`, borderRadius: 12, padding: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.text, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 12 }}>
            {area.name} — {label} ({list.length})
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 5, maxHeight: 420, overflowY: "auto" }}>
            {list.map(n => {
              const isObj = typeof n === "object";
              const nm = isObj ? n.name : n;
              return (
                <div key={nm} style={{ padding: "5px 10px", background: C.bg, borderRadius: 7, border: `1px solid ${C.border}`, minWidth: 0 }}>
                  <div style={{ fontSize: 13, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}><PName name={nm} /></div>
                  {isObj && n.grade && <div style={{ fontSize: 11, color: C.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n.grade}</div>}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 14 }}>
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.text, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 12 }}>People</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {area.overseer && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "10px 12px", background: C.accent + "10", borderRadius: 8, border: `1px solid ${C.accent}44` }}>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: C.text }}><PName name={area.overseer} /></span>
                <span style={{ fontSize: 12, fontWeight: 700, color: C.accent }}>Led By</span>
              </div>
            )}
            {area.people.map(p => (
              <div key={p.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 12px", background: C.bg, borderRadius: 8, border: `1px solid ${C.border}` }}>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: C.text }}><PName name={p.name} /></span>
                <span style={{ fontSize: 12, color: C.muted, textAlign: "right" }}>{p.role}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Family Ministries (sidebar section with sub-tabs per area) ───────────────
function FamilyMinistries() {
  const areas = MINISTRY_AREAS.filter(a => a.id !== "family");
  const [areaId, setAreaId] = useState(areas[0].id);
  const area = areas.find(a => a.id === areaId);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div>
        <h1 style={{ fontSize: 23, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>Family Ministries</h1>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {areas.map(a => (
          <button key={a.id} onClick={() => setAreaId(a.id)}
            style={{ background: areaId === a.id ? C.accent : C.card, color: areaId === a.id ? "#fff" : C.muted, border: `1px solid ${areaId === a.id ? C.accent : C.border}`, borderRadius: 8, padding: "8px 18px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            {a.name}
          </button>
        ))}
      </div>
      {area && <AreaBreakout key={area.id} area={area} />}
    </div>
  );
}

// ── Life Groups (sidebar section) ────────────────────────────────────────────
function LifeGroupsPage({ lifeGroups, prayerRequests, setPrayerRequests }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div>
        <h1 style={{ fontSize: 23, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>Life Groups</h1>
        <p style={{ color: C.muted, marginTop: 4, fontSize: 14.5 }}>Attendance, follow-up, prayer & community</p>
      </div>
      <LifeGroupsView lifeGroups={lifeGroups} prayerRequests={prayerRequests} setPrayerRequests={setPrayerRequests} />
    </div>
  );
}

// ── Deacons ──────────────────────────────────────────────────────────────────
const SEED_DEACONS = [
  { id:1, name:"Rob Davis", team:1, lead:true, note:"" },
  { id:2, name:"Bill Ardis", team:1, lead:false, note:"" },
  { id:3, name:"Jerry Fanning", team:1, lead:false, note:"" },
  { id:4, name:"Kevin Grounds", team:1, lead:false, note:"" },
  { id:5, name:"Joel Harrell", team:1, lead:false, note:"" },
  { id:6, name:"Shane Hasty", team:1, lead:false, note:"" },
  { id:7, name:"Don Hicks", team:1, lead:false, note:"" },
  { id:8, name:"Rob Miller", team:1, lead:false, note:"" },
  { id:9, name:"Corey Rea", team:1, lead:false, note:"" },
  { id:10, name:"Bobby Walden", team:1, lead:false, note:"" },
  { id:11, name:"Joel Hulcy", team:2, lead:true, note:"" },
  { id:12, name:"Rick Barnes", team:2, lead:false, note:"" },
  { id:13, name:"Josh Hall", team:2, lead:false, note:"" },
  { id:14, name:"Ryan Kimball", team:2, lead:false, note:"" },
  { id:15, name:"Ron Neely", team:2, lead:false, note:"" },
  { id:16, name:"Chuck Ogilvie", team:2, lead:false, note:"" },
  { id:17, name:"Jeff Pool", team:2, lead:false, note:"" },
  { id:18, name:"Kevin Webb", team:2, lead:false, note:"" },
  { id:19, name:"Wally Williford", team:2, lead:false, note:"" },
  { id:20, name:"Jon Cooper", team:3, lead:true, note:"" },
  { id:21, name:"Colin Bartlett", team:3, lead:false, note:"" },
  { id:22, name:"Luke Burgdorf", team:3, lead:false, note:"" },
  { id:23, name:"Chris Gourley", team:3, lead:false, note:"" },
  { id:24, name:"AJ Hulcy", team:3, lead:false, note:"Lake Trail" },
  { id:25, name:"John Love", team:3, lead:false, note:"" },
  { id:26, name:"Troy Ogden", team:3, lead:false, note:"" },
  { id:27, name:"Joe Pavlik", team:3, lead:false, note:"" },
  { id:28, name:"Paul Rhodes", team:3, lead:false, note:"Lake Trail" },
  { id:29, name:"David Snyder", team:3, lead:false, note:"" },
  { id:30, name:"Scott Vickers", team:3, lead:false, note:"" },
  { id:31, name:"Wayne Boydston", team:4, lead:true, note:"" },
  { id:32, name:"Fouad Arshad", team:4, lead:false, note:"" },
  { id:33, name:"Steven Brown", team:4, lead:false, note:"" },
  { id:34, name:"Spencer Davis", team:4, lead:false, note:"" },
  { id:35, name:"Bud Lewis", team:4, lead:false, note:"" },
  { id:36, name:"Blake Peebles", team:4, lead:false, note:"" },
  { id:37, name:"Rex Russell", team:4, lead:false, note:"" },
  { id:38, name:"Derrick Rybka", team:4, lead:false, note:"" },
  { id:39, name:"Daniel Smith", team:4, lead:false, note:"" },
];

// ── Family deep-dive card ─────────────────────────────────────────────────────
function FamilyCard({ label, deacon, onClose }) {
  const fam = FAMILY_DETAILS[label] || { adults: [], kids: [] };
  const last = label.split(" ").slice(-1)[0];
  const [showAtt, setShowAtt] = useState(false);
  const att = fam.attendance || [];
  const attended = att.filter(a => a.p).length;
  // Kids added by hand are stored per family and merged with the seed list
  const [famExtras, setFamExtras] = useStored("cos2-family-extras", {});
  const addedKids = famExtras[label]?.kids || [];
  const kids = [...(fam.kids || []), ...addedKids];
  const [kidForm, setKidForm] = useState(null); // { first, last, age }
  const ministryFor = age => age <= 2 ? "Nursery" : age <= 5 ? "Preschool" : age <= 10 ? "Kids" : age <= 13 ? "Middle School" : age <= 18 ? "High School" : "Young Adults";
  function saveKid() {
    if (!kidForm.first.trim() || !kidForm.last.trim()) return;
    const age = +kidForm.age || 0;
    const kid = { name: kidForm.first.trim() + " " + kidForm.last.trim(), age, ministry: ministryFor(age) };
    setFamExtras(x => ({ ...x, [label]: { ...(x[label] || {}), kids: [...(x[label]?.kids || []), kid] } }));
    setKidForm(null);
  }
  function removeKid(name) {
    setFamExtras(x => ({ ...x, [label]: { ...(x[label] || {}), kids: (x[label]?.kids || []).filter(k => k.name !== name) } }));
  }
  const Sect = ({ t }) => <div style={{ fontSize: 12, fontWeight: 700, color: C.text, textTransform: "uppercase", letterSpacing: "0.09em", marginTop: 16, marginBottom: 8 }}>{t}</div>;
  const Row = ({ l, v }) => (
    <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 8, padding: "6px 0", borderBottom: `1px solid ${C.border}` }}>
      <span style={{ fontSize: 11.5, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.06em", paddingTop: 2 }}>{l}</span>
      <span style={{ fontSize: 13.5, color: v ? C.text : C.muted }}>{v || "—"}</span>
    </div>
  );
  return (
    <div style={{ position: "fixed", inset: 0, background: "#000b", zIndex: 1200, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "24px 16px", overflowY: "auto" }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, width: "100%", maxWidth: 600, boxShadow: "0 20px 60px rgba(0,0,0,0.20)" }}>
        <div style={{ background: C.accent + "10", borderBottom: `1px solid ${C.accent}33`, borderRadius: "12px 12px 0 0", padding: "16px 22px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: C.text }}>The {last} Family</div>
            <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{label}</div>
            {deacon && <div style={{ fontSize: 12.5, color: C.dim, marginTop: 6 }}>Shepherded by <PName name={deacon} style={{ fontWeight: 700, color: C.accent }} /></div>}
            {fam.lifeGroup && (
              <button onClick={() => setShowAtt(s => !s)}
                style={{ marginTop: 8, background: showAtt ? C.green : C.green + "14", color: showAtt ? "#fff" : C.green, border: `1px solid ${C.green}`, borderRadius: 20, padding: "4px 14px", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>
                ⛪ {fam.lifeGroup} {showAtt ? "· hide attendance" : "· view 90-day attendance"}
              </button>
            )}
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, fontSize: 20, cursor: "pointer" }}>×</button>
        </div>
        <div style={{ padding: "14px 22px 22px" }}>
          {showAtt && (
            <div style={{ background: C.bg, border: `1px solid ${C.green}44`, borderRadius: 10, padding: 14, marginTop: 4 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10, flexWrap: "wrap", gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{fam.lifeGroup} — Last 90 Days</span>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: attended / (att.length || 1) >= 0.7 ? C.green : C.gold }}>{attended} of {att.length} Sundays · {Math.round(attended / (att.length || 1) * 100)}%</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(86px, 1fr))", gap: 5 }}>
                {att.map(a => (
                  <div key={a.d} style={{ textAlign: "center", padding: "6px 4px", borderRadius: 7, background: a.p ? C.green + "14" : C.red + "0e", border: `1px solid ${a.p ? C.green + "55" : C.red + "33"}` }}>
                    <div style={{ fontSize: 11.5, color: C.muted }}>{fmtDate(a.d)}</div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: a.p ? C.green : C.red }}>{a.p ? "✓" : "✗"}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <Sect t="Household" />
          <Row l="Address" v={fam.address} />
          <Row l="Joined Church" v={fam.joined ? fmtDate(fam.joined) : ""} />
          {fam.anniversary && <Row l="Anniversary" v={fmtDate(fam.anniversary)} />}

          {fam.adults.map(a => (
            <div key={a.name}>
              <Sect t={a.name} />
              <Row l="Cell" v={fmtPhone(a.cell)} />
              <Row l="Email" v={a.email} />
              <Row l="Work" v={a.work} />
            </div>
          ))}

          <Sect t={"Children (" + kids.length + ")"} />
          {kids.length === 0 && <div style={{ fontSize: 13, color: C.muted, fontStyle: "italic" }}>No children on file.</div>}
          {kids.map(k => {
            const added = addedKids.some(a => a.name === k.name);
            return (
              <div key={k.name} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 12px", background: C.bg, borderRadius: 8, border: `1px solid ${C.border}`, marginBottom: 5 }}>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: C.text }}><PName name={k.name} /> <span style={{ color: C.muted, fontWeight: 400 }}>· age {k.age}</span></span>
                <span style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0 }}>
                  <Badge label={k.ministry} color={k.ministry === "High School" ? C.purple : k.ministry === "Middle School" ? C.accent2 : k.ministry === "Young Adults" ? C.dim : C.green} />
                  {added && <button onClick={() => removeKid(k.name)} title="Remove" style={{ background: "none", border: "none", color: C.muted, fontSize: 15, cursor: "pointer", lineHeight: 1 }}>×</button>}
                </span>
              </div>
            );
          })}
          {kidForm ? (
            <div style={{ background: C.bg, border: `1px dashed ${C.accent}66`, borderRadius: 8, padding: 12, marginTop: 4 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 70px", gap: 8 }}>
                <input placeholder="First name" value={kidForm.first} onChange={e => setKidForm(f => ({ ...f, first: e.target.value }))} style={inputStyle} />
                <input placeholder="Last name" value={kidForm.last} onChange={e => setKidForm(f => ({ ...f, last: e.target.value }))} style={inputStyle} />
                <input placeholder="Age" type="number" value={kidForm.age} onChange={e => setKidForm(f => ({ ...f, age: e.target.value }))} style={inputStyle} />
              </div>
              {kidForm.age && <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>Will file under: <b style={{ color: C.accent }}>{ministryFor(+kidForm.age || 0)}</b></div>}
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 10 }}>
                <Btn small outline color={C.muted} onClick={() => setKidForm(null)}>Cancel</Btn>
                <Btn small onClick={saveKid}>Save Child</Btn>
              </div>
            </div>
          ) : (
            <button onClick={() => setKidForm({ first: "", last: last, age: "" })}
              style={{ alignSelf: "flex-start", background: "none", border: "none", color: C.accent, fontSize: 13, fontWeight: 700, cursor: "pointer", padding: "4px 0" }}>+ Add Child</button>
          )}

          <div style={{ display: "flex", gap: 8, marginTop: 16, justifyContent: "flex-end", flexWrap: "wrap" }}>
            {fam.adults[0]?.cell && <a href={"sms:" + fam.adults[0].cell} style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text, borderRadius: 8, padding: "7px 14px", textDecoration: "none", fontSize: 13, fontWeight: 600 }}>💬 Text</a>}
            {fam.adults[0]?.cell && <a href={"tel:" + fam.adults[0].cell} style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text, borderRadius: 8, padding: "7px 14px", textDecoration: "none", fontSize: 13, fontWeight: 600 }}>📞 Call</a>}
            {fam.adults[0]?.email && <a href={"mailto:" + fam.adults.map(a => a.email).join(",")} style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text, borderRadius: 8, padding: "7px 14px", textDecoration: "none", fontSize: 13, fontWeight: 600 }}>✉ Email</a>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Deacons() {
  const [deacons, setDeacons] = useStored("cos2-deacons-v2", SEED_DEACONS);
  const [modal, setModal] = useState(false);
  const empty = { name:"", team:1, lead:false, note:"" };
  const [form, setForm] = useState(empty);
  const [view, setView] = useState("teams"); // "all" | "teams" | "families"
  const [familyOpen, setFamilyOpen] = useState(null); // { label, deacon }
  const totalFamilies = deacons.reduce((s, d) => s + (DEACON_FAMILIES[d.name]?.length || 0), 0);
  const teams = [1, 2, 3, 4];
  const byLast = (a, b) => a.name.split(" ").slice(-1)[0].localeCompare(b.name.split(" ").slice(-1)[0]) || a.name.localeCompare(b.name);

  function save() {
    if (!form.name) return;
    if (form.id) setDeacons(d => d.map(x => x.id === form.id ? { ...form, team: +form.team } : x));
    else setDeacons(d => [...d, { ...form, id: Date.now(), team: +form.team }]);
    setModal(false);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ fontSize: 23, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>Deacons</h1>
        </div>
        <Btn onClick={() => { setForm(empty); setModal(true); }}>+ Add Deacon</Btn>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
        <StatCard icon="🤝" label="Deacons"         value={deacons.length} color={C.accent} onClick={() => setView("all")} />
        <StatCard icon="👥" label="Teams"           value={teams.length}   color={C.green}  onClick={() => setView("teams")} />
        <StatCard icon="🏠" label="Deacon Families" value={totalFamilies}  color={C.gold}   onClick={() => setView("families")} />
      </div>

      {/* All deacons — alphabetized by last name */}
      {view === "all" && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: C.text, textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 12 }}>All Deacons ({deacons.length})</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 5 }}>
            {[...deacons].sort(byLast).map(d => (
              <div key={d.id} onClick={() => { setForm({ ...d }); setModal(true); }}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "6px 10px", background: C.bg, borderRadius: 7, border: `1px solid ${C.border}`, cursor: "pointer" }}
                onMouseEnter={e => e.currentTarget.style.borderColor = C.accent}
                onMouseLeave={e => e.currentTarget.style.borderColor = C.border}>
                <span style={{ fontSize: 13.5, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}><PName name={d.name} /></span>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: d.lead ? C.gold : C.muted, flexShrink: 0 }}>T{d.team}{d.lead ? " Lead" : ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Deacon families — every deacon with the families they shepherd */}
      {view === "families" && (
        <div className="np-2col" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14, alignItems: "start" }}>
          {[...deacons].sort((a, b) => a.team - b.team || byLast(a, b)).map(d => {
            const fams = DEACON_FAMILIES[d.name] || [];
            return (
              <div key={d.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
                <div style={{ background: C.accent + "10", borderBottom: `1px solid ${C.accent}33`, padding: "10px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: C.text }}><PName name={d.name} /></span>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: C.accent, flexShrink: 0 }}>Team {d.team}{d.lead ? " Lead" : ""} · {fams.length} families</span>
                </div>
                <div style={{ padding: "8px 12px", display: "flex", flexDirection: "column", gap: 3 }}>
                  {fams.map(f => (
                    <div key={f} onClick={() => setFamilyOpen({ label: f, deacon: d.name })}
                      style={{ padding: "4px 10px", background: C.bg, borderRadius: 6, border: `1px solid ${C.border}`, fontSize: 12.5, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", cursor: "pointer" }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = C.accent; e.currentTarget.style.background = C.accent + "0c"; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.background = C.bg; }}>{f}</div>
                  ))}
                  {fams.length === 0 && <div style={{ fontSize: 12, color: C.muted, fontStyle: "italic", padding: "4px" }}>No families assigned yet.</div>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === "teams" && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14 }}>
        {teams.map(t => {
          const lead = deacons.find(d => d.team === t && d.lead);
          const members = deacons.filter(d => d.team === t && !d.lead).sort((a, b) => a.name.split(" ").slice(-1)[0].localeCompare(b.name.split(" ").slice(-1)[0]));
          return (
            <div key={t} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
              <div style={{ background: C.accent, padding: "10px 16px", textAlign: "center" }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: "#fff" }}>Deacon Team {t}</div>
                {lead && (
                  <div style={{ fontSize: 12.5, color: "rgba(255,255,255,0.85)", marginTop: 2 }}>
                    <PName name={lead.name} style={{ color: "rgba(255,255,255,0.95)", fontWeight: 600 }} /> — Lead
                    <button onClick={() => { setForm({ ...lead }); setModal(true); }} title="Edit team lead"
                      style={{ background: "none", border: "none", color: "rgba(255,255,255,0.7)", cursor: "pointer", fontSize: 12, marginLeft: 6 }}>✎</button>
                  </div>
                )}
              </div>
              <div style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: 4 }}>
                {members.map(d => (
                  <div key={d.id} onClick={() => { setForm({ ...d }); setModal(true); }}
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 10px", background: C.bg, borderRadius: 7, border: `1px solid ${C.border}`, cursor: "pointer" }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = C.accent}
                    onMouseLeave={e => e.currentTarget.style.borderColor = C.border}>
                    <span style={{ fontSize: 13.5, color: C.text }}><PName name={d.name} /></span>
                    {d.note && <span style={{ fontSize: 11.5, color: C.muted, fontStyle: "italic" }}>{d.note}</span>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>}

      {familyOpen && <FamilyCard label={familyOpen.label} deacon={familyOpen.deacon} onClose={() => setFamilyOpen(null)} />}

      {modal && (
        <Modal title={form.id ? "Edit Deacon" : "Add Deacon"} onClose={() => setModal(false)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Inp label="Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Sel label="Team" value={form.team} onChange={e => setForm(f => ({ ...f, team: +e.target.value }))}>
                {teams.map(t => <option key={t} value={t}>Team {t}</option>)}
              </Sel>
              <Inp label="Note (campus, etc.)" value={form.note || ""} onChange={e => setForm(f => ({ ...f, note: e.target.value }))} placeholder="Lake Trail" />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: C.text, cursor: "pointer" }}>
              <input type="checkbox" checked={!!form.lead} onChange={e => setForm(f => ({ ...f, lead: e.target.checked }))} />
              Team lead
            </label>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              {form.id && <Btn outline color={C.red} onClick={() => { setDeacons(d => d.filter(x => x.id !== form.id)); setModal(false); }}>Remove</Btn>}
              <Btn outline color={C.muted} onClick={() => setModal(false)}>Cancel</Btn>
              <Btn onClick={save}>Save</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── Finance ───────────────────────────────────────────────────────────────────
function Finance({ transactions, setTransactions }) {
  const [finTab, setFinTab] = useState("overview");
  const [budgetYear, setBudgetYear] = useState("2026");
  const [givingView, setGivingView] = useState("month");
  const [givingYear, setGivingYear] = useState("2026");
  const [modal, setModal] = useState(false);
  const [filter, setFilter] = useState("All");
  const [form, setForm] = useState({ date:today(), type:"Income", category:"Tithes & Offerings", amount:"", description:"", account:"General Fund" });

  const income  = transactions.filter(t => t.type === "Income").reduce((s, t)  => s + t.amount, 0);
  const expense = transactions.filter(t => t.type === "Expense").reduce((s, t) => s + t.amount, 0);
  const net = income - expense;
  const filtered = transactions.filter(t => filter === "All" || t.type === filter).sort((a, b) => b.date.localeCompare(a.date));

  function save() {
    if (!form.amount || !form.description) return;
    setTransactions(t => [...t, { ...form, id: Date.now(), amount: parseFloat(form.amount) || 0 }]);
    setModal(false);
    setForm({ date:today(), type:"Income", category:"Tithes & Offerings", amount:"", description:"", account:"General Fund" });
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div><h1 style={{ fontSize: 23, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>Finance</h1><p style={{ color: C.muted, marginTop: 4, fontSize: 14.5 }}>Budgets, giving & financial reports</p></div>
        <Btn onClick={() => setModal(true)}>+ Add Transaction</Btn>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16 }}>
        <StatCard icon="📈" label="Total Giving"             value={fmt$(income)}  sub="This period" color={C.green} />
        <StatCard icon="📉" label="Total Operating Expenses" value={fmt$(expense)}                   color={C.red}   />
        <StatCard icon="💵" label="Net Operating Balance"    value={fmt$(net)} sub={net >= 0 ? "Surplus" : "Deficit"} color={net >= 0 ? C.green : C.red} />
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {["overview", "salary & payroll", "budgets by department", "giving history"].map(t => (
          <button key={t} onClick={() => setFinTab(t)} style={{ background: finTab === t ? C.accent : C.card, color: finTab === t ? "#fff" : C.muted, border: `1px solid ${finTab === t ? C.accent : C.border}`, borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer", textTransform: "capitalize" }}>{t}</button>
        ))}
      </div>

      {finTab === "salary & payroll" && (() => {
        const rows = PAYROLL.map(p => {
          const fica = Math.round(p.salary * 0.0765);
          const retire = Math.round(p.salary * 0.05);
          return { ...p, fica, retire, total: p.salary + p.housing + fica + retire + p.medical };
        });
        const sum = k => rows.reduce((s, r) => s + r[k], 0);
        return (
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
            <div style={{ padding: "14px 18px", borderBottom: `1px solid ${C.border}` }}>
              <h3 style={{ fontWeight: 800, color: C.text, margin: 0, fontSize: 15 }}>Salary & Payroll — Annual (Sample)</h3>
              <div style={{ fontSize: 12.5, color: C.muted, marginTop: 3 }}>FICA match 7.65% · retirement match 5% · medical at employer tier</div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead><tr style={{ background: C.accent }}>
                  {["Employee", "Role", "Salary", "Housing", "FICA Match", "Retirement", "Medical", "Total Cost"].map(h => (
                    <th key={h} style={{ textAlign: ["Employee","Role"].includes(h) ? "left" : "right", padding: "9px 14px", color: "#fff", fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {rows.map((r, i2) => (
                    <tr key={r.name} style={{ background: i2 % 2 ? C.bg : C.card, borderTop: `1px solid ${C.border}` }}>
                      <td style={{ padding: "8px 14px", fontWeight: 600, whiteSpace: "nowrap" }}><PName name={r.name} /></td>
                      <td style={{ padding: "8px 14px", color: C.muted, whiteSpace: "nowrap" }}>{r.role}</td>
                      <td style={{ padding: "8px 14px", textAlign: "right" }}>{fmt$(r.salary)}</td>
                      <td style={{ padding: "8px 14px", textAlign: "right", color: r.housing ? C.text : C.muted }}>{r.housing ? fmt$(r.housing) : "—"}</td>
                      <td style={{ padding: "8px 14px", textAlign: "right" }}>{fmt$(r.fica)}</td>
                      <td style={{ padding: "8px 14px", textAlign: "right" }}>{fmt$(r.retire)}</td>
                      <td style={{ padding: "8px 14px", textAlign: "right" }}>{fmt$(r.medical)}</td>
                      <td style={{ padding: "8px 14px", textAlign: "right", fontWeight: 700, color: C.accent }}>{fmt$(r.total)}</td>
                    </tr>
                  ))}
                  <tr style={{ borderTop: `2px solid ${C.accent}`, background: C.accent + "0c" }}>
                    <td style={{ padding: "10px 14px", fontWeight: 800 }} colSpan={2}>Totals ({rows.length} employees)</td>
                    {["salary", "housing", "fica", "retire", "medical", "total"].map(k => (
                      <td key={k} style={{ padding: "10px 14px", textAlign: "right", fontWeight: 800 }}>{fmt$(sum(k))}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {finTab === "budgets by department" && (() => {
        const budgets = BUDGET_HISTORY[budgetYear] || [];
        return (
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
              <h3 style={{ fontWeight: 800, color: C.text, margin: 0, fontSize: 15 }}>Budget vs. Actual by Department</h3>
              <select value={budgetYear} onChange={e => setBudgetYear(e.target.value)} style={{ ...inputStyle, width: 130 }}>
                {Object.keys(BUDGET_HISTORY).sort().reverse().map(y => <option key={y}>{y}</option>)}
              </select>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {budgets.map(b => (
                <div key={b.dept}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{b.dept}</span>
                    <span style={{ fontSize: 13.5, color: C.muted }}>{fmt$(b.actual)} of {fmt$(b.budget)} · {fmtPct(b.actual, b.budget)}</span>
                  </div>
                  <ProgressBar value={b.actual} max={b.budget} />
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", paddingTop: 10, borderTop: `1px solid ${C.border}`, fontWeight: 800, fontSize: 14 }}>
                <span>Total — {budgetYear}</span>
                <span>{fmt$(budgets.reduce((s, b) => s + b.actual, 0))} of {fmt$(budgets.reduce((s, b) => s + b.budget, 0))}</span>
              </div>
            </div>
          </div>
        );
      })()}

      {finTab === "giving history" && (() => {
        const years = [...new Set(GIVING_HISTORY.map(g => g.date.slice(0, 4)))];
        let rows = [];
        if (givingView === "week") {
          rows = GIVING_HISTORY.filter(g => g.date.slice(0, 4) === givingYear).map(g => [fmtDate(g.date), g.amount]).reverse();
        } else if (givingView === "month") {
          const m = {};
          for (const g of GIVING_HISTORY.filter(g => g.date.slice(0, 4) === givingYear)) { const k = g.date.slice(0, 7); m[k] = (m[k] || 0) + g.amount; }
          rows = Object.entries(m).map(([k, v]) => [new Date(+k.slice(0,4), +k.slice(5) - 1, 1).toLocaleDateString("en-US", { month: "long" }) + " " + k.slice(0,4), v]).reverse();
        } else {
          const y = {};
          for (const g of GIVING_HISTORY) { const k = g.date.slice(0, 4); y[k] = (y[k] || 0) + g.amount; }
          rows = Object.entries(y).map(([k, v]) => [k, v]).reverse();
        }
        const max = Math.max(...rows.map(r => r[1]), 1);
        return (
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
              <h3 style={{ fontWeight: 800, color: C.text, margin: 0, fontSize: 15 }}>Giving History — Look Back</h3>
              <div style={{ display: "flex", gap: 8 }}>
                <select value={givingView} onChange={e => setGivingView(e.target.value)} style={{ ...inputStyle, width: 120 }}>
                  <option value="week">By Week</option>
                  <option value="month">By Month</option>
                  <option value="year">By Year</option>
                </select>
                {givingView !== "year" && (
                  <select value={givingYear} onChange={e => setGivingYear(e.target.value)} style={{ ...inputStyle, width: 100 }}>
                    {[...years].reverse().map(y => <option key={y}>{y}</option>)}
                  </select>
                )}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 520, overflowY: "auto" }}>
              {rows.map(([label, amt]) => (
                <div key={label} style={{ display: "grid", gridTemplateColumns: "130px 1fr 110px", gap: 10, alignItems: "center" }}>
                  <span style={{ fontSize: 13, color: C.text, fontWeight: 600, whiteSpace: "nowrap" }}>{label}</span>
                  <div style={{ background: C.bg, borderRadius: 6, height: 18, overflow: "hidden", border: `1px solid ${C.border}` }}>
                    <div style={{ width: (amt / max * 100) + "%", height: "100%", background: C.green, borderRadius: 6 }} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: C.green, textAlign: "right" }}>{fmt$(amt)}</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px solid ${C.border}`, display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: 14 }}>
              <span>Total shown</span><span>{fmt$(rows.reduce((s, r) => s + r[1], 0))}</span>
            </div>
          </div>
        );
      })()}

      {finTab === "overview" && (
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h3 style={{ fontWeight: 800, color: C.text }}>Transactions</h3>
          <div style={{ display: "flex", gap: 8 }}>
            {["All","Income","Expense"].map(f => (
              <button key={f} onClick={() => setFilter(f)} style={{ background: filter === f ? C.accent : C.bg, color: filter === f ? "#fff" : C.muted, border: `1px solid ${filter === f ? C.accent : C.border}`, borderRadius: 8, padding: "6px 14px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>{f}</button>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {filtered.map(t => (
            <div key={t.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", background: C.bg, borderRadius: 10, border: `1px solid ${C.border}` }}>
              <div>
                <div style={{ fontWeight: 600, color: C.text, fontSize: 15 }}>{t.description}</div>
                <div style={{ fontSize: 13, color: C.muted }}>{t.category} · {t.account} · {fmtDate(t.date)}</div>
              </div>
              <span style={{ fontWeight: 800, fontSize: 16, color: t.type === "Income" ? C.green : C.red }}>
                {t.type === "Income" ? "+" : "-"}{fmt$(t.amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
      )}

      {modal && (
        <Modal title="New Transaction" onClose={() => setModal(false)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Inp label="Date" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              <Sel label="Type" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                <option>Income</option><option>Expense</option>
              </Sel>
            </div>
            <Sel label="Category" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
              {["Tithes & Offerings","Online Giving","Events","Missions","Facilities","Staff","Ministry","Equipment","Marketing","Other"].map(c => <option key={c}>{c}</option>)}
            </Sel>
            <Inp label="Amount ($)" type="number" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00" />
            <Inp label="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            <Sel label="Account" value={form.account} onChange={e => setForm(f => ({ ...f, account: e.target.value }))}>
              {["General Fund","Operations","Staff Support","Children Fund","Youth Fund","Missions Fund","Marketing"].map(a => <option key={a}>{a}</option>)}
            </Sel>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn outline color={C.muted} onClick={() => setModal(false)}>Cancel</Btn>
              <Btn color={C.green} onClick={save}>Save Transaction</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── HR ────────────────────────────────────────────────────────────────────────
function HRFile({ member, onClose, onSave, onDelete, colorFor }) {
  const col = colorFor(member.dept);
  const [editing, setEditing] = useState(false);
  // Legacy single email/phone/address values fold into the multi-entry lists
  const toLists = m => ({
    emails:    m.emails?.length    ? m.emails    : (m.email   ? [m.email]                          : [""]),
    phones:    m.phones?.length    ? m.phones    : (m.phone   ? [{ number: m.phone, tag: "Cell" }] : [{ number: "", tag: "Cell" }]),
    addresses: (m.addresses?.length ? m.addresses : (m.address ? [m.address] : [""]))
      .map(a => typeof a === "string" ? { text: a, tag: "Home" } : a),
  });
  const [form, setForm] = useState({ ...member, ...toLists(member) });
  const PHONE_TAGS = ["Cell", "Office", "Home", "Work"];
  const ADDRESS_TAGS = ["Home", "Office"];
  const ROLE_OPTIONS = ["Lead Teaching Pastor", "Elder", "Elder / Pastor", "Life Group Leader", "Volunteer"];
  const DEPT_OPTIONS = ["Staff", "Elder", "Volunteer", "Life Group Leader"];
  const initials = member.name.split(" ").map(n => n[0]).slice(0, 2).join("");
  const yearsServed = member.startDate ? Math.floor((new Date() - new Date(member.startDate)) / (365.25 * 24 * 60 * 60 * 1000)) : null;

  function save() {
    if (!form.name) return;
    const emails    = (form.emails    || []).map(s => s.trim()).filter(Boolean);
    const phones    = (form.phones    || []).filter(p => (p.number || "").trim());
    const addresses = (form.addresses || []).filter(a => (a.text || "").trim());
    onSave({ ...form, role: form.role || member.role, dept: form.dept || member.dept, emails, phones, addresses, email: emails[0] || "", phone: phones[0]?.number || "", address: addresses[0]?.text || "" });
    setEditing(false);
  }

  const Row = ({ label, value }) => value ? (
    <div style={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: 8, padding: "10px 0", borderBottom: `1px solid ${C.border}` }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.07em", paddingTop: 2 }}>{label}</span>
      <span style={{ fontSize: 14, color: C.text }}>{value}</span>
    </div>
  ) : null;

  return (
    <div style={{ position: "fixed", inset: 0, background: "#000b", zIndex: 1000, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "24px 16px", overflowY: "auto" }}>
      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, width: "100%", maxWidth: 680, boxShadow: "0 20px 60px rgba(0,0,0,0.18)" }}>

        {/* Header band */}
        <div style={{ background: col + "18", borderBottom: `1px solid ${col}44`, borderRadius: "12px 12px 0 0", padding: "20px 24px", display: "flex", gap: 20, alignItems: "center" }}>
          <div style={{ width: 52, height: 52, borderRadius: "50%", background: col + "22", border: `2px solid ${col}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, fontWeight: 700, color: col, flexShrink: 0 }}>
            {initials}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>{member.name}</div>
            <div style={{ fontSize: 13, color: C.muted, marginTop: 3 }}>{member.role} · {member.dept}</div>
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              {yearsServed !== null && <Badge label={yearsServed === 0 ? "< 1 yr" : yearsServed + (yearsServed === 1 ? " yr" : " yrs")} color={C.accent} />}
            </div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, fontSize: 20, cursor: "pointer", alignSelf: "flex-start" }}>×</button>
        </div>

        <div style={{ padding: "20px 24px" }}>
          {!editing ? (
            <>
              {/* Contact Information */}
              <div style={{ fontSize: 13, fontWeight: 800, color: C.text, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 8 }}>Contact Information</div>
              {(member.emails?.length ? member.emails : (member.email ? [member.email] : [])).map((em, i) => (
                <Row key={"em" + i} label={i === 0 ? "Email" : "Email " + (i + 1)} value={em} />
              ))}
              {(member.phones?.length ? member.phones : (member.phone ? [{ number: member.phone, tag: "Cell" }] : [])).map((p, i) => (
                <Row key={"ph" + i} label={(p.tag || "Phone") + " Phone"} value={fmtPhone(p.number)} />
              ))}
              {(member.addresses?.length ? member.addresses : (member.address ? [member.address] : [])).map((ad, i) => (
                <Row key={"ad" + i} label={(typeof ad === "string" ? "Home" : (ad.tag || "Home")) + " Address"} value={typeof ad === "string" ? ad : ad.text} />
              ))}
              <Row label="Birthday" value={fmtDate(member.birthday)} />

              {/* Emergency contact */}
              {(member.emergencyName || member.emergencyPhone) && <>
                <div style={{ fontSize: 13, fontWeight: 800, color: C.text, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: 20, marginBottom: 8 }}>Emergency Contact</div>
                <Row label="Name"         value={member.emergencyName} />
                <Row label="Relationship" value={member.emergencyRel} />
                <Row label="Phone"        value={fmtPhone(member.emergencyPhone)} />
              </>}

              {/* Employment */}
              <div style={{ fontSize: 13, fontWeight: 800, color: C.text, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: 20, marginBottom: 8 }}>Employment</div>
              <Row label="Area of Service" value={member.dept} />
              <Row label="Role / Title" value={member.role} />
                            <Row label="Date Started" value={fmtDate(member.startDate)} />
              <Row label="Employee ID" value={member.employeeId} />

              {/* Notes */}
              {member.notes && <>
                <div style={{ fontSize: 13, fontWeight: 800, color: C.text, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: 20, marginBottom: 8 }}>HR Notes</div>
                <div style={{ fontSize: 14, color: C.text, background: C.bg, borderRadius: 10, padding: "14px 16px", lineHeight: 1.6 }}>{member.notes}</div>
              </>}

              <div style={{ display: "flex", gap: 10, marginTop: 28, justifyContent: "flex-end", flexWrap: "wrap" }}>
                {member.email && <a href={`mailto:${member.email}`} style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text, borderRadius: 9, padding: "8px 16px", textDecoration: "none", fontSize: 13, fontWeight: 700 }}>✉ Email</a>}
                {member.phone && <a href={`tel:${member.phone}`}   style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text, borderRadius: 9, padding: "8px 16px", textDecoration: "none", fontSize: 13, fontWeight: 700 }}>📞 Call</a>}
                <Btn outline color={C.red}   small onClick={() => { if (window.confirm("Remove " + member.name + "?")) { onDelete(member.id); onClose(); } }}>Remove</Btn>
                <Btn small onClick={() => { setForm({ ...member, ...toLists(member) }); setEditing(true); }}>Edit File</Btn>
                <Btn small color={C.green} onClick={() => { onSave({ ...member }); onClose(); }}>Save</Btn>
              </div>
            </>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: C.text, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 4 }}>Contact Information</div>
              <Inp label="Full Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              <MultiPick label="Role / Title (pick all that apply)" value={form.role} options={ROLE_OPTIONS} onChange={v => setForm(f => ({ ...f, role: v }))} />
              <MultiPick label="Area of Service (pick all that apply)" value={form.dept} options={DEPT_OPTIONS} onChange={v => setForm(f => ({ ...f, dept: v }))} />

              <Field label="Email">
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {(form.emails || []).map((em, i) => (
                    <div key={i} style={{ display: "flex", gap: 8 }}>
                      <input type="email" value={em} placeholder="name@email.com" style={inputStyle}
                        onChange={e => setForm(f => ({ ...f, emails: f.emails.map((x, j) => j === i ? e.target.value : x) }))} />
                      {form.emails.length > 1 && <button onClick={() => setForm(f => ({ ...f, emails: f.emails.filter((_, j) => j !== i) }))} style={{ background: "none", border: "none", color: C.muted, fontSize: 18, cursor: "pointer" }}>×</button>}
                    </div>
                  ))}
                  <button onClick={() => setForm(f => ({ ...f, emails: [...(f.emails || []), ""] }))}
                    style={{ alignSelf: "flex-start", background: "none", border: "none", color: C.accent, fontSize: 13, fontWeight: 700, cursor: "pointer", padding: 0 }}>+ Add Email</button>
                </div>
              </Field>

              <Field label="Phone Numbers">
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {(form.phones || []).map((p, i) => (
                    <div key={i} style={{ display: "flex", gap: 8 }}>
                      <input value={fmtPhone(p.number)} placeholder="(817) 555-1234" style={{ ...inputStyle, flex: 1 }}
                        onChange={e => setForm(f => ({ ...f, phones: f.phones.map((x, j) => j === i ? { ...x, number: fmtPhone(e.target.value) } : x) }))} />
                      <select value={p.tag || "Cell"} style={{ ...inputStyle, width: 110, flex: "none" }}
                        onChange={e => setForm(f => ({ ...f, phones: f.phones.map((x, j) => j === i ? { ...x, tag: e.target.value } : x) }))}>
                        {PHONE_TAGS.map(t => <option key={t}>{t}</option>)}
                      </select>
                      {form.phones.length > 1 && <button onClick={() => setForm(f => ({ ...f, phones: f.phones.filter((_, j) => j !== i) }))} style={{ background: "none", border: "none", color: C.muted, fontSize: 18, cursor: "pointer" }}>×</button>}
                    </div>
                  ))}
                  <button onClick={() => setForm(f => ({ ...f, phones: [...(f.phones || []), { number: "", tag: "Cell" }] }))}
                    style={{ alignSelf: "flex-start", background: "none", border: "none", color: C.accent, fontSize: 13, fontWeight: 700, cursor: "pointer", padding: 0 }}>+ Add Phone Number</button>
                </div>
              </Field>

              <Field label="Address">
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {(form.addresses || []).map((ad, i) => (
                    <div key={i} style={{ display: "flex", gap: 8 }}>
                      <input value={ad.text || ""} placeholder="Street, city, state, zip" style={{ ...inputStyle, flex: 1 }}
                        onChange={e => setForm(f => ({ ...f, addresses: f.addresses.map((x, j) => j === i ? { ...x, text: e.target.value } : x) }))} />
                      <select value={ad.tag || "Home"} style={{ ...inputStyle, width: 110, flex: "none" }}
                        onChange={e => setForm(f => ({ ...f, addresses: f.addresses.map((x, j) => j === i ? { ...x, tag: e.target.value } : x) }))}>
                        {ADDRESS_TAGS.map(t => <option key={t}>{t}</option>)}
                      </select>
                      {form.addresses.length > 1 && <button onClick={() => setForm(f => ({ ...f, addresses: f.addresses.filter((_, j) => j !== i) }))} style={{ background: "none", border: "none", color: C.muted, fontSize: 18, cursor: "pointer" }}>×</button>}
                    </div>
                  ))}
                  <button onClick={() => setForm(f => ({ ...f, addresses: [...(f.addresses || []), { text: "", tag: "Home" }] }))}
                    style={{ alignSelf: "flex-start", background: "none", border: "none", color: C.accent, fontSize: 13, fontWeight: 700, cursor: "pointer", padding: 0 }}>+ Add Address</button>
                </div>
              </Field>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <Inp label="Birthday"     type="date" value={form.birthday  || ""} onChange={e => setForm(f => ({ ...f, birthday:  e.target.value }))} />
                <Inp label="Date Started" type="date" value={form.startDate || ""} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
              </div>

              <div style={{ fontSize: 13, fontWeight: 800, color: C.text, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: 6 }}>Emergency Contact</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <Inp label="Name"         value={form.emergencyName  || ""} onChange={e => setForm(f => ({ ...f, emergencyName:  e.target.value }))} />
                <Inp label="Relationship" value={form.emergencyRel   || ""} onChange={e => setForm(f => ({ ...f, emergencyRel:   e.target.value }))} />
              </div>
              <Inp label="Emergency Phone" value={fmtPhone(form.emergencyPhone || "")} onChange={e => setForm(f => ({ ...f, emergencyPhone: fmtPhone(e.target.value) }))} placeholder="(817) 555-1234" />

              <div style={{ fontSize: 13, fontWeight: 800, color: C.text, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: 6 }}>Employment</div>
              <Inp label="Employee ID" value={form.employeeId || ""} onChange={e => setForm(f => ({ ...f, employeeId: e.target.value }))} />
              <div style={{ fontSize: 13, fontWeight: 800, color: C.text, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: 6 }}>HR Notes</div>
              <Txt label="" value={form.notes || ""} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Performance notes, review dates, special circumstances…" />

              <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                <Btn outline color={C.muted} onClick={() => setEditing(false)} style={{ flex: "none" }}>Cancel</Btn>
                <Btn onClick={save} style={{ flex: 1, textAlign: "center" }}>Save</Btn>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


/* ── Team Chat — GroupMe-style messaging for staff, elders & deacons ── */
const CHAT_CHANNELS = [
  { id: "deacons",  name: "Deacons",            icon: "🤝", desc: "All 4 deacon teams" },
  { id: "staff",    name: "Elders & Staff",     icon: "👔", desc: "Pastors, elders & staff" },
  { id: "lgleads",  name: "LifeGroup Leaders",  icon: "⛪", desc: "All 9 LifeGroups" },
  { id: "prayer",   name: "Prayer Requests",    icon: "🙏", desc: "From LifeGroups" },
];
const CHAT_SEED = [
  { id: 9401, channel: "staff",   from: "Landon Dees",      date: "2026-12-08", time: "8:12 AM",  text: "Staff meeting moved to 10:00 Tuesday — we'll walk through the Christmas Eve service plan and volunteer coverage." },
  { id: 9402, channel: "staff",   from: "Allison Harrell",  date: "2026-12-08", time: "8:20 AM",  text: "Got it. Bulletin deadline for Christmas Eve is Wednesday noon — send me any announcements before then." },
  { id: 9403, channel: "staff",   from: "Landon Wink",      date: "2026-12-09", time: "2:45 PM",  text: "Student ministry Christmas party is Wednesday the 16th. Could use 2 more adult volunteers if anyone's free." },
  { id: 9404, channel: "staff",   from: "Mike Scarbrough",  date: "2026-12-10", time: "9:05 AM",  text: "I can cover Wednesday, Landon. Count me in." },
  { id: 9405, channel: "staff",   from: "Jeremy Dooley",    date: "2026-12-11", time: "4:30 PM",  text: "Elder prayer time 8:00 Sunday morning in the conference room before first service. See everyone there." },
  { id: 9411, channel: "deacons", from: "Rob Davis",        date: "2026-12-07", time: "1:15 PM",  text: "Team 1 — benevolence delivery to the Dunaway family is set for Saturday 10 AM. Need one more truck." },
  { id: 9412, channel: "deacons", from: "Joel Hulcy",       date: "2026-12-07", time: "1:32 PM",  text: "I've got a truck, Rob. Pick me up list of items beforehand?" },
  { id: 9413, channel: "deacons", from: "Wayne Boydston",   date: "2026-12-09", time: "7:50 AM",  text: "Team 4 finished widow check-ins this week — 11 of 12 reached. Mrs. Tillman would love visitors; she's recovering well." },
  { id: 9414, channel: "deacons", from: "Jon Cooper",       date: "2026-12-10", time: "6:10 PM",  text: "Reminder: deacon meeting moved to the 21st because of the Christmas Breakfast. Bring your family care updates." },
  { id: 9421, channel: "lgleads", from: "Rex Russell",      date: "2026-12-06", time: "11:40 AM", text: "Great morning — 36 in our room today. Starting 1 Timothy next Sunday; outlines are in the Teaching tab if anyone wants to follow along." },
  { id: 9422, channel: "lgleads", from: "Rick Barnes",      date: "2026-12-06", time: "12:05 PM", text: "52 for us. Don't forget attendance goes in by Tuesday so the weekly rollup is right." },
  { id: 9423, channel: "lgleads", from: "Shane Hasty",      date: "2026-12-08", time: "7:22 PM",  text: "Game night at our place Friday 1/16 — leaders and spouses welcome too. Ashley's making chili." },
  { id: 9424, channel: "lgleads", from: "John Love",        date: "2026-12-11", time: "9:15 AM",  text: "Anyone have the signup sheet template for the Christmas Breakfast? Want to run one for our class." },
  { id: 9431, channel: "prayer",  from: "Rex Russell",      date: "2026-12-13", time: "11:35 AM", text: "Russell LifeGroup: pray for the Mercer family traveling over Christmas, and praise — Linda's biopsy came back clear." },
  { id: 9432, channel: "prayer",  from: "Rick Barnes",      date: "2026-12-13", time: "11:42 AM", text: "Barnes LifeGroup: the Autrys asked prayer for Tom's upcoming knee surgery on the 18th, and for Karen as she cares for her mother." },
  { id: 9433, channel: "prayer",  from: "Travis Dickinson", date: "2026-12-13", time: "11:48 AM", text: "Dickinson LifeGroup: pray for a young couple in our class walking through a difficult pregnancy — doctors meet with them Tuesday." },
  { id: 9434, channel: "prayer",  from: "Andy Jennings",    date: "2026-12-13", time: "11:52 AM", text: "Jennings LifeGroup: the Hulcys requested prayer for AJ's grandfather on hospice, and praise — two visitors said they're coming back." },
  { id: 9435, channel: "prayer",  from: "Paul Keaton",      date: "2026-12-13", time: "11:55 AM", text: "Keaton LifeGroup: pray for the Davidsons' job transition and a move they're weighing after the first of the year." },
  { id: 9436, channel: "prayer",  from: "John Love",        date: "2026-12-13", time: "12:01 PM", text: "Love LifeGroup: continued prayer for the Grahams in their grief, and for three of our college kids flying home this week." },
  { id: 9437, channel: "prayer",  from: "Zac Saathoff",     date: "2026-12-13", time: "12:04 PM", text: "Saathoff LifeGroup: the Caldwells asked prayer for their son's deployment; Team 3 deacons are following up this week." },
  { id: 9438, channel: "prayer",  from: "Drew Smith",       date: "2026-12-13", time: "12:08 PM", text: "Smith LifeGroup: pray for the Nortons' adoption paperwork — home study is Thursday — and for a member starting chemo Monday." },
  { id: 9439, channel: "prayer",  from: "Richard Snow",     date: "2026-12-13", time: "12:12 PM", text: "Snow LifeGroup: prayer for Brenda's sister after her stroke, and praise for a restored marriage we've prayed over all fall." },
];
function TeamChat({ me, prayerRequests }) {
  const [channel, setChannel]   = useState("staff");
  const [messages, setMessages] = useStored("cos2-chat-v2", CHAT_SEED);
  const [draft, setDraft]       = useState("");
  const endRef = useRef(null);
  const ch = CHAT_CHANNELS.find(c => c.id === channel);

  // Prayer Updates channel also pulls in updates posted from Sunday life group meetings
  const prayerFeed = channel !== "prayer" ? [] : (prayerRequests || []).flatMap(p =>
    (p.updates || []).map((u, i) => ({
      id: "pr-" + p.id + "-" + i, channel: "prayer", from: p.group || "LifeGroup",
      date: u.date, time: "", fromGroup: true,
      text: "Update on " + (p.private ? "an anonymous request" : p.requester + "'s request") + ": " + u.note,
    })));
  const feed = [...messages.filter(m => m.channel === channel), ...prayerFeed]
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.id).localeCompare(String(b.id)));

  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest" }); }, [channel, messages.length]);

  function send() {
    if (!draft.trim()) return;
    const now = new Date();
    const hr = now.getHours() % 12 || 12, ap = now.getHours() >= 12 ? "PM" : "AM";
    setMessages(ms => [...ms, { id: Date.now(), channel, from: me?.name || "Me", date: now.toISOString().slice(0,10), time: hr + ":" + String(now.getMinutes()).padStart(2,"0") + " " + ap, text: draft.trim() }]);
    setDraft("");
  }

  return (
    <div className="np-2col" style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 14, alignItems: "start" }}>
      {/* Channels */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {CHAT_CHANNELS.map(c => (
          <button key={c.id} onClick={() => setChannel(c.id)}
            style={{ textAlign: "left", background: channel === c.id ? C.accent : C.card, color: channel === c.id ? "#fff" : C.text, border: `1px solid ${channel === c.id ? C.accent : C.border}`, borderRadius: 10, padding: "10px 12px", cursor: "pointer" }}>
            <div style={{ fontSize: 13.5, fontWeight: 800 }}><Icon e={c.icon} size={14} /> {c.name}</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 3, color: channel === c.id ? "#ffffff" : C.dim }}>{c.desc}</div>
          </button>
        ))}
        <div style={{ fontSize: 11.5, color: C.muted, lineHeight: 1.5, padding: "6px 4px" }}>Messages stay inside NorthPointe — no outside app needed. Prayer Requests fill in automatically from LifeGroup meetings.</div>
      </div>

      {/* Messages */}
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, display: "flex", flexDirection: "column", minHeight: 440 }}>
        <div style={{ padding: "12px 18px", borderBottom: `1px solid ${C.border}` }}>
          <span style={{ fontWeight: 800, color: C.text, fontSize: 15 }}>{ch.name}</span>
          <span style={{ fontSize: 12.5, color: C.muted, marginLeft: 10 }}>{ch.desc}</span>
        </div>
        <div style={{ flex: 1, overflowY: "auto", maxHeight: 420, padding: "14px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
          {feed.length === 0 && <div style={{ fontSize: 13, color: C.muted, fontStyle: "italic" }}>No messages yet — start the conversation.</div>}
          {feed.map(m => {
            const mine = me?.name && m.from === me.name;
            return (
              <div key={m.id} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "78%" }}>
                <div style={{ fontSize: 11.5, color: C.muted, marginBottom: 3, textAlign: mine ? "right" : "left" }}>
                  {m.fromGroup ? <b style={{ color: C.green }}>{m.from} · LifeGroup update</b> : <PName name={m.from} style={{ fontWeight: 700, color: C.text }} />} · {fmtDate(m.date)}{m.time ? " · " + m.time : ""}
                </div>
                <div style={{ background: mine ? C.accent : m.fromGroup ? C.green + "14" : C.bg, color: mine ? "#fff" : C.text, border: `1px solid ${mine ? C.accent : m.fromGroup ? C.green + "55" : C.border}`, borderRadius: 12, padding: "9px 13px", fontSize: 13.5, lineHeight: 1.5 }}>{m.text}</div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>
        <div style={{ display: "flex", gap: 8, padding: "12px 16px", borderTop: `1px solid ${C.border}` }}>
          <input value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => e.key === "Enter" && send()}
            placeholder={"Message " + ch.name + "…"} style={{ ...inputStyle, flex: 1 }} />
          <Btn onClick={send}>Send</Btn>
        </div>
      </div>
    </div>
  );
}

function HR({ staff, setStaff, title = "Pastors, Elders & Staff", subtitle = "Click any person to open their file", belongs = null, defaultDept = "", me = null, prayerRequests = [] }) {
  const [hrView, setHrView] = useState("directory"); // directory | chat
  const [lgWeek, setLgWeek]         = useState(null); // expanded LG week (date string)
  const [lgDetail, setLgDetail]     = useState(null); // { week, group } clicked in the breakout
  // Panel dates roll with the calendar: row 0 is always the most recent
  // Sunday (worship, life groups) or Wednesday (student/family ministries)
  const lastDow = dw => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() - dw + 7) % 7)); return d.toISOString().slice(0, 10); };
  const weeksBack = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() - 7 * n); return d.toISOString().slice(0, 10); };
  const worshipWeeks = WORSHIP_WEEKLY.map((w, i) => ({ ...w, date: weeksBack(lastDow(0), i) }));
  const lgWeeks      = LG_WEEKLY.map((w, i) => ({ ...w, date: weeksBack(lastDow(0), i) }));
  const fmWeeks      = FM_WEEKLY.map((w, i) => ({ ...w, date: weeksBack(lastDow(3), i) }));
  const [search, setSearch]         = useState("");
  const [filterStatus, setFilter]   = useState("All");
  const [selectedId, setSelectedId] = useState(null);
  const [addModal, setAddModal]     = useState(false);
  const [addForm, setAddForm]       = useState({});

  const empty = { name:"", role:"", dept:defaultDept, email:"", phone:"", address:"", status:"Active", startDate:today(), notes:"", emergencyName:"", emergencyRel:"", emergencyPhone:"", employeeId:"" };
  const people = belongs ? staff.filter(belongs) : staff;
  const depts = [...new Set(people.map(s => s.dept))];
  const deptColors = [C.accent, C.purple, C.green, C.gold, C.pink, C.accent2, C.red];
  const colorFor = d => deptColors[depts.indexOf(d) % deptColors.length] || C.accent;

  const selectedMember = people.find(s => s.id === selectedId);

  const filtered = people.filter(s => {
    const matchStatus = filterStatus === "All" || s.status === filterStatus || (filterStatus === "Depts" );
    const matchSearch = !search || s.name.toLowerCase().includes(search.toLowerCase()) || s.role.toLowerCase().includes(search.toLowerCase()) || s.dept.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  function saveNew() {
    if (!addForm.name || !addForm.role) return;
    setStaff(s => [...s, { ...addForm, id: Date.now() }]);
    setAddModal(false);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div><h1 style={{ fontSize: 23, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>{title}</h1><p style={{ color: C.muted, marginTop: 4, fontSize: 14.5 }}>{subtitle}</p></div>
        <Btn onClick={() => { setAddForm(empty); setAddModal(true); }}>+ Add Staff</Btn>
      </div>

      {/* Directory / Team Chat switcher */}
      <div style={{ display: "flex", gap: 6 }}>
        {[["directory", "Leadership"], ["chat", "Team Chat"]].map(([k, lbl]) => (
          <button key={k} onClick={() => setHrView(k)} style={{ background: hrView === k ? C.accent : C.card, color: hrView === k ? "#fff" : C.muted, border: `1px solid ${hrView === k ? C.accent : C.border}`, borderRadius: 8, padding: "7px 16px", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>{lbl}</button>
        ))}
      </div>

      {hrView === "chat" && <TeamChat me={me} prayerRequests={prayerRequests} />}

      {hrView === "directory" && <>

      <div className="np-2col" style={{ display: "grid", gridTemplateColumns: "200px repeat(3, minmax(0, 1fr))", gap: 12, alignItems: "stretch" }}>
        <StatCard icon="👔" label={title} value={people.length} color={C.accent} onClick={() => setFilter("All")} />

        {/* Worship attendance — last 6 weeks, most recent first */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "12px 14px" }}>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text, letterSpacing: "0.02em", marginBottom: 10 }}>Worship — Last 6 Weeks</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5, fontVariantNumeric: "tabular-nums" }}>
            {worshipWeeks.map(w => (
              <div key={w.date} style={{ display: "grid", gridTemplateColumns: "62px 1fr 48px", gap: 8, alignItems: "baseline" }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: C.muted }}>{fmtDateShort(w.date)}</span>
                <span style={{ fontSize: 11.5, color: C.dim, textAlign: "right" }}>{w.s830} + {w.s1100}</span>
                <span style={{ fontSize: 13.5, fontWeight: 800, color: C.accent, textAlign: "right" }}>{w.total}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Life group stats — click a week to break out per group */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "12px 14px" }}>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text, letterSpacing: "0.02em", marginBottom: 10 }}>Life Group — Last 6 Weeks</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4, fontVariantNumeric: "tabular-nums" }}>
            {lgWeeks.map(w => (
              <div key={w.date} onClick={() => setLgWeek(lgWeek === w.date ? null : w.date)}
                style={{ display: "grid", gridTemplateColumns: "62px 1fr", gap: 8, alignItems: "baseline", cursor: "pointer", padding: "2px 8px", borderRadius: 6, background: lgWeek === w.date ? C.green + "14" : "transparent", border: `1px solid ${lgWeek === w.date ? C.green : "transparent"}` }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: C.muted }}>{fmtDateShort(w.date)}</span>
                <span style={{ fontSize: 13.5, fontWeight: 800, color: C.green, textAlign: "right" }}>{w.total} present</span>
              </div>
            ))}
          </div>
        </div>

        {/* Family ministry attendance — last 6 weeks */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "12px 14px", overflowX: "auto" }}>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text, letterSpacing: "0.02em", marginBottom: 10 }}>Family Ministries — Last 6 Weeks</div>
          <table style={{ borderCollapse: "collapse", fontSize: 12, width: "100%", fontVariantNumeric: "tabular-nums" }}>
            <thead><tr>{["Week","HS","MS","Kids","Pre","Nur","YA"].map(h => <th key={h} style={{ textAlign: h === "Week" ? "left" : "right", color: C.muted, fontWeight: 700, padding: "2px 5px", borderBottom: `1px solid ${C.border}` }}>{h}</th>)}</tr></thead>
            <tbody>
              {fmWeeks.map(w => (
                <tr key={w.date}>
                  <td style={{ color: C.muted, fontWeight: 600, padding: "3px 5px", whiteSpace: "nowrap" }}>{fmtDateShort(w.date)}</td>
                  {[w.hs, w.ms, w.kids, w.pre, w.nur, w.ya].map((v, i) => <td key={i} style={{ textAlign: "right", fontWeight: 700, color: C.text, padding: "3px 5px" }}>{v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Expanded life group week breakout */}
      {lgWeek && (() => {
        const w = lgWeeks.find(x => x.date === lgWeek);
        if (!w) return null;
        return (
          <div style={{ background: C.card, border: `1px solid ${C.green}44`, borderRadius: 10, padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <span style={{ fontSize: 13.5, fontWeight: 800, color: C.text }}>Life Groups — Week of {fmtDate(w.date)}</span>
              <button onClick={() => setLgWeek(null)} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 18 }}>×</button>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead><tr style={{ background: C.accent }}>
                  {["Life Group", "Present", "Absent", "Attendance", "Prayer Requests"].map(h => <th key={h} style={{ textAlign: h === "Life Group" ? "left" : "right", padding: "7px 12px", color: "#fff", fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap" }}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {w.groups.map((g, i) => {
                    const pct = Math.round(g.present / (g.present + g.absent) * 100);
                    return (
                      <tr key={g.group} onClick={() => setLgDetail(lgDetail?.group === g.group && lgDetail?.week === w.date ? null : { week: w.date, group: g.group })}
                        style={{ background: lgDetail?.group === g.group && lgDetail?.week === w.date ? C.accent + "14" : i % 2 ? C.bg : C.card, borderTop: `1px solid ${C.border}`, cursor: "pointer" }}>
                        <td style={{ padding: "7px 12px", fontWeight: 600 }}>{g.group}</td>
                        <td style={{ padding: "7px 12px", textAlign: "right", color: C.green, fontWeight: 700 }}>{g.present}</td>
                        <td style={{ padding: "7px 12px", textAlign: "right", color: g.absent > 3 ? C.red : C.muted, fontWeight: 700 }}>{g.absent}</td>
                        <td style={{ padding: "7px 12px", textAlign: "right", fontWeight: 700, color: pct >= 75 ? C.green : pct >= 55 ? C.gold : C.red }}>{pct}%</td>
                        <td style={{ padding: "7px 12px", textAlign: "right", color: C.accent, fontWeight: 800, textDecoration: "underline" }}>{g.prayers}</td>
                      </tr>
                    );
                  })}
                  <tr style={{ borderTop: `2px solid ${C.accent}`, background: C.accent + "0c", fontWeight: 800 }}>
                    <td style={{ padding: "8px 12px" }}>Total</td>
                    <td style={{ padding: "8px 12px", textAlign: "right" }}>{w.groups.reduce((s, g) => s + g.present, 0)}</td>
                    <td style={{ padding: "8px 12px", textAlign: "right" }}>{w.groups.reduce((s, g) => s + g.absent, 0)}</td>
                    <td style={{ padding: "8px 12px", textAlign: "right" }}></td>
                    <td style={{ padding: "8px 12px", textAlign: "right" }}>{w.groups.reduce((s, g) => s + g.prayers, 0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div style={{ fontSize: 11.5, color: C.muted, marginTop: 8 }}>Click a life group row to open its detail card for that Sunday</div>

            {lgDetail?.week === w.date && (() => {
              const g = w.groups.find(x => x.group === lgDetail.group);
              if (!g) return null;
              const pct = Math.round(g.present / (g.present + g.absent) * 100);
              const seedGroup = SEED_LIFE_GROUPS.find(x => x.name === g.group);
              // Real prayer requests logged for this group that week (Sun–Sat)
              const wkEnd = (() => { const d = new Date(w.date + "T12:00:00"); d.setDate(d.getDate() + 6); return d.toISOString().slice(0, 10); })();
              const real = prayerRequests.filter(p => p.group === g.group && p.date >= w.date && p.date <= wkEnd);
              // Fill to the reported count with a deterministic historical sample
              const topics = ["healing after surgery", "a job search", "wisdom in a family decision", "a child away at college", "an aging parent's care", "an upcoming medical test", "safe travel over the holidays", "a marriage under strain", "strength during grief", "a neighbor they are witnessing to", "recovery from an injury", "financial provision this month"];
              const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); };
              const members = seedGroup?.members || [];
              const sample = [];
              for (let i = real.length; i < g.prayers; i++) {
                const hv = hash(g.group + w.date + i);
                const who = members.length ? members[hv % members.length].name : "A member";
                sample.push({ id: "s" + i, requester: who, request: "Prayed for " + topics[(hv >> 3) % topics.length] + ".", sample: true });
              }
              return (
                <div style={{ marginTop: 12, background: C.bg, border: `1.5px solid ${C.accent}44`, borderRadius: 10, padding: "14px 16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <div>
                      <span style={{ fontSize: 14.5, fontWeight: 800, color: C.text }}>{g.group}</span>
                      <span style={{ fontSize: 12.5, color: C.muted, marginLeft: 10 }}>Sunday {fmtDate(w.date)}{seedGroup ? " · Led by " + seedGroup.leader : ""}</span>
                    </div>
                    <button onClick={() => setLgDetail(null)} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 18 }}>×</button>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(110px,1fr))", gap: 10, marginBottom: 12 }}>
                    {[["Present", g.present, C.green], ["Absent", g.absent, g.absent > 3 ? C.red : C.muted], ["Attendance", pct + "%", pct >= 75 ? C.green : pct >= 55 ? C.gold : C.red], ["Prayer Requests", g.prayers, C.accent]].map(([l, v, c]) => (
                      <div key={l} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 9, padding: "9px 12px", textAlign: "center" }}>
                        <div style={{ fontSize: 17, fontWeight: 800, color: c }}>{v}</div>
                        <div style={{ fontSize: 11.5, color: C.muted }}>{l}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: C.text, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>Prayer Requests — Week of {fmtDate(w.date)}</div>
                  {g.prayers === 0 && !real.length ? (
                    <div style={{ fontSize: 13, color: C.muted, fontStyle: "italic" }}>No prayer requests logged this Sunday.</div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }}>
                      {[...real, ...sample].map(p => (
                        <div key={p.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px", fontSize: 13, display: "flex", gap: 8, alignItems: "baseline" }}>
                          <PName name={p.requester} style={{ fontWeight: 700, color: C.text, flexShrink: 0 }} />
                          <span style={{ color: C.dim }}>{p.request}</span>
                          {p.sample && <span style={{ marginLeft: "auto", fontSize: 10.5, color: C.muted, fontStyle: "italic", flexShrink: 0 }}>Historical sample</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        );
      })()}

      {/* Active filter chip */}
      {filterStatus !== "All" && (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 13.5, color: C.muted }}>Filtered:</span>
          <span style={{ background: C.accent + "18", color: C.accent, border: `1px solid ${C.accent}44`, borderRadius: 20, padding: "3px 12px", fontSize: 13, fontWeight: 700 }}>{filterStatus}</span>
          <button onClick={() => setFilter("All")} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 18, lineHeight: 1 }}>×</button>
        </div>
      )}

      {/* Department tabs */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {["All", ...depts].map(d => (
          <button key={d} onClick={() => { setFilter("All"); setSearch(d === "All" ? "" : d); }}
            style={{ background: search === d || (d === "All" && !search && filterStatus === "All") ? C.accent : C.card, color: search === d || (d === "All" && !search && filterStatus === "All") ? "#fff" : C.muted, border: `1px solid ${C.border}`, borderRadius: 20, padding: "5px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
            {d}
          </button>
        ))}
      </div>

      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, role, or department…" style={{ ...inputStyle, maxWidth: 440 }} />

      {/* Staff cards — each is fully clickable */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))", gap: 12 }}>
        {filtered.map(s => {
          const col = colorFor(s.dept);
          return (
            <div key={s.id}
              onClick={() => setSelectedId(s.id)}
              style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20, display: "flex", flexDirection: "column", gap: 12, cursor: "pointer", transition: "all 0.15s" }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = col; e.currentTarget.style.boxShadow = `0 4px 16px ${col}22`; e.currentTarget.style.transform = "translateY(-2px)"; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.transform = "none"; }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <div style={{ width: 38, height: 38, borderRadius: "50%", background: col + "18", border: `1.5px solid ${col}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: col, flexShrink: 0 }}>
                    {s.name.split(" ").map(n => n[0]).slice(0, 2).join("")}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, color: C.text, fontSize: 15 }}><PName name={s.name} /></div>
                    <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{s.role}</div>
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Badge label={s.dept} color={col} />
              </div>
              <div style={{ fontSize: 13, color: C.muted }}>{s.email}</div>
              {s.startDate && <div style={{ fontSize: 13, color: C.muted }}>Since {fmtDate(s.startDate)}</div>}
              <div style={{ fontSize: 12, color: C.accent, fontWeight: 700, marginTop: 2 }}>Open HR File →</div>
            </div>
          );
        })}
      </div>

      {/* HR File panel */}
      {selectedMember && (
        <HRFile
          member={selectedMember}
          colorFor={colorFor}
          onClose={() => setSelectedId(null)}
          onSave={updated => { setStaff(s => s.map(x => x.id === updated.id ? updated : x)); }}
          onDelete={id => setStaff(s => s.filter(x => x.id !== id))}
        />
      )}

      {/* Add staff modal */}
      {addModal && (
        <Modal title="Add Staff Member" onClose={() => setAddModal(false)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Inp label="Full Name" value={addForm.name || ""} onChange={e => setAddForm(f => ({ ...f, name: e.target.value }))} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <MultiPick label="Role / Title (pick all that apply)" value={addForm.role} options={["Lead Teaching Pastor", "Elder", "Elder / Pastor", "Life Group Leader", "Volunteer"]} onChange={v => setAddForm(f => ({ ...f, role: v }))} />
              <MultiPick label="Area of Service (pick all that apply)" value={addForm.dept} options={["Staff", "Elder", "Volunteer", "Life Group Leader"]} onChange={v => setAddForm(f => ({ ...f, dept: v }))} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Inp label="Email" type="email" value={addForm.email || ""} onChange={e => setAddForm(f => ({ ...f, email: e.target.value }))} />
              <Inp label="Phone"              value={fmtPhone(addForm.phone || "")} onChange={e => setAddForm(f => ({ ...f, phone: fmtPhone(e.target.value) }))} placeholder="(817) 555-1234" />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Sel label="Status" value={addForm.status || "Active"} onChange={e => setAddForm(f => ({ ...f, status: e.target.value }))}>
                <option>Active</option><option>Inactive</option>
              </Sel>
              <Inp label="Start Date" type="date"   value={addForm.startDate || ""} onChange={e => setAddForm(f => ({ ...f, startDate: e.target.value }))} />
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn outline color={C.muted} onClick={() => setAddModal(false)}>Cancel</Btn>
              <Btn onClick={saveNew}>Add Staff Member</Btn>
            </div>
          </div>
        </Modal>
      )}
      </>}
    </div>
  );
}

// ── PR & Communications ───────────────────────────────────────────────────────
// Sample sent-communication logs
const EMAIL_LOG = [
  { date:"2026-12-03", subject:"This Week at NorthPointe", audience:"All Church (1,240)", sent:1240, open:61, clicks:212 },
  { date:"2026-11-26", subject:"Happy Thanksgiving from NorthPointe", audience:"All Church (1,236)", sent:1236, open:72, clicks:148 },
  { date:"2026-11-19", subject:"This Week at NorthPointe", audience:"All Church (1,231)", sent:1231, open:58, clicks:196 },
  { date:"2026-11-14", subject:"Fall Festival — Final Details", audience:"All Church (1,228)", sent:1228, open:69, clicks:402 },
  { date:"2026-11-10", subject:"Student DNOW Registration Open", audience:"Student Families (214)", sent:214, open:81, clicks:166 },
  { date:"2026-11-05", subject:"Operation Christmas Child — Last Call", audience:"All Church (1,224)", sent:1224, open:64, clicks:287 },
  { date:"2026-10-29", subject:"This Week at NorthPointe", audience:"All Church (1,219)", sent:1219, open:57, clicks:173 },
  { date:"2026-10-22", subject:"Men's Retreat Packing List", audience:"Retreat Registrants (68)", sent:68, open:93, clicks:54 },
  { date:"2026-10-15", subject:"Discerning Truth — Register by Saturday", audience:"All Church (1,214)", sent:1214, open:66, clicks:359 },
  { date:"2026-10-08", subject:"This Week at NorthPointe", audience:"All Church (1,210)", sent:1210, open:59, clicks:181 },
];
const SMS_LOG = [
  { date:"2026-12-01", message:"Kids Christmas Musical rehearsal moved to 6:15 PM Wednesday — Kids Wing.", audience:"Kids Parents (182)", delivered:180 },
  { date:"2026-11-22", message:"Reminder: one combined service this Sunday at 10 AM. No LifeGroups.", audience:"All Church (864)", delivered:858 },
  { date:"2026-11-14", message:"Fall Festival starts at 2 PM — parking in the north lot. See you there!", audience:"All Church (861)", delivered:853 },
  { date:"2026-11-07", message:"Preteen Serve Day drop-off 9:15 AM at the gym. Lunch provided.", audience:"Preteen Parents (96)", delivered:95 },
  { date:"2026-10-23", message:"Men's Retreat: doors open 5:30 PM. Bring your Bible and a jacket.", audience:"Retreat Registrants (68)", delivered:68 },
];

function PRComms({ announcements, setAnnouncements }) {
  const [commTab, setCommTab] = useState("announcements");
  const [annFilter, setAnnFilter] = useState("all"); // all | published | drafts
  const [modal, setModal] = useState(false);
  const emptyForm = { title:"", body:"", category:"General", published:false, date:today(), channels:[] };
  const [form, setForm] = useState(emptyForm);
  const cats = ["General","Event","Outreach","Ministry","Finance","Emergency"];
  const allChannels = ["Bulletin","Website","Social","Email","SMS"];
  const catColor = { General:C.accent, Event:C.gold, Outreach:C.green, Ministry:C.purple, Finance:C.accent2, Emergency:C.red };

  function toggleCh(ch) { setForm(f => ({ ...f, channels: f.channels.includes(ch) ? f.channels.filter(c => c !== ch) : [...f.channels, ch] })); }

  function save() {
    if (!form.title || !form.body) return;
    if (form.id) setAnnouncements(a => a.map(x => x.id === form.id ? form : x));
    else setAnnouncements(a => [...a, { ...form, id: Date.now() }]);
    setModal(false);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div><h1 style={{ fontSize: 23, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>Outreach & Communications</h1><p style={{ color: C.muted, marginTop: 4, fontSize: 14.5 }}>Announcements, email, texts & church messaging</p></div>
        <Btn onClick={() => { setForm(emptyForm); setModal(true); }}>+ New Announcement</Btn>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
        <StatCard icon="📢" label="Announcements" value={announcements.length}                             color={C.accent} onClick={() => { setCommTab("announcements"); setAnnFilter("all"); }} />
        <StatCard icon="✅" label="Published"     value={announcements.filter(a => a.published).length}   color={C.green}  onClick={() => { setCommTab("announcements"); setAnnFilter("published"); }} />
        <StatCard icon="📝" label="Drafts"        value={announcements.filter(a => !a.published).length}  color={C.gold}   onClick={() => { setCommTab("announcements"); setAnnFilter("drafts"); }} />
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {["announcements", "email communications", "text messages"].map(t => (
          <button key={t} onClick={() => setCommTab(t)} style={{ background: commTab === t ? C.accent : C.card, color: commTab === t ? "#fff" : C.muted, border: `1px solid ${commTab === t ? C.accent : C.border}`, borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer", textTransform: "capitalize" }}>{t}</button>
        ))}
      </div>

      {commTab === "email communications" && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, overflow: "hidden" }}>
          <div style={{ padding: "14px 18px", borderBottom: `1px solid ${C.border}` }}><h3 style={{ fontWeight: 800, color: C.text, margin: 0, fontSize: 15 }}>Email Communications (Sample)</h3></div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead><tr style={{ background: C.accent }}>
                {["Sent", "Subject", "Audience", "Delivered", "Open Rate", "Clicks"].map(h => <th key={h} style={{ textAlign: ["Delivered","Open Rate","Clicks"].includes(h) ? "right" : "left", padding: "9px 14px", color: "#fff", fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap" }}>{h}</th>)}
              </tr></thead>
              <tbody>
                {EMAIL_LOG.map((e, i) => (
                  <tr key={i} style={{ background: i % 2 ? C.bg : C.card, borderTop: `1px solid ${C.border}` }}>
                    <td style={{ padding: "8px 14px", whiteSpace: "nowrap", color: C.muted }}>{fmtDate(e.date)}</td>
                    <td style={{ padding: "8px 14px", fontWeight: 600 }}>{e.subject}</td>
                    <td style={{ padding: "8px 14px", color: C.muted, whiteSpace: "nowrap" }}>{e.audience}</td>
                    <td style={{ padding: "8px 14px", textAlign: "right" }}>{e.sent.toLocaleString()}</td>
                    <td style={{ padding: "8px 14px", textAlign: "right", fontWeight: 700, color: e.open >= 65 ? C.green : C.text }}>{e.open}%</td>
                    <td style={{ padding: "8px 14px", textAlign: "right" }}>{e.clicks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {commTab === "text messages" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {SMS_LOG.map((s, i) => (
            <div key={i} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "14px 18px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 6, flexWrap: "wrap" }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: C.accent }}>{s.audience}</span>
                <span style={{ fontSize: 12.5, color: C.muted }}>{fmtDate(s.date)} · {s.delivered} delivered</span>
              </div>
              <div style={{ fontSize: 14, color: C.text, lineHeight: 1.5 }}>{s.message}</div>
            </div>
          ))}
        </div>
      )}

      {commTab === "announcements" && (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {annFilter !== "all" && (
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ background: C.accent + "18", color: C.accent, border: `1px solid ${C.accent}44`, borderRadius: 20, padding: "3px 12px", fontSize: 13, fontWeight: 700, textTransform: "capitalize" }}>{annFilter}</span>
            <button onClick={() => setAnnFilter("all")} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 18, lineHeight: 1 }}>×</button>
          </div>
        )}
        {[...announcements].filter(a => annFilter === "all" || (annFilter === "published" ? a.published : !a.published)).sort((a, b) => b.date.localeCompare(a.date)).map(a => (
          <div key={a.id} style={{ background: C.card, border: `1px solid ${a.published ? C.border : C.gold + "44"}`, borderRadius: 10, padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Badge label={a.category} color={catColor[a.category] || C.accent} />
                <Badge label={a.published ? "Published" : "Draft"} color={a.published ? C.green : C.gold} />
                {a.channels.map(ch => <Badge key={ch} label={ch} color={C.muted} />)}
              </div>
              <span style={{ fontSize: 13, color: C.muted, flexShrink: 0 }}>{fmtDate(a.date)}</span>
            </div>
            <h3 style={{ fontWeight: 600, fontSize: 15, color: C.text, marginBottom: 8 }}>{a.title}</h3>
            <p style={{ fontSize: 14, color: C.dim, lineHeight: 1.6 }}>{a.body}</p>
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <Btn small outline color={C.accent} onClick={() => { setForm(a); setModal(true); }}>Edit</Btn>
              <Btn small outline color={a.published ? C.muted : C.green} onClick={() => setAnnouncements(arr => arr.map(x => x.id === a.id ? { ...x, published: !x.published } : x))}>
                {a.published ? "Unpublish" : "Publish"}
              </Btn>
              <Btn small danger onClick={() => setAnnouncements(arr => arr.filter(x => x.id !== a.id))}>Delete</Btn>
            </div>
          </div>
        ))}
      </div>
      )}

      {modal && (
        <Modal title={form.id ? "Edit Announcement" : "New Announcement"} onClose={() => setModal(false)} width={620}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Inp label="Title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            <Txt label="Body / Message" value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))} style={{ minHeight: 120 }} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Sel label="Category" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                {cats.map(c => <option key={c}>{c}</option>)}
              </Sel>
              <Inp label="Date" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
            </div>
            <Field label="Distribution Channels">
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {allChannels.map(ch => (
                  <button key={ch} onClick={() => toggleCh(ch)} style={{ background: form.channels.includes(ch) ? C.accent : C.bg, color: form.channels.includes(ch) ? "#fff" : C.muted, border: `1px solid ${form.channels.includes(ch) ? C.accent : C.border}`, borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{ch}</button>
                ))}
              </div>
            </Field>
            <label style={{ display: "flex", gap: 10, alignItems: "center", color: C.dim, fontSize: 14, cursor: "pointer" }}>
              <input type="checkbox" checked={form.published} onChange={e => setForm(f => ({ ...f, published: e.target.checked }))} />
              Publish immediately
            </label>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn outline color={C.muted} onClick={() => setModal(false)}>Cancel</Btn>
              <Btn onClick={save}>Save</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── Marketing & Messaging ─────────────────────────────────────────────────────
function Marketing({ campaigns, setCampaigns }) {
  const [modal, setModal] = useState(false);
  const emptyForm = { name:"", type:"Event", status:"Draft", channel:[], reach:0, opens:0, startDate:today(), endDate:today(), description:"" };
  const [form, setForm] = useState(emptyForm);
  const allChannels = ["Email","Social","SMS","Website","Print"];
  const statusColor = { Active:C.green, Draft:C.gold, Completed:C.muted, Planned:C.accent };

  function toggleCh(ch) { setForm(f => ({ ...f, channel: f.channel.includes(ch) ? f.channel.filter(c => c !== ch) : [...f.channel, ch] })); }

  function save() {
    if (!form.name) return;
    if (form.id) setCampaigns(c => c.map(x => x.id === form.id ? form : x));
    else setCampaigns(c => [...c, { ...form, id: Date.now() }]);
    setModal(false);
  }

  const totalReach = campaigns.reduce((s, c) => s + (c.reach || 0), 0);
  const withReach = campaigns.filter(c => c.reach > 0);
  const avgOpen = withReach.length ? Math.round(withReach.reduce((s, c) => s + c.opens, 0) / withReach.length) : 0;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div><h1 style={{ fontSize: 23, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>Messaging</h1><p style={{ color: C.muted, marginTop: 4, fontSize: 14.5 }}>Campaigns, channels & engagement analytics</p></div>
        <Btn onClick={() => { setForm(emptyForm); setModal(true); }}>+ New Campaign</Btn>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
        <StatCard icon="📣" label="Total Campaigns" value={campaigns.length}                                   color={C.pink}   />
        <StatCard icon="✉️" label="Email Subscribers" value={"1,240"} sub="+34 this mo" color={C.accent} />
        <StatCard icon="📱" label="Text List"          value={"864"}   sub="+18 this mo" color={C.green}  />
        <StatCard icon="🌐" label="Site Visits / mo"   value={"5,980"} sub="+12%"        color={C.purple} />
        <StatCard icon="🤳" label="Social Followers"   value={"3,450"} sub="+96 this mo" color={C.gold}   />
        <StatCard icon="👁" label="Total Reach"     value={totalReach.toLocaleString()}                        color={C.accent} />
        <StatCard icon="📧" label="Avg Open Rate"   value={avgOpen + "%"}                                      color={C.gold}   />
      </div>
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20 }}>
        <h3 style={{ fontWeight: 800, color: C.text, marginBottom: 16, fontSize: 15 }}>Channel Engagement — Last 30 Days (Sample)</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {[["Email open rate", 62, C.accent], ["Text read rate", 94, C.green], ["Social engagement", 7, C.gold], ["Website click-through", 31, C.purple], ["Announcement reach (bulletin + screens)", 78, C.pink]].map(([l, pct, col]) => (
            <div key={l}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: C.text }}>{l}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: col }}>{pct}%</span>
              </div>
              <div style={{ background: C.bg, borderRadius: 99, height: 10, overflow: "hidden", border: `1px solid ${C.border}` }}>
                <div style={{ width: pct + "%", height: "100%", background: col, borderRadius: 99 }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <h3 style={{ fontWeight: 800, color: C.text, margin: 0, fontSize: 15 }}>Campaigns</h3>
        {[...campaigns].sort((a, b) => b.startDate.localeCompare(a.startDate)).map(c => (
          <div key={c.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
              <div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                  <Badge label={c.type} color={C.accent2} />
                  <Badge label={c.status} color={statusColor[c.status] || C.muted} />
                  {c.channel.map(ch => <Badge key={ch} label={ch} color={C.muted} />)}
                </div>
                <h3 style={{ fontWeight: 600, fontSize: 15, color: C.text }}>{c.name}</h3>
                <p style={{ fontSize: 13.5, color: C.muted, marginTop: 4 }}>{c.description}</p>
              </div>
              <div style={{ textAlign: "right", minWidth: 90 }}>
                <div style={{ fontSize: 13, color: C.muted }}>{fmtDate(c.startDate)}</div>
                {c.endDate !== c.startDate && <div style={{ fontSize: 13, color: C.muted }}>{fmtDate(c.endDate)}</div>}
              </div>
            </div>
            {c.reach > 0 && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 14 }}>
                {[["Reach", c.reach.toLocaleString()], ["Open Rate", c.opens + "%"], ["Engagement", Math.round(c.opens * 0.4) + "%"]].map(([l, v]) => (
                  <div key={l} style={{ background: C.bg, borderRadius: 10, padding: "10px 14px", textAlign: "center" }}>
                    <div style={{ fontSize: 10, color: C.muted, textTransform: "uppercase", fontWeight: 700 }}>{l}</div>
                    <div style={{ fontSize: 18, fontWeight: 800, color: C.text, marginTop: 4 }}>{v}</div>
                  </div>
                ))}
              </div>
            )}
            <div style={{ display: "flex", gap: 8 }}>
              <Btn small outline color={C.accent} onClick={() => { setForm(c); setModal(true); }}>Edit</Btn>
              {c.status === "Draft" && <Btn small color={C.green} onClick={() => setCampaigns(cs => cs.map(x => x.id === c.id ? { ...x, status:"Active" } : x))}>Launch</Btn>}
              {c.status === "Active" && <Btn small outline color={C.muted} onClick={() => setCampaigns(cs => cs.map(x => x.id === c.id ? { ...x, status:"Completed" } : x))}>Mark Complete</Btn>}
            </div>
          </div>
        ))}
      </div>
      {modal && (
        <Modal title={form.id ? "Edit Campaign" : "New Campaign"} onClose={() => setModal(false)} width={600}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Inp label="Campaign Name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            <Txt label="Description" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Sel label="Type" value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}>
                {["Event","Outreach","Finance","Ministry","General"].map(t => <option key={t}>{t}</option>)}
              </Sel>
              <Sel label="Status" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                {["Draft","Planned","Active","Completed"].map(s => <option key={s}>{s}</option>)}
              </Sel>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <Inp label="Start Date" type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
              <Inp label="End Date"   type="date" value={form.endDate}   onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} />
            </div>
            <Field label="Channels">
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                {allChannels.map(ch => (
                  <button key={ch} onClick={() => toggleCh(ch)} style={{ background: form.channel.includes(ch) ? C.pink : C.bg, color: form.channel.includes(ch) ? "#fff" : C.muted, border: `1px solid ${form.channel.includes(ch) ? C.pink : C.border}`, borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>{ch}</button>
                ))}
              </div>
            </Field>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn outline color={C.muted} onClick={() => setModal(false)}>Cancel</Btn>
              <Btn color={C.pink} onClick={save}>Save Campaign</Btn>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── Person card modal ─────────────────────────────────────────────────────────
function PersonCardModal({ name, lifeGroups, staff, deacons, extras, onSaveExtras, onClose }) {
  const key = name.toLowerCase();
  const extra = extras[key] || {};
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(extra);

  // Merge everything known about this person from every corner of the app
  const norm = s => (s || "").toLowerCase();
  let lgMember = null, lgGroup = null;
  for (const g of lifeGroups) {
    const hit = g.members.find(m => norm(m.name) === key);
    if (hit) { lgMember = hit; lgGroup = g; break; }
  }
  const staffHit  = staff.find(s => norm(s.name) === key || norm(s.name).includes(key));
  const deaconHit = deacons.find(d => norm(d.name) === key);
  let ministryRole = null, ministryArea = null;
  for (const a of MINISTRY_AREAS) {
    const hit = a.people.find(p => norm(p.name) === key);
    if (hit) { ministryRole = hit.role; ministryArea = a.name; break; }
    if (norm(a.leader) === key) { ministryRole = "Leader"; ministryArea = a.name; }
  }
  let studentHit = null, studentArea = null;
  for (const [aid, label] of [["high", "High School"], ["middle", "Middle School"], ["college", "Young Adults"]]) {
    const hit = (MINISTRY_ROSTERS[aid] || []).find(p => norm(p.name) === key);
    if (hit) { studentHit = hit; studentArea = label; break; }
  }
  if (!studentArea) {
    for (const a of MINISTRY_AREAS) {
      if ((a.memberList || []).some(n => norm(typeof n === "object" ? n.name : n) === key)) { studentArea = a.name; break; }
    }
  }
  // Every person at NorthPointe ties to a life group and a deacon. Real roster
  // membership wins; otherwise the family surname maps consistently to a group.
  let famGroup = null;
  if (lgGroup) famGroup = lgGroup.name;
  else {
    const surname = name.trim().split(" ").slice(-1)[0].toLowerCase();
    let h = 0; for (const ch of surname) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const lgNames = Object.keys(GROUP_DEACON);
    famGroup = lgNames[h % lgNames.length];
  }
  const famDeacon = GROUP_DEACON[famGroup] || null;
  const famLeaders = SEED_LIFE_GROUPS.find(g => g.name === famGroup)?.leader || null;
  const att = lgMember ? LG_ATTENDANCE[String(lgMember.id)] : null;

  const cell    = extra.cell    || lgMember?.phone || staffHit?.phone || deaconHit?.phone || studentHit?.phone || "";
  const email   = extra.email   || lgMember?.email || staffHit?.email || deaconHit?.email || studentHit?.email || "";
  const initials = name.split(" ").filter(w => w[0] && w[0] === w[0].toUpperCase()).map(w => w[0]).slice(0, 2).join("") || name.slice(0, 2).toUpperCase();

  function save() { onSaveExtras(key, form); setEditing(false); }

  const Row = ({ label, value }) => (
    <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 8, padding: "7px 0", borderBottom: `1px solid ${C.border}` }}>
      <span style={{ fontSize: 11.5, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.06em", paddingTop: 2 }}>{label}</span>
      <span style={{ fontSize: 14, color: value ? C.text : C.muted, fontStyle: value ? "normal" : "italic" }}>{value || "—"}</span>
    </div>
  );
  const Sect = ({ t }) => <div style={{ fontSize: 12, fontWeight: 700, color: C.text, textTransform: "uppercase", letterSpacing: "0.09em", marginTop: 16, marginBottom: 4 }}>{t}</div>;

  return (
    <div style={{ position: "fixed", inset: 0, background: "#000b", zIndex: 1200, display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "24px 16px", overflowY: "auto" }}
      onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 12, width: "100%", maxWidth: 560, boxShadow: "0 20px 60px rgba(0,0,0,0.20)" }}>
        <div style={{ background: C.accent + "10", borderBottom: `1px solid ${C.accent}33`, borderRadius: "12px 12px 0 0", padding: "18px 22px", display: "flex", gap: 14, alignItems: "center" }}>
          <div style={{ width: 48, height: 48, borderRadius: "50%", background: C.accent + "18", border: `2px solid ${C.accent}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700, color: C.accent, flexShrink: 0 }}>{initials}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 700, color: C.text }}>{name}</div>
            <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
              {staffHit  && <Badge label={staffHit.role} color={C.accent} />}
              {deaconHit && <Badge label={"Deacon · Team " + deaconHit.team + (deaconHit.lead ? " Lead" : "")} color={C.gold} />}
              {lgGroup   && <Badge label={lgGroup.name} color={C.green} />}
              {ministryRole && <Badge label={ministryArea + " · " + ministryRole} color={C.purple} />}
              {studentHit && <Badge label={studentArea} color={C.green} />}
              {!staffHit && !deaconHit && !lgGroup && !ministryRole && !studentHit && <Badge label="Guest / Friend" color={C.muted} />}
            </div>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, fontSize: 20, cursor: "pointer", alignSelf: "flex-start" }}>×</button>
        </div>

        <div style={{ padding: "16px 22px 22px" }}>
          {!editing ? (
            <>
              <Sect t="Contact" />
              <Row label="Cell"  value={fmtPhone(cell)} />
              <Row label="Email" value={email} />
              <Row label="Address" value={extra.address || studentHit?.address} />

              <Sect t="Personal" />
              <Row label="Birthday" value={extra.birthday ? fmtDate(extra.birthday) : (studentHit?.birthday ? fmtDate(studentHit.birthday) : "")} />
              <Row label="Spouse"   value={extra.spouse} />
              <Row label="Children" value={extra.children} />
              <Row label="Anniversary" value={extra.anniversary ? fmtDate(extra.anniversary) : ""} />
              {studentHit?.grade && <Row label={studentArea === "Young Adults" ? "School / Work" : "School / Grade"} value={studentHit.grade} />}
              {studentHit?.parents && <Row label="Parents" value={studentHit.parents} />}


              <Sect t="Church" />
              <Row label="Life Group Leader" value={famLeaders ? <PName name={famLeaders} style={{ fontWeight: 600, color: C.text }} /> : famGroup} />
              <Row label="Deacon" value={famDeacon ? <PName name={famDeacon} style={{ fontWeight: 600, color: C.text }} /> : ""} />
              <Row label="Joined Church" value={extra.joinedChurch ? fmtDate(extra.joinedChurch) : (staffHit ? "Staff since " + fmtDate(staffHit.startDate) : "")} />
              {lgMember && <Row label="Joined LifeGroup" value={fmtDate(lgMember.joined)} />}
              {att && <Row label="LG Attendance" value={att.pct + "% · " + (att.consecAbsent > 0 ? att.consecAbsent + " wk absent streak" : "current")} />}
              {lgMember?.lastContact && <Row label="Last Contact" value={fmtDate(lgMember.lastContact)} />}
              {deaconHit && <Row label="Deacon Team" value={"Team " + deaconHit.team + (deaconHit.lead ? " — Lead" : "") + (deaconHit.note ? " · " + deaconHit.note : "")} />}

              {extra.notes && (<><Sect t="Notes" /><div style={{ fontSize: 13.5, color: C.text, background: C.bg, borderRadius: 8, padding: "10px 14px", lineHeight: 1.6 }}>{extra.notes}</div></>)}

              <div style={{ display: "flex", gap: 8, marginTop: 18, justifyContent: "flex-end", flexWrap: "wrap" }}>
                {cell  && <a href={"sms:" + cell} style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text, borderRadius: 8, padding: "7px 14px", textDecoration: "none", fontSize: 13, fontWeight: 600 }}>💬 Text</a>}
                {cell  && <a href={"tel:" + cell} style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text, borderRadius: 8, padding: "7px 14px", textDecoration: "none", fontSize: 13, fontWeight: 600 }}>📞 Call</a>}
                {email && <a href={"mailto:" + email} style={{ background: C.bg, border: `1px solid ${C.border}`, color: C.text, borderRadius: 8, padding: "7px 14px", textDecoration: "none", fontSize: 13, fontWeight: 600 }}>✉ Email</a>}
                <Btn small onClick={() => { setForm(extra); setEditing(true); }}>Edit Details</Btn>
              </div>
            </>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 8 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <Inp label="Cell"  value={fmtPhone(form.cell  || cell)}  onChange={e => setForm(f => ({ ...f, cell:  fmtPhone(e.target.value) }))} placeholder="(817) 555-1234" />
                <Inp label="Email" value={form.email || email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
              <Inp label="Address" value={form.address || ""} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <Inp label="Birthday"    type="date" value={form.birthday    || ""} onChange={e => setForm(f => ({ ...f, birthday:    e.target.value }))} />
                <Inp label="Anniversary" type="date" value={form.anniversary || ""} onChange={e => setForm(f => ({ ...f, anniversary: e.target.value }))} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                <Inp label="Spouse"   value={form.spouse   || ""} onChange={e => setForm(f => ({ ...f, spouse:   e.target.value }))} />
                <Inp label="Children" value={form.children || ""} onChange={e => setForm(f => ({ ...f, children: e.target.value }))} />
              </div>
              <Inp label="Joined Church" type="date" value={form.joinedChurch || ""} onChange={e => setForm(f => ({ ...f, joinedChurch: e.target.value }))} />
              <Txt label="Notes" value={form.notes || ""} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="What makes them who they are — story, gifts, needs, how they came to the church…" />
              <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
                <Btn outline color={C.muted} small onClick={() => setEditing(false)}>Cancel</Btn>
                <Btn small onClick={save}>Save</Btn>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Weekly deacon care updates sent by the pastor (sample)
const PASTOR_UPDATES = [
  { date: "2026-12-06", from: "Landon Dees", note: "Deacons — strong week of care. Please keep the Ragland family front and center as Joyce's biopsy results come this week. Team 3, John Love is coordinating meals.", items: ["Joyce Ragland (Love LG) — biopsy results expected this week; meals scheduled M/W/F", "Kathy Aylwin (Russell LG) — shoulder rehab going well; cards appreciated", "Linda Pemberton (Keaton LG) — knee replacement 1/5; pre-op visit needed from Team 1", "Praise: Cole Bennett (Jennings LG) — one month into the new job and thriving"] },
  { date: "2026-11-29", from: "Landon Dees", note: "Thank you to every team for Thanksgiving-week check-ins — 31 families contacted. A few carry-overs below need another touch before Christmas.", items: ["Meredith Ostler (Dickinson LG) — first Christmas since losing her mom; Team 3 visit planned", "Toby Neuman (Snow LG) — traveling through the holidays; pray for family connection", "Hastings family (Keaton LG) — Doug's father settling into memory care in Cleburne", "Benevolence: two families assisted this month; follow-up visits assigned"] },
  { date: "2026-11-22", from: "Landon Dees", note: "Shorter list this week with the holiday. Please confirm your team's Christmas care assignments by Dec 1.", items: ["Mercer 60th anniversary (Barnes LG) Dec 12 — Team 2 arranging the reception", "Cody & Erin Marsh (Saathoff LG) — baby due in March; meal train starts February", "Brett Colvin (Smith LG) — unspoken request; continued prayer"] },
  { date: "2026-11-15", from: "Landon Dees", note: "Deacon teams, our widows list has grown to 14 — please review your assignments and make one contact each before Thanksgiving.", items: ["Widow check-ins: all four teams, one contact per widow by 11/25", "Kathy Aylwin (Russell LG) — surgery 11/18; Team 4 covering rides to rehab", "New family: the Vandivers visited three weeks running — Team 1 welcome visit"] },
  { date: "2026-11-08", from: "Landon Dees", note: "Grateful for how Team 2 carried the Barnes group this week. Child dedication families below may be new to care — introduce yourselves.", items: ["Six child-dedication families — each team takes one or two introductions", "Hank Mercer (Barnes LG) — recovering from a fall, no fractures; praise", "Blood drive follow-up: 41 donors; thank-you notes going out"] },
  { date: "2026-11-01", from: "Landon Dees", note: "Baptism Sunday! Four baptized — deacons, connect each one to a life group this month.", items: ["4 baptisms — life group placement within 30 days (names in your team folders)", "Operation Christmas Child — collection runs through 11/23", "Fall Back reminder went out; no pastoral items carried over this week"] },
  { date: "2026-10-25", from: "Landon Dees", note: "Churchwide prayer morning was powerful — 240 in the sanctuary. Carry these requests into your weekly contacts.", items: ["Churchwide prayer follow-ups distributed to team leads", "Men's retreat decisions: 9 men took next steps — deacon follow-up assigned", "Dunaway family — job loss; benevolence review Tuesday"] },
  { date: "2026-10-18", from: "Landon Dees", note: "Good engagement at Discerning Truth. A few guests asked for follow-up conversations — leads, check your lists.", items: ["5 guest follow-ups from Discerning Truth — Team 3 and Team 4", "Scarbrough family — Mike's mother on hospice in Abilene; pray and check in", "Preteen serve day permission forms due — remind your families"] },
];

// ── Full prayer requests page (opened from the dashboard) ───────────────────
function PrayerPage({ prayerRequests, lifeGroups, goBack }) {
  const active = prayerRequests.filter(p => p.status === "Active" || p.status === "Ongoing");
  const sorted = [...prayerRequests].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div>
        <button onClick={goBack} style={{ background: "none", border: "none", color: C.muted, fontSize: 13, fontWeight: 600, cursor: "pointer", padding: 0, marginBottom: 8 }}>← Back to Dashboard</button>
        <h1 style={{ fontSize: 23, fontWeight: 700, color: C.text, letterSpacing: "-0.01em" }}>Prayer Requests</h1>
        <p style={{ color: C.muted, marginTop: 4, fontSize: 14.5 }}>Every request church-wide, with the pastor's weekly deacon care updates</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
        <StatCard icon="🙏" label="Total Requests"   value={prayerRequests.length} color={C.text} />
        <StatCard icon="⏳" label="Active & Ongoing" value={active.length}          color={C.accent} />
        <StatCard icon="📝" label="Updates"          value={prayerRequests.filter(p => p.status === "Update").length} color={C.gold} />
      </div>

      <div className="np-2col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, alignItems: "start" }}>
        {/* All requests */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 18 }}>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text, marginBottom: 12 }}>All Requests ({sorted.length})</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 620, overflowY: "auto" }}>
            {sorted.map(p => (
              <div key={p.id} style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 9, padding: "10px 14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                  <span style={{ fontSize: 13.5, fontWeight: 700, color: C.text }}>{p.private ? "Anonymous" : <PName name={p.requester} />}</span>
                  <span style={{ fontSize: 12, color: C.muted }}>{fmtDate(p.date)}</span>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
                  {p.group && <Badge label={p.group} color={C.accent} />}
                  {p.group && GROUP_DEACON[p.group] && <Badge label={"Deacon: " + GROUP_DEACON[p.group]} color={C.gold} />}
                </div>
                <div style={{ fontSize: 13, color: C.dim, lineHeight: 1.5 }}>{p.request}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Weekly deacon care updates */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: 18 }}>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text, marginBottom: 2 }}>Deacon Care Updates — Week by Week</div>
          <div style={{ fontSize: 12.5, color: C.muted, marginBottom: 12 }}>Sent by the pastor to all deacon teams each Sunday</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, maxHeight: 620, overflowY: "auto" }}>
            {PASTOR_UPDATES.map(u => (
              <div key={u.date} style={{ background: C.bg, border: `1px solid ${C.accent}33`, borderRadius: 10, padding: "12px 16px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: C.accent }}>Week of {fmtDate(u.date)}</span>
                  <span style={{ fontSize: 12, color: C.muted }}>from <PName name={u.from} style={{ fontWeight: 600 }} /></span>
                </div>
                <div style={{ fontSize: 13, color: C.text, lineHeight: 1.55, marginBottom: 8 }}>{u.note}</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {u.items.map((it, i) => (
                    <div key={i} style={{ display: "flex", gap: 8, fontSize: 12.5, color: C.dim, lineHeight: 1.5 }}>
                      <span style={{ color: C.accent, flexShrink: 0 }}>•</span><span>{it}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Sidebar nav ───────────────────────────────────────────────────────────────
const TABS = [
  { id:"dashboard", label:"Dashboard",      icon:"🏠" },
  { id:"hr",        label:"Pastors, Elders & Staff",  icon:"👔" },
  { id:"admin",     label:"Calendar & Events", icon:"📅" },
  { id:"family",     label:"Family Ministries", icon:"⛪" },
  { id:"lifegroups", label:"Life Groups",       icon:"👥" },
  { id:"deacons",    label:"Deacons",           icon:"🤝" },
  { id:"finance",   label:"Finance",        icon:"💰" },
  { id:"pr",        label:"Outreach & Comms", icon:"📢" },
  { id:"marketing", label:"Messaging",        icon:"📣" },
];

// A person belongs on the Pastors & Elders tab if their area of service is Elder,
// or (when no area is set) their own title is pastor/elder — being an *assistant to*
// a pastor does not count. Everyone else is Staff; every person is on exactly one tab.
const isElderPerson = p => {
  if (p.dept) return /elder/i.test(p.dept);
  const role = p.role || "";
  return /pastor|elder/i.test(role) && !/assistant|asst/i.test(role);
};

// ── Root ──────────────────────────────────────────────────────────────────────
// ── Access control (demo-grade: gates the UI; real security needs a server) ──
const ACCOUNTS = [
  { id: "rex",              pw: "Demo26!",      name: "Rex Russell",         role: "leadership" },
  { id: "landon.dees",      pw: "Shepherd26!",  name: "Landon Dees",         role: "leadership" },
  { id: "jeremy.dooley",    pw: "Shepherd26!",  name: "Jeremy Dooley",       role: "leadership" },
  { id: "drew.smith",       pw: "Shepherd26!",  name: "Dr. Drew Smith",      role: "leadership" },
  { id: "travis.dickinson", pw: "Shepherd26!",  name: "Dr. Travis Dickinson", role: "leadership" },
  { id: "andy.jennings",    pw: "Shepherd26!",  name: "Dr. Andy Jennings",   role: "leadership" },
  { id: "paul.keaton",      pw: "Shepherd26!",  name: "Paul Keaton",         role: "leadership" },
  { id: "staff",            pw: "NorthPointe26", name: "Church Staff",       role: "staff" },
  { id: "member",           pw: "northpointe",   name: "Member Access",      role: "member" },
];
const LEADERSHIP_ONLY_TABS = ["finance"];

function LoginScreen({ onLogin }) {
  const [uid, setUid] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");

  function submit() {
    const acct = ACCOUNTS.find(a => a.id === uid.trim().toLowerCase() && a.pw === pw);
    if (!acct) { setErr("Invalid ID or password."); return; }
    onLogin({ id: acct.id, name: acct.name, role: acct.role });
  }

  return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontFamily: "'Inter','Segoe UI',system-ui,sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 400 }}>
        <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: "32px 30px", boxShadow: "0 10px 40px rgba(15,23,42,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", marginBottom: 6 }}>
            <svg width="34" height="34" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill={C.accent} /><path d="M16 6 L21.5 22 L16 18.5 L10.5 22 Z" fill="#ffffff" /></svg>
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, color: C.accent }}>NorthPointe</div>
              <div style={{ fontSize: 9.5, fontWeight: 600, color: C.muted, letterSpacing: "0.28em", textTransform: "uppercase" }}>Church</div>
            </div>
          </div>
          <div style={{ textAlign: "center", fontSize: 13.5, color: C.muted, marginBottom: 22 }}>Sign in to continue</div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <Inp label="ID" value={uid} onChange={e => { setUid(e.target.value); setErr(""); }} placeholder="your.id" />
            <Field label="Password">
              <input type="password" value={pw} onChange={e => { setPw(e.target.value); setErr(""); }} onKeyDown={e => e.key === "Enter" && submit()} style={inputStyle} placeholder="••••••••" />
            </Field>
            {err && <div style={{ fontSize: 13, color: C.red, fontWeight: 600 }}>{err}</div>}
            <Btn onClick={submit} style={{ width: "100%", textAlign: "center" }}>Sign In</Btn>
          </div>

          <div style={{ marginTop: 20, background: C.bg, border: `1px dashed ${C.border}`, borderRadius: 10, padding: "12px 14px" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Demo Logins</div>
            <div style={{ fontSize: 12.5, color: C.dim, lineHeight: 1.7 }}>
              Demo (full access): <b>rex</b> / <b>Demo26!</b><br />
              Pastors & elders: <b>landon.dees</b> / <b>Shepherd26!</b><br />
              Staff: <b>staff</b> / <b>NorthPointe26</b> · Members: <b>member</b> / <b>northpointe</b>
            </div>
          </div>
        </div>
        <div style={{ textAlign: "center", fontSize: 11.5, color: C.muted, marginTop: 14 }}>Leadership logins unlock Finance, payroll & giving records.</div>
      </div>
    </div>
  );
}

export default function NorthPointeApp() {
  const [authUser,      setAuthUser]      = useStored("cos2-auth", null);
  const isLeadership = authUser?.role === "leadership";
  const visibleTabs = TABS.filter(t => isLeadership || !LEADERSHIP_ONLY_TABS.includes(t.id));
  const [storedTab,     setTab]           = useStored("cos2-tab",           "dashboard");
  const HIDDEN_ROUTES = ["prayerpage"];
  const tab = (visibleTabs.some(t => t.id === storedTab) || HIDDEN_ROUTES.includes(storedTab)) ? storedTab : "dashboard"; // migrate away from removed/blocked tab ids
  const [staff,         setStaff]         = useStored("cos2-staff-v3",      SEED_STAFF);
  const [ministries,    setMinistries]    = useStored("cos2-ministries",    SEED_MINISTRIES);
  const [lifeGroups,    setLifeGroups]    = useStored("cos2-lifegroups-v8", SEED_LIFE_GROUPS);
  const [transactions,  setTransactions]  = useStored("cos2-transactions-v2", SEED_TRANSACTIONS);
  const [campaigns,     setCampaigns]     = useStored("cos2-campaigns",     SEED_CAMPAIGNS);
  const [announcements, setAnnouncements] = useStored("cos2-announcements", SEED_ANNOUNCEMENTS);
  const [prayerRequests,setPrayerRequests]= useStored("cos2-prayer-v4",     SEED_PRAYER);
  const [events,        setEvents]        = useStored("cos2-events-v15",   SEED_EVENTS);
  const [open,          setOpen]          = useState(true);
  const [personName,    setPersonName]    = useState(null);
  // Roster guarantee, every load: each person from the official roster always
  // exists, with their official role/area intact (any extra roles the user added
  // are kept, appended). Contact info and notes are never touched. Duplicates by
  // name are merged. People added by hand that aren't in the roster are kept.
  useEffect(() => {
    setStaff(list => {
      const norm = s => (s || "").trim().toLowerCase();
      const RENAMES = { "landon winc": "Landon Wink" };
      list = list.map(p => RENAMES[norm(p.name)] ? { ...p, name: RENAMES[norm(p.name)] } : p);
      // Merge duplicates by name, first occurrence wins field-by-field
      const byName = new Map();
      const extras = [];
      for (const p of list) {
        const k = norm(p.name);
        if (!k) continue;
        if (byName.has(k)) {
          const prev = byName.get(k);
          byName.set(k, { ...p, ...Object.fromEntries(Object.entries(prev).filter(([, v]) => v !== "" && v != null)) });
        } else byName.set(k, p);
      }
      const next = [];
      for (const seed of SEED_STAFF) {
        const k = norm(seed.name);
        const stored = byName.get(k);
        if (stored) {
          // Official role/area win; user-added roles not in the official title are appended
          const extraRoles = (stored.role || "").split(",").map(s => s.trim()).filter(r => r && !seed.role.includes(r) && !r.includes("Pastor") && r !== "Elder");
          next.push({ ...stored, name: seed.name, role: seed.role + (extraRoles.length ? ", " + extraRoles.join(", ") : ""), dept: seed.dept });
          byName.delete(k);
        } else {
          next.push({ ...seed });
        }
      }
      // Keep any hand-added people not in the official roster
      for (const p of byName.values()) next.push(p);
      const changed = JSON.stringify(next) !== JSON.stringify(list);
      return changed ? next : list;
    });
  }, []);
  const [peopleExtras,  setPeopleExtras]  = useStored("cos2-people", {});
  const [deaconsDir]                      = useStored("cos2-deacons-v2", SEED_DEACONS);

  // Every tab change starts the new page at the top
  const mainRef = useRef(null);
  useEffect(() => { mainRef.current?.scrollTo?.(0, 0); window.scrollTo(0, 0); }, [tab]);

  if (!authUser) return <LoginScreen onLogin={setAuthUser} />;

  return (
    <PersonCtx.Provider value={setPersonName}>
    <div className="np-shell" style={{ display: "flex", minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "'Inter','Segoe UI',system-ui,sans-serif" }}>
      {personName && (
        <PersonCardModal name={personName} lifeGroups={lifeGroups} staff={staff} deacons={deaconsDir}
          extras={peopleExtras} onSaveExtras={(k, v) => setPeopleExtras(p => ({ ...p, [k]: v }))}
          onClose={() => setPersonName(null)} />
      )}
      <aside className="np-sidebar" style={{ width: open ? 240 : 64, background: C.surface, borderRight: `1px solid ${C.border}`, display: "flex", flexDirection: "column", transition: "width .22s", flexShrink: 0, position: "sticky", top: 0, height: "100vh", overflowY: "auto", overflowX: "hidden" }}>
        <div className="np-brand" style={{ padding: "16px 14px", borderBottom: `1px solid ${C.border}`, minHeight: 58, display: "flex", alignItems: "center", gap: 10 }}>
          <svg width="30" height="30" viewBox="0 0 32 32" style={{ flexShrink: 0 }}>
            <rect width="32" height="32" rx="7" fill={C.accent} />
            <path d="M16 6 L21.5 22 L16 18.5 L10.5 22 Z" fill="#ffffff" />
          </svg>
          {open && (
            <div style={{ lineHeight: 1.15 }}>
              <div style={{ fontSize: 16.5, fontWeight: 800, color: C.accent, letterSpacing: "-0.01em" }}>NorthPointe</div>
              <div style={{ fontSize: 9.5, fontWeight: 600, color: C.muted, letterSpacing: "0.28em", textTransform: "uppercase" }}>Church</div>
            </div>
          )}
        </div>
        <nav className="np-nav" style={{ flex: 1, padding: "12px 8px" }}>
          {visibleTabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{ display: "flex", alignItems: "center", gap: 11, width: "100%", padding: "8px 11px", marginBottom: 2, borderRadius: 7, border: "none", cursor: "pointer", background: tab === t.id ? C.accent + "12" : "transparent", color: tab === t.id ? C.accent : C.dim, fontWeight: tab === t.id ? 600 : 500, fontSize: 14.5, textAlign: "left" }}>
              <span style={{ flexShrink: 0, display: "flex" }}><Icon glyph={t.icon} size={19} /></span>
              {open && <span style={{ whiteSpace: "nowrap", overflow: "hidden" }}>{t.label}</span>}
            </button>
          ))}
        </nav>
        <div style={{ padding: "10px 12px", borderTop: `1px solid ${C.border}` }}>
          {open && <div style={{ fontSize: 12, color: C.muted, marginBottom: 6 }}>Signed in as <b style={{ color: C.text }}>{authUser.name}</b>{isLeadership ? " · Leadership" : ""}</div>}
          <button onClick={() => setAuthUser(null)} style={{ width: "100%", background: "none", border: `1px solid ${C.border}`, borderRadius: 8, padding: "6px 10px", fontSize: 12.5, color: C.muted, cursor: "pointer" }}>{open ? "Sign Out" : "⎋"}</button>
        </div>
        <button className="np-collapse" onClick={() => setOpen(o => !o)} style={{ margin: "10px 8px", padding: "8px 11px", background: C.card, border: `1px solid ${C.border}`, borderRadius: 8, color: C.muted, cursor: "pointer", fontSize: 12, display: "flex", alignItems: "center", justifyContent: open ? "flex-end" : "center" }}>
          {open ? "◀" : "▶"}
        </button>
      </aside>
      <main ref={mainRef} className="np-main" style={{ flex: 1, padding: "28px 32px", overflowY: "auto", minWidth: 0 }}>
        {tab === "dashboard" && <Dashboard staff={staff} ministries={ministries} transactions={transactions} events={events} campaigns={campaigns} prayerRequests={prayerRequests} lifeGroups={lifeGroups} setTab={setTab} showFinance={isLeadership} />}
        {tab === "admin"     && <Administrative events={events} setEvents={setEvents} />}
        {tab === "lifegroups" && <LifeGroupsPage lifeGroups={lifeGroups} prayerRequests={prayerRequests} setPrayerRequests={setPrayerRequests} />}
        {tab === "family"     && <FamilyMinistries />}
        {tab === "deacons"    && <Deacons />}
        {tab === "prayerpage" && <PrayerPage prayerRequests={prayerRequests} lifeGroups={lifeGroups} goBack={() => setTab("dashboard")} />}
        {tab === "finance"   && isLeadership && <Finance transactions={transactions} setTransactions={setTransactions} />}
        {tab === "hr"        && <HR staff={staff} setStaff={setStaff} me={authUser} prayerRequests={prayerRequests} title="Pastors, Elders & Staff" subtitle="Click any person to open their file" />}
        {tab === "pr"        && <PRComms announcements={announcements} setAnnouncements={setAnnouncements} />}
        {tab === "marketing" && <Marketing campaigns={campaigns} setCampaigns={setCampaigns} />}
      </main>
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; background: ${C.bg}; }
        input[type=date]::-webkit-calendar-picker-indicator { filter: invert(1); }
        input, select, textarea { color-scheme: dark; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: ${C.bg}; }
        ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 99px; }
        button:hover { opacity: .88; }
        .pname:hover { text-decoration: underline; text-underline-offset: 3px; }

        /* ── Mobile ── */
        @media (max-width: 768px) {
          .np-shell { flex-direction: column !important; }
          .np-sidebar {
            position: static !important; width: 100% !important; height: auto !important;
            flex-direction: column !important; border-right: none !important;
            border-bottom: 1px solid ${C.border}; overflow: visible !important;
          }
          .np-brand { min-height: 0 !important; padding: 12px 14px 8px !important; border-bottom: none !important; justify-content: center; }
          .np-nav {
            display: flex !important; flex-direction: row !important; gap: 4px;
            padding: 0 10px 10px !important; overflow-x: auto !important;
            -webkit-overflow-scrolling: touch; scrollbar-width: none;
          }
          .np-nav::-webkit-scrollbar { display: none; }
          .np-nav button {
            width: auto !important; flex: 0 0 auto; margin-bottom: 0 !important;
            white-space: nowrap; padding: 8px 12px !important; font-size: 13.5px !important;
          }
          .np-nav button span { display: inline !important; }
          .np-collapse { display: none !important; }
          .np-main { padding: 16px 12px !important; }
          .np-2col { grid-template-columns: 1fr !important; }
          .np-5col { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
          h1 { font-size: 20px !important; }
          input, select, textarea, button { font-size: 16px; } /* stops iOS zoom-on-focus */
        }
      `}</style>
    </div>
    </PersonCtx.Provider>
  );
}
