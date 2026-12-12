export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M18 2L32 9.5V26.5L18 34L4 26.5V9.5L18 2Z"
          fill="#0F172A"
          stroke="#6366F1"
          strokeWidth="2"
        />
        <path
          d="M11 16.5C11 14.567 12.567 13 14.5 13H21.5C23.433 13 25 14.567 25 16.5V19.8C25 21.3 23.6 22.3 22.2 21.7L20.1 20.8C19.6 20.6 19.1 20.5 18.5 20.5H17.5C16.9 20.5 16.4 20.6 15.9 20.8L13.8 21.7C12.4 22.3 11 21.3 11 19.8V16.5Z"
          fill="#1E293B"
          stroke="#38BDF8"
          strokeWidth="1.6"
        />
        <path d="M14.5 15.5V18.5M13 17H16" stroke="#F8FAFC" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="21" cy="16.2" r="1" fill="#F59E0B" />
        <circle cx="22.8" cy="17.8" r="1" fill="#34D399" />
      </svg>
      <span className="font-display text-lg font-bold tracking-tight text-white">
        SUMAN <span className="text-indigo-400">ZONE</span>
      </span>
    </span>
  );
}
