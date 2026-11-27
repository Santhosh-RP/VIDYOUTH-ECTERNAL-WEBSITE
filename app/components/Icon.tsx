import type React from "react";

// ──────────────────────────────────────────────────────────────────────────
// ICONS — single source, keyed by name (stroke SVGs unless noted)
// ──────────────────────────────────────────────────────────────────────────
export default function Icon({
  name,
  className,
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const p = {
    className,
    style,
    viewBox: "0 0 24 24",
    fill: "none" as const,
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const fillP = {
    className,
    style,
    viewBox: "0 0 24 24",
    fill: "currentColor",
    "aria-hidden": true,
  };
  switch (name) {
    // hero features
    case "curriculum":
      return (
        <svg {...p}><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2V5z" /><path d="M8 7h7M8 11h7" /></svg>
      );
    case "labs":
      return (
        <svg {...p}><path d="M9 3v6l-5 8a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-5-8V3" /><path d="M8 3h8M8 13h8" /></svg>
      );
    case "mentorship":
      return (
        <svg {...p}><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5" /><path d="M16 5.5a3 3 0 0 1 0 5.5M21 20c0-2.5-1.4-4.2-3.5-4.8" /></svg>
      );
    case "placement":
      return (
        <svg {...p}><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M9 13l2 2 4-4" /></svg>
      );
    // mission/vision/founder
    case "mission":
      return (
        <svg {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" /></svg>
      );
    case "vision":
      return (
        <svg {...p}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
      );
    case "founder":
      return (
        <svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6" /></svg>
      );
    case "quote":
      return (
        <svg {...fillP}><path d="M7 7H4.5A1.5 1.5 0 0 0 3 8.5V13a2 2 0 0 0 2 2h1.5A1.5 1.5 0 0 0 8 13.5V8a1 1 0 0 0-1-1zm11 0h-2.5A1.5 1.5 0 0 0 14 8.5V13a2 2 0 0 0 2 2h1.5a1.5 1.5 0 0 0 1.5-1.5V8a1 1 0 0 0-1-1z" /></svg>
      );
    // programs
    case "vlsi":
      return (
        <svg {...p}><rect x="7" y="7" width="10" height="10" rx="1.5" /><path d="M10 7V4M14 7V4M10 20v-3M14 20v-3M7 10H4M7 14H4M20 10h-3M20 14h-3" /></svg>
      );
    case "embedded":
      return (
        <svg {...p}><rect x="5" y="6" width="14" height="12" rx="1.5" /><rect x="9" y="10" width="6" height="4" rx="0.5" /><path d="M8 6V3M12 6V3M16 6V3M8 18v3M12 18v3M16 18v3" /></svg>
      );
    case "physical":
      return (
        <svg {...p}><rect x="4" y="4" width="7" height="7" rx="1" /><rect x="13" y="4" width="7" height="7" rx="1" /><rect x="4" y="13" width="7" height="7" rx="1" /><rect x="13" y="13" width="7" height="7" rx="1" /></svg>
      );
    // ism 2.0
    case "ecosystem":
      return (
        <svg {...p}><circle cx="12" cy="12" r="3" /><circle cx="12" cy="4" r="1.6" /><circle cx="5" cy="18" r="1.6" /><circle cx="19" cy="18" r="1.6" /><path d="M12 9V6M10 14l-3.5 2.5M14 14l3.5 2.5" /></svg>
      );
    case "equipment":
      return (
        <svg {...p}><path d="M14 6l4 4-8 8-4 1 1-4 8-8z" /><path d="M4 20h6" /></svg>
      );
    case "rnd":
      return (
        <svg {...p}><path d="M9 3v6l-4 7a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-4-7V3" /><path d="M9 3h6" /><circle cx="12" cy="16" r="1" fill="currentColor" stroke="none" /></svg>
      );
    case "pipeline":
      return (
        <svg {...p}><path d="M12 3 2 8l10 5 10-5-10-5z" /><path d="M6 10.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-5.5" /></svg>
      );
    case "exports":
      return (
        <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.5 3.5 6 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-6-3.5-9s1-6.5 3.5-9z" /></svg>
      );
    // trust stats
    case "users":
      return (
        <svg {...p}><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-5 6-5s6 1.7 6 5" /><path d="M16 5.5a3 3 0 0 1 0 5.5M21 20c0-2.5-1.4-4.2-3.5-4.8" /></svg>
      );
    case "handshake":
      return (
        <svg {...p}><path d="M8 12l3 3 3-3" /><path d="M3 8l5-3 4 3 4-3 5 3-5 8-4-3-4 3-5-8z" /></svg>
      );
    case "chart":
      return (
        <svg {...p}><path d="M3 20h18" /><path d="M6 20V10M11 20V5M16 20v-8M21 20v-4" /></svg>
      );
    case "mentor":
      return (
        <svg {...p}><circle cx="12" cy="7" r="3.5" /><path d="M5 21c0-4 3-6 7-6s7 2 7 6" /><path d="M12 2.5l1 1.6 1.8.3-1.3 1.3.3 1.8-1.8-.9-1.8.9.3-1.8L8.2 4.4l1.8-.3 1-1.6z" /></svg>
      );
    // contact
    case "phone":
      return (
        <svg {...p}><path d="M4 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L18 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 6a2 2 0 0 1 0-2z" /></svg>
      );
    case "mail":
      return (
        <svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M4 7l8 6 8-6" /></svg>
      );
    case "globe":
      return (
        <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.5 3.5 6 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-6-3.5-9s1-6.5 3.5-9z" /></svg>
      );
    case "pin":
      return (
        <svg {...p}><path d="M12 21s-7-5.7-7-11a7 7 0 0 1 14 0c0 5.3-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
      );
    // ui
    case "arrow":
      return (
        <svg {...p}><path d="M4 12h15" /><path d="M13 6l6 6-6 6" /></svg>
      );
    case "check":
      return (
        <svg {...p}><path d="M4 12l5 5L20 6" /></svg>
      );
    case "plus":
      return (
        <svg {...p}><path d="M12 5v14M5 12h14" /></svg>
      );
    // socials (filled)
    case "linkedin":
      return (
        <svg {...fillP}><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" /></svg>
      );
    case "instagram":
      return (
        <svg {...p}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>
      );
    case "youtube":
      return (
        <svg {...fillP}><path d="M23 12s0-3.6-.46-5.3a2.6 2.6 0 0 0-1.83-1.85C18.9 4.4 12 4.4 12 4.4s-6.9 0-8.71.45A2.6 2.6 0 0 0 1.46 6.7C1 8.4 1 12 1 12s0 3.6.46 5.3a2.6 2.6 0 0 0 1.83 1.85C5.1 19.6 12 19.6 12 19.6s6.9 0 8.71-.45a2.6 2.6 0 0 0 1.83-1.85C23 15.6 23 12 23 12zM9.75 15.5v-7l6 3.5-6 3.5z" /></svg>
      );
    case "twitter":
      return (
        <svg {...fillP}><path d="M18.9 2H22l-7.1 8.1L23 22h-6.6l-5.2-6.8L5.3 22H2.2l7.6-8.7L1.5 2h6.8l4.7 6.2L18.9 2zm-1.2 18h1.8L7.4 3.9H5.5L17.7 20z" /></svg>
      );
    case "facebook":
      return (
        <svg {...fillP}><path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.2c-1.2 0-1.6.8-1.6 1.5V12h2.7l-.4 2.9h-2.3v7A10 10 0 0 0 22 12z" /></svg>
      );
    default:
      return null;
  }
}
