import Link from 'next/link';
import { FileCheck2 } from 'lucide-react';

export function Brand({ small = false }) {
  return (
    <Link
      className={small ? 'brand brand-small' : 'brand'}
      href="/"
      aria-label="BriefResolve home"
    >
      <span className="brand-icon">
        <FileCheck2 size={21} strokeWidth={2.15} />
      </span>
      {!small && (
        <span>
          Brief<span className="brand-blue">Resolve</span>
        </span>
      )}
    </Link>
  );
}
