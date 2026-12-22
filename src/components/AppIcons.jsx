/* eslint-disable react/prop-types */

export function AppIcon({ name, className = "w-5 h-5" }) {
  const props = {
    className,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.75",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };

  switch (name) {
    case "clock":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case "grid":
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "star":
      return (
        <svg {...props}>
          <polygon points="12 2.5 14.95 8.48 21.5 9.43 16.75 14.06 17.87 20.59 12 17.5 6.13 20.59 7.25 14.06 2.5 9.43 9.05 8.48 12 2.5" />
        </svg>
      );
    case "traffic":
      return (
        <svg {...props}>
          <rect x="7" y="2.5" width="10" height="19" rx="4" />
          <circle cx="12" cy="7.5" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="12" cy="16.5" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );
    case "debounce":
      return (
        <svg {...props}>
          <path d="M3 12h3l2-5 4 10 2-5h7" />
        </svg>
      );
    case "scroll":
      return (
        <svg {...props}>
          <path d="M12 4v12" />
          <path d="m7 12 5 5 5-5" />
          <path d="M5 20h14" />
        </svg>
      );
    case "accordion":
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="4" rx="1" />
          <rect x="3" y="10" width="18" height="10" rx="1" />
          <path d="M7 14h6" />
          <path d="M7 17h10" />
        </svg>
      );
    case "motion":
      return (
        <svg {...props}>
          <rect x="4" y="4" width="16" height="16" rx="2" strokeDasharray="3 3" />
          <rect x="4" y="4" width="6" height="6" rx="1" fill="currentColor" />
        </svg>
      );
    case "chess":
      return (
        <svg {...props}>
          <path d="M7 20h10" />
          <path d="M8 20v-2l2-3-2-2 1-3-1-2 3-3 3 1 3 4-2 2-3-1-1 3 3 3v3" />
          <circle cx="12.5" cy="7.5" r="0.7" fill="currentColor" stroke="none" />
        </svg>
      );
    case "mine":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="5" />
          <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
        </svg>
      );
    case "copy":
      return (
        <svg {...props}>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      );
    case "comments":
      return (
        <svg {...props}>
          <path d="M21 11.5a7.5 7.5 0 0 1-8 7.46L7 21l1.2-3.6A7.5 7.5 0 1 1 21 11.5Z" />
          <path d="M9 11h6" />
          <path d="M9 14h3.5" />
        </svg>
      );
    case "type":
      return (
        <svg {...props}>
          <path d="M4 7V5h16v2" />
          <path d="M12 5v14" />
          <path d="M9 19h6" />
        </svg>
      );
    case "pages":
      return (
        <svg {...props}>
          <rect x="3" y="5" width="5" height="14" rx="1" />
          <rect x="9.5" y="5" width="5" height="14" rx="1" />
          <rect x="16" y="5" width="5" height="14" rx="1" />
        </svg>
      );
    case "server":
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="6" rx="1.5" />
          <rect x="3" y="14" width="18" height="6" rx="1.5" />
          <circle cx="7" cy="7" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="7" cy="17" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case "progress":
      return (
        <svg {...props}>
          <rect x="2.5" y="8.5" width="19" height="7" rx="3.5" />
          <rect x="5" y="11" width="9" height="2" rx="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "slider":
      return (
        <svg {...props}>
          <path d="M4 12h16" />
          <circle cx="10" cy="12" r="3" fill="currentColor" />
        </svg>
      );
    case "tictactoe":
      return (
        <svg {...props}>
          <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
        </svg>
      );
    case "search":
      return (
        <svg {...props}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );
    case "folder":
      return (
        <svg {...props}>
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
  }
}

export function ArrowRightIcon({ className = "w-4 h-4" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export function ArrowLeftIcon({ className = "w-4 h-4" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </svg>
  );
}

export function ClearIcon({ className = "w-4 h-4" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

export function ReactLogoIcon({ className = "w-5 h-5" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
      <ellipse cx="12" cy="12" rx="10" ry="4.2" />
      <ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(120 12 12)" />
    </svg>
  );
}
