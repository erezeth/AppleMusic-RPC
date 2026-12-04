import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

// Signature brand emblem matching src-tauri/icons/icon.svg
export function KyoMark({ className = "h-8 w-8", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 512 512" fill="none" aria-hidden="true" className={className} {...props}>
      <rect width="512" height="512" rx="112" fill="#090b0f" stroke="rgba(255,255,255,0.14)" strokeWidth="14" />
      <path
        d="M82 297 L148 297 L196 159 L263 353 L314 224 L371 297"
        stroke="#ff6178"
        strokeWidth="50"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="412" cy="297" r="38" fill="#f4f4f5" />
    </svg>
  );
}

// Repeating structural identity motif: flat signal -> transient spike -> terminal dot
export function SignalMotif({ className = "h-5 w-28", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 140 28" fill="none" aria-hidden="true" className={className} {...props}>
      <path
        d="M2 16 H52 L64 4 L78 24 L90 10 L99 16 H124"
        stroke="var(--accent)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="132" cy="16" r="4" fill="currentColor" />
    </svg>
  );
}

export function SunIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className} {...props}>
      <circle cx="12" cy="12" r="4.25" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2.5V5M12 19v2.5M4.5 12H2M22 12h-2.5M5.8 5.8l1.8 1.8M16.4 16.4l1.8 1.8M18.2 5.8l-1.8 1.8M7.6 16.4l-1.8 1.8"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MoonIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className} {...props}>
      <path
        d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MenuIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M4 7h16M4 12h16M4 17h11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function CloseIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function GitHubIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className} {...props}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.475 2 2 6.588 2 12.253c0 4.532 2.862 8.374 6.838 9.73.5.095.687-.222.687-.492 0-.243-.013-1.05-.013-1.91-2.782.618-3.369-1.215-3.369-1.215-.454-1.184-1.11-1.498-1.11-1.498-.908-.637.069-.624.069-.624 1.004.072 1.532 1.057 1.532 1.057.892 1.568 2.341 1.115 2.91.853.091-.664.35-1.115.636-1.372-2.22-.259-4.555-1.14-4.555-5.068 0-1.12.39-2.035 1.029-2.752-.103-.26-.446-1.302.098-2.714 0 0 .84-.276 2.75 1.051A9.36 9.36 0 0 1 12 6.844c.85.004 1.705.118 2.504.346 1.909-1.327 2.747-1.051 2.747-1.051.546 1.412.203 2.454.1 2.714.64.717 1.028 1.632 1.028 2.752 0 3.938-2.339 4.805-4.566 5.059.359.318.678.946.678 1.906 0 1.376-.012 2.485-.012 2.823 0 .273.184.592.692.491C19.14 20.623 22 16.783 22 12.253 22 6.588 17.523 2 12 2Z"
      />
    </svg>
  );
}

export function WindowsIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className} {...props}>
      <path d="M3 4.6 10.9 3.5v7.6H3V4.6Zm8.9-1.2L21 2v9.1h-9.1V3.4ZM3 12.2h7.9v7.6L3 18.7v-6.5Zm8.9 0H21V21l-9.1-1.3v-7.5Z" />
    </svg>
  );
}

export function PlayIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className} {...props}>
      <path d="M7 5.2v13.6c0 .8.88 1.28 1.56.85l10.6-6.8a1 1 0 0 0 0-1.7L8.56 4.35A1 1 0 0 0 7 5.2Z" />
    </svg>
  );
}

export function PauseIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className} {...props}>
      <rect x="6" y="4.5" width="4.5" height="15" rx="1.2" />
      <rect x="13.5" y="4.5" width="4.5" height="15" rx="1.2" />
    </svg>
  );
}

export function CopyIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className} {...props}>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="2" />
      <path
        d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}

export function CheckIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className} {...props}>
      <path
        d="M5 12.5 9.8 17.3 19.5 7.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PlusMinusIcon({ open, className = "h-4 w-4" }: { open?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      {!open && <path d="M12 5v14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
    </svg>
  );
}
