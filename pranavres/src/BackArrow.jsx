import { Link } from 'react-router-dom';

export default function BackArrow({ to, label }) {
  return (
    <Link className="back-arrow" to={to} aria-label={label}>
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M12 8H4m0 0 3-3M4 8l3 3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" strokeLinejoin="miter" />
      </svg>
    </Link>
  );
}
