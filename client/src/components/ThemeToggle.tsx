import { useEffect, useState } from "react";
import "../theme.css";

type Theme = "light" | "dark";

/** index.html sets data-theme before first paint; this reads it back. */
const currentTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  const next: Theme = theme === "light" ? "dark" : "light";

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function toggle() {
    setTheme(next);
    try {
      localStorage.setItem("studybuddy-theme", next);
    } catch {
      // Storage can be blocked; the theme still applies for this visit.
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={theme === "dark"}
      aria-label="Dark mode"
      title={`Switch to ${next} mode`}
      className={`theme-switch ${className}`}
      onClick={toggle}
    >
      <span className="theme-switch-knob" aria-hidden="true" />
      <span className="theme-switch-icon" aria-hidden="true">☀️</span>
      <span className="theme-switch-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20">
          {/* crescent moon */}
          <path d="M14 3a8 8 0 1 0 7 11.5A7 7 0 0 1 14 3z" fill="#fbbf24" />
          {/* clouds: upper right and lower left */}
          <path d="M16 10a2 2 0 0 1 .5-3.9 2.8 2.8 0 0 1 5.2.6A1.7 1.7 0 0 1 21.5 10z" fill="#cbd5e1" />
          <path d="M3.5 21a2.5 2.5 0 0 1 .4-5 3.6 3.6 0 0 1 6.8.4A2.3 2.3 0 0 1 10.5 21z" fill="#e2e8f0" stroke="#64748b" strokeWidth="0.8" />
        </svg>
      </span>
    </button>
  );
}
