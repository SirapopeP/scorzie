'use client';

import { useEffect, type ReactNode } from 'react';

export default function Modal({
  labelledBy,
  maxWidth = '500px',
  children,
}: {
  labelledBy: string;
  maxWidth?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
      <div className="modal-content animate-fade-in" style={{ maxWidth }}>
        {children}
      </div>
    </div>
  );
}
