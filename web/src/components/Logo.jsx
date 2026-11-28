export default function Logo({ className = '' }) {
  return (
    <div className={`to-logo ${className}`}>
      <svg
        width="36"
        height="36"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle
          cx="18"
          cy="18"
          r="15"
          stroke="#0F2942"
          strokeWidth="2.2"
          fill="#F8FAFC"
        />
        <ellipse
          cx="18"
          cy="18"
          rx="7.5"
          ry="15"
          stroke="#0F2942"
          strokeWidth="1.6"
        />
        <line
          x1="3.5"
          y1="18"
          x2="32.5"
          y2="18"
          stroke="#0F2942"
          strokeWidth="1.6"
        />
        <rect x="19" y="7" width="13" height="15" rx="3" fill="#0D9488" />
        <path
          d="M22.5 14.5L24.8 16.8L29 12.2"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="to-logo-text">
        Task<span>Orbit</span>
      </span>
    </div>
  );
}