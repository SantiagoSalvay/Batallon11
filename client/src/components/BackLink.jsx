import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';

export default function BackLink({ children, onDark = false, ...props }) {
  return (
    <Link
      {...props}
      className={`group inline-flex min-h-12 items-center gap-2 text-sm font-semibold transition-colors ${
        onDark ? 'text-white/85 hover:text-white' : 'text-slate-700 hover:text-petrol-900'
      }`}
    >
      <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" aria-hidden="true" />
      {children}
    </Link>
  );
}
