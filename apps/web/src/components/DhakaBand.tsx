/** A thin woven band inspired by Dhaka cloth: diamonds and triangles in maroon, marigold, copper and cream. */
export function DhakaBand({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden className={`block h-3 w-full ${className}`} preserveAspectRatio="none">
      <defs>
        <pattern id="dhaka" width="24" height="12" patternUnits="userSpaceOnUse">
          <rect width="24" height="12" fill="#55141f" />
          <path d="M0 6 6 0l6 6-6 6z" fill="#f2a11f" />
          <path d="M12 6l6-6 6 6-6 6z" fill="#c7743e" />
          <path d="M3 6l3-3 3 3-3 3z" fill="#3b0d16" />
          <path d="M15 6l3-3 3 3-3 3z" fill="#f4e4c8" />
          <circle cx="12" cy="6" r="1.2" fill="#f4e4c8" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#dhaka)" />
    </svg>
  );
}
