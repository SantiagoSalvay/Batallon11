import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';

export default function BackLink({ children, ...props }) {
  return (
    <Link
      {...props}
      className="group inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-petrol-900"
    >
      <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" aria-hidden="true" />
      {children}
    </Link>
  );
}
