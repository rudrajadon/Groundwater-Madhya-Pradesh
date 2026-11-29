import Link from "next/link";
import { useRouter } from "next/router";

interface AppNavProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  /** "full" shows text labels; "compact" shows icons only (used on small screens). */
  variant?: "full" | "compact";
  className?: string;
}

const MapIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" />
    <path d="M9 4v14M15 6v14" />
  </svg>
);

const InfoIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </svg>
);

const ArrowIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 17 17 7M8 7h9v9" />
  </svg>
);

const SunIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

const MoonIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
  </svg>
);

/**
 * Inline navigation that replaces the old floating "Settings" dropdown:
 * Map / About links, a link back to the portfolio, and a light/dark switch.
 */
export default function AppNav({ darkMode, onToggleDarkMode, variant = "full", className = "" }: AppNavProps) {
  const router = useRouter();
  const path = router.pathname;
  const compact = variant === "compact";
  const cls = `app-nav ${compact ? "compact" : ""} ${darkMode ? "dark" : ""} ${className}`;

  return (
    <nav className={cls} aria-label="Site">
      {compact ? (
        // Small screens: one round button to the other page, next to the theme switch
        path === "/about" ? (
          <Link href="/" className="app-nav-theme" title="Map" aria-label="Map">
            <MapIcon />
          </Link>
        ) : (
          <Link href="/about" className="app-nav-theme" title="About" aria-label="About">
            <InfoIcon />
          </Link>
        )
      ) : (
        <div className="app-nav-links">
          <Link href="/" className={`app-nav-link ${path === "/" ? "active" : ""}`} title="Map">
            <MapIcon />
            <span>Map</span>
          </Link>
          <Link href="/about" className={`app-nav-link ${path === "/about" ? "active" : ""}`} title="About">
            <InfoIcon />
            <span>About</span>
          </Link>
          <a href="https://rudrajadon.in/" className="app-nav-link" title="rudrajadon.in">
            <span>Portfolio</span>
            <ArrowIcon />
          </a>
        </div>
      )}
      <button
        type="button"
        className="app-nav-theme"
        onClick={onToggleDarkMode}
        aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
        title={darkMode ? "Light mode" : "Dark mode"}
      >
        {darkMode ? <SunIcon /> : <MoonIcon />}
      </button>
    </nav>
  );
}
