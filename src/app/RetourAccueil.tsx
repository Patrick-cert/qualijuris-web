'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function RetourAccueil() {
  const pathname = usePathname();

  if (pathname === '/') {
    return null;
  }

  return (
    <div
      style={{
        padding: '12px 28px 0',
        backgroundColor: '#f4f7fa',
      }}
    >
      <Link
        href="/"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '8px 14px',
          borderRadius: '6px',
          backgroundColor: '#123b66',
          color: '#ffffff',
          textDecoration: 'none',
          fontSize: '13px',
          fontWeight: 700,
        }}
      >
        ← Retour à l’accueil
      </Link>
    </div>
  );
}