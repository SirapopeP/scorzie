'use client';

import { useEffect, useId, useState } from 'react';
import QRCode from 'qrcode';
import Modal from '@/components/Modal';
import { useI18n } from '@/components/I18nProvider';
import { copyText, getAppShareUrl } from '@/lib/copy-text';

export default function ShareDialog({ onClose }: { onClose: () => void }) {
  const { dict } = useI18n();
  const titleId = useId();
  const [shareUrl] = useState(() => getAppShareUrl());
  const [qrSvg, setQrSvg] = useState('');
  const [copied, setCopied] = useState(false);
  const [canNativeShare] = useState(
    () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (!shareUrl) return;

    let cancelled = false;
    void QRCode.toString(shareUrl, {
      type: 'svg',
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#111111', light: '#FFFFFF' },
    }).then((svg) => {
      if (!cancelled) setQrSvg(svg);
    });

    return () => {
      cancelled = true;
    };
  }, [shareUrl]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    setError('');
    try {
      await copyText(shareUrl);
      setCopied(true);
    } catch {
      setError(dict.share.copyFailed);
    }
  };

  const handleNativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({
        title: dict.common.appName,
        text: dict.share.shareMessage,
        url: shareUrl,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(dict.share.shareFailed);
    }
  };

  return (
    <Modal labelledBy={titleId} maxWidth="420px">
      <div className="modal-header">
        <h2 id={titleId}>{dict.share.title}</h2>
        <p className="text-muted" style={{ margin: '0.4rem 0 0' }}>
          {dict.share.subtitle}
        </p>
      </div>
      <div className="modal-body share-dialog-body">
        <div className="share-qr-card" aria-label={dict.share.qrAria}>
          {qrSvg ? (
            <div className="share-qr-svg" dangerouslySetInnerHTML={{ __html: qrSvg }} />
          ) : (
            <div className="share-qr-placeholder">{dict.common.loading}</div>
          )}
        </div>
        <p className="share-url">{shareUrl || dict.share.urlFallback}</p>
        {canNativeShare && (
          <button type="button" className="btn btn-secondary" onClick={() => void handleNativeShare()}>
            {dict.share.shareViaApp}
          </button>
        )}
        {error && <div className="error-banner">{error}</div>}
      </div>
      <div className="modal-footer share-dialog-footer">
        <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={onClose}>
          {dict.common.cancel}
        </button>
        <button type="button" className="btn btn-primary" style={{ flex: 2 }} onClick={() => void handleCopy()}>
          {copied ? dict.share.copied : dict.share.copyLink}
        </button>
      </div>
    </Modal>
  );
}
