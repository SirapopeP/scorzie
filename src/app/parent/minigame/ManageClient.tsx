'use client';

import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import {
  archiveClawCabinet,
  archiveDollCollection,
  createClawCabinet,
  forceReleaseClawCabinet,
  renameDollCollection,
  saveDollCollectionFit,
  updateClawCabinet,
} from '@/lib/claw-admin-actions';
import type { DollCollider } from '@/lib/claw/collider';
import {
  DOLL_SIZE_SCALE_MAX,
  DOLL_SIZE_SCALE_MIN,
  nextQuarterTurn,
  type DollFit,
} from '@/lib/claw/fit';
import {
  CABINET_ACCENT_SWATCHES,
  CABINET_BODY_SWATCHES,
  DEFAULT_CABINET_ACCENT_COLOR,
  DEFAULT_CABINET_BODY_COLOR,
} from '@/lib/claw/theme';
import type { AdminCabinetRow, AdminCollectionRow } from '@/lib/claw/types';
import LazyDollPreview from '@/components/minigame/preview/LazyDollPreview';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';

const LocalModelPreview = dynamic(() => import('@/components/minigame/preview/LocalModelPreview'), {
  ssr: false,
  loading: () => <div className="minigame-preview-fallback" />,
});

const CollectionFitPreview = dynamic(() => import('@/components/minigame/preview/CollectionFitPreview'), {
  ssr: false,
  loading: () => <div className="minigame-preview-fallback" />,
});

type ManageState = {
  collections: AdminCollectionRow[];
  cabinets: AdminCabinetRow[];
};

const DEFAULT_FIT: DollFit = { sizeScale: 1, rotX: 0, rotY: 0, rotZ: 0 };

export default function ManageClient({ initial }: { initial: ManageState }) {
  const { dict, locale, getErrorMessage } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const collections = initial.collections;
  const cabinets = initial.cabinets;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [nameEn, setNameEn] = useState('');
  const [nameTh, setNameTh] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewExt, setPreviewExt] = useState<'glb' | 'fbx'>('glb');
  const [collider, setCollider] = useState<DollCollider | null>(null);
  const [importFit, setImportFit] = useState<DollFit>(DEFAULT_FIT);
  const [cabinetNameEn, setCabinetNameEn] = useState('');
  const [cabinetNameTh, setCabinetNameTh] = useState('');
  const [cabinetCollectionId, setCabinetCollectionId] = useState(initial.collections[0]?.id ?? '');
  const [cabinetCost, setCabinetCost] = useState(10);
  const [cabinetOpen, setCabinetOpen] = useState(true);
  const [cabinetOrder, setCabinetOrder] = useState(0);
  const [cabinetBody, setCabinetBody] = useState(DEFAULT_CABINET_BODY_COLOR);
  const [cabinetAccent, setCabinetAccent] = useState(DEFAULT_CABINET_ACCENT_COLOR);

  const collectionOptions = useMemo(() => collections, [collections]);

  function onFileChange(next: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setCollider(null);
    setImportFit(DEFAULT_FIT);
    if (!next) {
      setPreviewUrl(null);
      return;
    }
    const ext = next.name.toLowerCase().endsWith('.fbx') ? 'fbx' : 'glb';
    setPreviewExt(ext);
    setPreviewUrl(URL.createObjectURL(next));
  }

  async function submitUpload(collectionId?: string) {
    if (!file) {
      setError(dict.errors.modelFileRequired);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.set('file', file);
      form.set('nameEn', nameEn);
      form.set('nameTh', nameTh);
      form.set('sizeScale', String(importFit.sizeScale));
      form.set('rotX', String(importFit.rotX));
      form.set('rotY', String(importFit.rotY));
      form.set('rotZ', String(importFit.rotZ));
      if (collectionId) form.set('collectionId', collectionId);
      if (collider) form.set('collider', JSON.stringify(collider));
      const response = await fetch('/api/parent/minigame/collections', {
        method: 'POST',
        body: form,
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Something went wrong');
      }
      refreshAfterMutation();
      window.location.reload();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
      refreshAfterMutation();
      window.location.reload();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="minigame-manage-page">
      <div className="minigame-toolbar">
        <div>
          <h1>{dict.minigame.manageTitle}</h1>
          <p className="text-muted">{dict.minigame.manageSubtitle}</p>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      <section className="glass-panel minigame-manage-section">
        <h2>{dict.minigame.importCollection}</h2>
        <p className="text-muted">{dict.minigame.importHint}</p>
        <div className="minigame-manage-grid">
          <label>
            {dict.minigame.nameEn}
            <input value={nameEn} onChange={(event) => setNameEn(event.target.value)} />
          </label>
          <label>
            {dict.minigame.nameTh}
            <input value={nameTh} onChange={(event) => setNameTh(event.target.value)} />
          </label>
          <label>
            {dict.minigame.modelFile}
            <input
              type="file"
              accept=".glb,.fbx,model/gltf-binary"
              onChange={(event) => onFileChange(event.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        {previewUrl ? (
          <div className="minigame-admin-preview" data-testid="admin-model-preview">
            <LocalModelPreview url={previewUrl} ext={previewExt} fit={importFit} onCollider={setCollider} />
            <FitControls fit={importFit} onChange={setImportFit} />
            <p className="text-muted">{dict.minigame.fitPreviewHint}</p>
          </div>
        ) : null}
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void submitUpload()}>
          {busy ? dict.common.saving : dict.minigame.saveCollection}
        </button>
      </section>

      <section className="glass-panel minigame-manage-section">
        <h2>{dict.minigame.collectionsHeading}</h2>
        <div className="minigame-collection-grid">
          {collections.map((collection) => {
            const name = locale === 'th' ? collection.nameTh : collection.nameEn;
            return (
              <article key={collection.id} className="glass-panel minigame-collection-card">
                <LazyDollPreview collection={collection.collection} doll={collection.previewDoll} autoRotate={false} />
                <h3>{name}</h3>
                <p className="text-muted">
                  {collection.variantCount} · {collection.catchCount} {dict.minigame.catchesLabel}
                </p>
                <RenameForm
                  collection={collection}
                  disabled={busy}
                  onSave={(nextEn, nextTh) =>
                    run(() => renameDollCollection(collection.id, nextEn, nextTh))
                  }
                />
                {collection.modelKind !== 'BUILTIN_TEDDY' ? (
                  <CollectionFitEditor
                    collection={collection}
                    disabled={busy}
                    onSave={(fit) => run(() => saveDollCollectionFit(collection.id, fit))}
                    onReplaceFile={onFileChange}
                    onReplace={() => void submitUpload(collection.id)}
                    onArchive={() => run(() => archiveDollCollection(collection.id))}
                  />
                ) : (
                  <p className="text-muted">{dict.minigame.builtinTeddyHint}</p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="glass-panel minigame-manage-section">
        <h2>{dict.minigame.createCabinet}</h2>
        <p className="text-muted">{dict.minigame.editApplyHint}</p>
        <div className="minigame-manage-grid">
          <label>
            {dict.minigame.nameEn}
            <input value={cabinetNameEn} onChange={(event) => setCabinetNameEn(event.target.value)} />
          </label>
          <label>
            {dict.minigame.nameTh}
            <input value={cabinetNameTh} onChange={(event) => setCabinetNameTh(event.target.value)} />
          </label>
          <label>
            {dict.minigame.collectionField}
            <select
              value={cabinetCollectionId}
              onChange={(event) => setCabinetCollectionId(event.target.value)}
            >
              {collectionOptions.map((collection) => (
                <option key={collection.id} value={collection.id}>
                  {locale === 'th' ? collection.nameTh : collection.nameEn}
                </option>
              ))}
            </select>
          </label>
          <label>
            {dict.minigame.playCostField}
            <input
              type="number"
              min={1}
              value={cabinetCost}
              onChange={(event) => setCabinetCost(Number(event.target.value))}
            />
          </label>
          <label>
            {dict.minigame.displayOrder}
            <input
              type="number"
              value={cabinetOrder}
              onChange={(event) => setCabinetOrder(Number(event.target.value))}
            />
          </label>
          <label className="minigame-checkbox">
            <input
              type="checkbox"
              checked={cabinetOpen}
              onChange={(event) => setCabinetOpen(event.target.checked)}
            />
            {dict.minigame.openCabinet}
          </label>
        </div>
        <ColorFields
          bodyColor={cabinetBody}
          accentColor={cabinetAccent}
          onBody={setCabinetBody}
          onAccent={setCabinetAccent}
        />
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={() =>
            run(() =>
              createClawCabinet({
                nameEn: cabinetNameEn,
                nameTh: cabinetNameTh,
                collectionId: cabinetCollectionId,
                playCost: cabinetCost,
                isOpen: cabinetOpen,
                displayOrder: cabinetOrder,
                bodyColor: cabinetBody,
                accentColor: cabinetAccent,
              }),
            )
          }
        >
          {dict.minigame.createCabinet}
        </button>
      </section>

      <section className="glass-panel minigame-manage-section">
        <h2>{dict.minigame.cabinetsHeading}</h2>
        <div className="minigame-cabinet-admin-list">
          {cabinets.map((cabinet) => (
            <CabinetEditor
              key={cabinet.id}
              cabinet={cabinet}
              collections={collectionOptions}
              disabled={busy}
              locale={locale}
              onSave={(input) => run(() => updateClawCabinet(cabinet.id, input))}
              onArchive={() => run(() => archiveClawCabinet(cabinet.id))}
              onForceRelease={() => run(() => forceReleaseClawCabinet(cabinet.id))}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function FitControls({ fit, onChange }: { fit: DollFit; onChange: (fit: DollFit) => void }) {
  const { dict, t } = useI18n();
  return (
    <div className="minigame-fit-controls">
      <label>
        {t(dict.minigame.sizeScaleLabel, { percent: Math.round(fit.sizeScale * 100) })}
        <input
          type="range"
          min={DOLL_SIZE_SCALE_MIN}
          max={DOLL_SIZE_SCALE_MAX}
          step={0.05}
          value={fit.sizeScale}
          onChange={(event) => onChange({ ...fit, sizeScale: Number(event.target.value) })}
        />
      </label>
      <div className="minigame-fit-row">
        <span>{dict.minigame.rotateFront}</span>
        <button type="button" className="btn btn-outline" onClick={() => onChange({ ...fit, rotY: nextQuarterTurn(fit.rotY, -90) })}>
          {dict.minigame.rotateLeft}
        </button>
        <button type="button" className="btn btn-outline" onClick={() => onChange({ ...fit, rotY: nextQuarterTurn(fit.rotY, 90) })}>
          {dict.minigame.rotateRight}
        </button>
      </div>
      <div className="minigame-fit-row">
        <span>{dict.minigame.fixLyingDown}</span>
        <button type="button" className="btn btn-outline" onClick={() => onChange({ ...fit, rotX: nextQuarterTurn(fit.rotX, 90) })}>
          {dict.minigame.rotateX}
        </button>
        <button type="button" className="btn btn-outline" onClick={() => onChange({ ...fit, rotZ: nextQuarterTurn(fit.rotZ, 90) })}>
          {dict.minigame.rotateZ}
        </button>
      </div>
    </div>
  );
}

function CollectionFitEditor({
  collection,
  disabled,
  onSave,
  onReplaceFile,
  onReplace,
  onArchive,
}: {
  collection: AdminCollectionRow;
  disabled: boolean;
  onSave: (fit: DollFit) => void;
  onReplaceFile: (file: File | null) => void;
  onReplace: () => void;
  onArchive: () => void;
}) {
  const { dict } = useI18n();
  const [fit, setFit] = useState<DollFit>(collection.fit);
  return (
    <>
      <div className="minigame-admin-preview" data-testid={`fit-preview-${collection.id}`}>
        <CollectionFitPreview collection={collection.collection} doll={collection.previewDoll} fit={fit} />
      </div>
      <FitControls fit={fit} onChange={setFit} />
      <p className="text-muted">{dict.minigame.fitPreviewHint}</p>
      <button type="button" className="btn btn-primary" disabled={disabled} onClick={() => onSave(fit)}>
        {dict.minigame.saveFit}
      </button>
      <label className="minigame-replace-label">
        {dict.minigame.replaceModel}
        <input
          type="file"
          accept=".glb,.fbx,model/gltf-binary"
          onChange={(event) => onReplaceFile(event.target.files?.[0] ?? null)}
        />
      </label>
      <button type="button" className="btn btn-outline" disabled={disabled} onClick={onReplace}>
        {dict.minigame.replaceModel}
      </button>
      <button type="button" className="btn btn-outline" disabled={disabled} onClick={onArchive}>
        {dict.minigame.archiveCollection}
      </button>
    </>
  );
}

function ColorFields({
  bodyColor,
  accentColor,
  onBody,
  onAccent,
}: {
  bodyColor: string;
  accentColor: string;
  onBody: (value: string) => void;
  onAccent: (value: string) => void;
}) {
  const { dict } = useI18n();
  return (
    <div className="minigame-color-fields">
      <div>
        <p>{dict.minigame.bodyColor}</p>
        <div className="minigame-swatches">
          {CABINET_BODY_SWATCHES.map((color) => (
            <button
              key={color}
              type="button"
              className={`minigame-swatch${bodyColor === color ? ' is-selected' : ''}`}
              style={{ background: color }}
              aria-label={color}
              onClick={() => onBody(color)}
            />
          ))}
          <input type="color" value={bodyColor} onChange={(event) => onBody(event.target.value)} />
        </div>
      </div>
      <div>
        <p>{dict.minigame.accentColor}</p>
        <div className="minigame-swatches">
          {CABINET_ACCENT_SWATCHES.map((color) => (
            <button
              key={color}
              type="button"
              className={`minigame-swatch${accentColor === color ? ' is-selected' : ''}`}
              style={{ background: color }}
              aria-label={color}
              onClick={() => onAccent(color)}
            />
          ))}
          <input type="color" value={accentColor} onChange={(event) => onAccent(event.target.value)} />
        </div>
      </div>
    </div>
  );
}

function RenameForm({
  collection,
  disabled,
  onSave,
}: {
  collection: AdminCollectionRow;
  disabled: boolean;
  onSave: (nameEn: string, nameTh: string) => void;
}) {
  const { dict } = useI18n();
  const [nameEn, setNameEn] = useState(collection.nameEn);
  const [nameTh, setNameTh] = useState(collection.nameTh);
  return (
    <div className="minigame-manage-grid">
      <input value={nameEn} onChange={(event) => setNameEn(event.target.value)} />
      <input value={nameTh} onChange={(event) => setNameTh(event.target.value)} />
      <button type="button" className="btn btn-outline" disabled={disabled} onClick={() => onSave(nameEn, nameTh)}>
        {dict.common.save}
      </button>
    </div>
  );
}

function CabinetEditor({
  cabinet,
  collections,
  disabled,
  locale,
  onSave,
  onArchive,
  onForceRelease,
}: {
  cabinet: AdminCabinetRow;
  collections: AdminCollectionRow[];
  disabled: boolean;
  locale: 'th' | 'en';
  onSave: (input: {
    nameEn: string;
    nameTh: string;
    collectionId: string;
    playCost: number;
    isOpen: boolean;
    displayOrder?: number;
    bodyColor?: string;
    accentColor?: string;
  }) => void;
  onArchive: () => void;
  onForceRelease: () => void;
}) {
  const { dict, t } = useI18n();
  const [nameEn, setNameEn] = useState(cabinet.nameEn);
  const [nameTh, setNameTh] = useState(cabinet.nameTh);
  const [collectionId, setCollectionId] = useState(cabinet.collectionId);
  const [playCost, setPlayCost] = useState(cabinet.playCost);
  const [isOpen, setIsOpen] = useState(cabinet.isOpen);
  const [displayOrder, setDisplayOrder] = useState(cabinet.displayOrder);
  const [bodyColor, setBodyColor] = useState(cabinet.bodyColor);
  const [accentColor, setAccentColor] = useState(cabinet.accentColor);

  return (
    <article
      className="glass-panel minigame-cabinet-admin-card"
      style={{ borderColor: bodyColor, boxShadow: `inset 0 0 0 3px ${accentColor}` }}
    >
      <h3>{locale === 'th' ? cabinet.nameTh : cabinet.nameEn}</h3>
      <p className="text-muted">
        {t(dict.minigame.dollsLeft, { count: cabinet.remainingCount })} · {cabinet.playCount}{' '}
        {dict.minigame.playsLabel}
      </p>
      {cabinet.occupiedByName ? (
        <p data-testid={`admin-cabinet-busy-${cabinet.id}`}>
          {t(dict.minigame.playingBy, { name: cabinet.occupiedByName })}
        </p>
      ) : null}
      <div className="minigame-manage-grid">
        <input value={nameEn} onChange={(event) => setNameEn(event.target.value)} />
        <input value={nameTh} onChange={(event) => setNameTh(event.target.value)} />
        <select value={collectionId} onChange={(event) => setCollectionId(event.target.value)}>
          {collections.map((collection) => (
            <option key={collection.id} value={collection.id}>
              {locale === 'th' ? collection.nameTh : collection.nameEn}
            </option>
          ))}
        </select>
        <input type="number" min={1} value={playCost} onChange={(event) => setPlayCost(Number(event.target.value))} />
        <input
          type="number"
          value={displayOrder}
          onChange={(event) => setDisplayOrder(Number(event.target.value))}
        />
        <label className="minigame-checkbox">
          <input type="checkbox" checked={isOpen} onChange={(event) => setIsOpen(event.target.checked)} />
          {dict.minigame.openCabinet}
        </label>
      </div>
      <ColorFields
        bodyColor={bodyColor}
        accentColor={accentColor}
        onBody={setBodyColor}
        onAccent={setAccentColor}
      />
      <div className="minigame-catch-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={disabled}
          onClick={() =>
            onSave({ nameEn, nameTh, collectionId, playCost, isOpen, displayOrder, bodyColor, accentColor })
          }
        >
          {dict.common.save}
        </button>
        {cabinet.occupiedByName ? (
          <button type="button" className="btn btn-outline" disabled={disabled} onClick={onForceRelease}>
            {dict.minigame.forceRelease}
          </button>
        ) : null}
        <button type="button" className="btn btn-outline" disabled={disabled} onClick={onArchive}>
          {dict.minigame.archiveCabinet}
        </button>
      </div>
    </article>
  );
}
