'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import type { DollDefinition } from '@/lib/claw/dolls';
import type { ClawCollectionModel } from '@/lib/claw/types';

const DollPreviewCanvas = dynamic(() => import('./DollPreviewCanvas'), {
  ssr: false,
  loading: () => <div className="minigame-preview-fallback" />,
});

export default function LazyDollPreview({
  collection,
  doll,
  silhouette = false,
  interactive = false,
  autoRotate = true,
}: {
  collection: ClawCollectionModel;
  doll: DollDefinition;
  silhouette?: boolean;
  interactive?: boolean;
  autoRotate?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(Boolean(entry?.isIntersecting));
      },
      { rootMargin: '120px', threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="minigame-doll-preview-3d">
      {visible ? (
        <DollPreviewCanvas
          collection={collection}
          doll={doll}
          silhouette={silhouette}
          interactive={interactive}
          autoRotate={autoRotate}
        />
      ) : (
        <div className="minigame-preview-fallback" />
      )}
    </div>
  );
}
