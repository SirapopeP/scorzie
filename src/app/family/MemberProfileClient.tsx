'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { DollCollectionEntry, DollCollectionSummary } from '@/lib/claw/types';
import type { DollTradeView, OwnedCatchOption } from '@/lib/doll-trade';
import {
  createDollTrade,
  getMemberOwnedCatchOptions,
  getRequestedCatchForDoll,
  getTradeOfferOptions,
} from '@/lib/doll-trade-actions';
import LazyDollPreview from '@/components/minigame/preview/LazyDollPreview';
import Modal from '@/components/Modal';
import UserAvatar from '@/components/UserAvatar';
import DollTradeBoard from '@/components/DollTradeBoard';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';

type Member = {
  id: string;
  name: string;
  role: string;
  bio: string | null;
  avatarConfig: string | null;
  pointsBalance: number;
};

type TradeDraft =
  | { kind: 'swap'; doll: DollCollectionEntry }
  | { kind: 'gift'; doll: DollCollectionEntry };

export default function MemberProfileClient({
  member,
  collection,
  viewerCollection,
  isSelf,
  trades,
  currentUserId,
}: {
  member: Member;
  collection: DollCollectionSummary;
  viewerCollection: DollCollectionSummary;
  isSelf: boolean;
  trades: DollTradeView[];
  currentUserId: string;
}) {
  const { dict, t, locale, getErrorMessage } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const [draft, setDraft] = useState<TradeDraft | null>(null);
  const [offerOptions, setOfferOptions] = useState<OwnedCatchOption[]>([]);
  const [returnOptions, setReturnOptions] = useState<OwnedCatchOption[]>([]);
  const [offeredCatchId, setOfferedCatchId] = useState('');
  const [requestedCatchId, setRequestedCatchId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const completeCollections = collection.collections.filter(
    (group) => group.catalogSize > 0 && group.uniqueOwned === group.catalogSize,
  ).length;

  const viewerOwnedIds = useMemo(
    () => new Set(viewerCollection.dolls.filter((doll) => doll.ownedCount > 0).map((doll) => doll.dollId)),
    [viewerCollection.dolls],
  );

  const openTrade = async (doll: DollCollectionEntry) => {
    if (isSelf) return;
    setError('');
    setOfferedCatchId('');
    setRequestedCatchId('');
    setLoading(true);
    try {
      if (doll.ownedCount > 0) {
        const [offers, requested] = await Promise.all([
          getTradeOfferOptions({ counterpartId: member.id }),
          getRequestedCatchForDoll({ ownerId: member.id, dollId: doll.dollId }),
        ]);
        if (!requested) {
          setError(dict.errors.dollAlreadyInTrade);
          setLoading(false);
          return;
        }
        setOfferOptions(offers.filter((option) => option.dollId !== doll.dollId));
        setRequestedCatchId(requested.catchId);
        setReturnOptions([]);
        setDraft({ kind: 'swap', doll });
      } else {
        const [offers, returns] = await Promise.all([
          getTradeOfferOptions({ counterpartId: member.id, dollId: doll.dollId }),
          getMemberOwnedCatchOptions(member.id),
        ]);
        setOfferOptions(offers);
        setReturnOptions(returns);
        setDraft({ kind: 'gift', doll });
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const submitTrade = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft || !offeredCatchId) return;
    setLoading(true);
    setError('');
    try {
      await createDollTrade({
        toUserId: member.id,
        offeredCatchId,
        requestedCatchId: draft.kind === 'swap' ? requestedCatchId : requestedCatchId || null,
      });
      setDraft(null);
      setNotice(dict.family.tradeSent);
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  return (
    <div className="family-profile-page">
      <div className="page-toolbar">
        <Link href="/family" className="btn btn-outline">
          {dict.family.backToFamily}
        </Link>
      </div>

      <section className="glass-panel family-profile-hero">
        <UserAvatar config={member.avatarConfig} seed={member.id} size={84} title={member.name} />
        <div>
          <h1>{member.name}</h1>
          <p className="text-muted">
            {member.role === 'PARENT' ? dict.common.parent : dict.common.child} ·{' '}
            {t(dict.family.memberPoints, { count: member.pointsBalance })}
          </p>
          {member.bio ? <p>{member.bio}</p> : null}
        </div>
      </section>

      {isSelf ? <DollTradeBoard trades={trades} currentUserId={currentUserId} /> : null}

      {notice ? <div className="glass-panel family-trade-notice">{notice}</div> : null}
      {error && !draft ? <div className="error-banner">{error}</div> : null}

      <div className="minigame-collection-summary">
        <div className="glass-panel">
          <strong>
            {collection.uniqueOwned} / {collection.catalogSize}
          </strong>
          <span>{dict.minigame.uniqueCollected}</span>
        </div>
        <div className="glass-panel">
          <strong>{completeCollections}</strong>
          <span>{dict.family.completeCollections}</span>
        </div>
        <div className="glass-panel">
          <strong>{collection.totalCaught}</strong>
          <span>{dict.minigame.totalCaught}</span>
        </div>
      </div>

      <h2>{isSelf ? dict.family.myCollection : t(dict.family.theirCollection, { name: member.name })}</h2>

      {collection.collections.map((group) => {
        const collectionName = locale === 'th' ? group.collection.nameTh : group.collection.nameEn;
        const missing = group.dolls.filter((doll) => doll.ownedCount === 0);
        return (
          <section key={group.collection.id} className="minigame-collection-group">
            <div className="minigame-collection-group-head">
              <h2>{collectionName}</h2>
              <p className="text-muted">
                {t(dict.minigame.ownedOfCollection, {
                  owned: group.uniqueOwned,
                  total: group.catalogSize,
                })}
              </p>
            </div>
            <p className="family-missing-line">
              {missing.length === 0
                ? dict.family.missingNone
                : `${dict.family.missingDolls}: ${missing
                    .map((doll) => (locale === 'th' ? doll.nameTh : doll.nameEn))
                    .join(', ')}`}
            </p>
            <div className="minigame-collection-grid">
              {group.dolls.map((doll) => {
                const owned = doll.ownedCount > 0;
                const name = locale === 'th' ? doll.nameTh : doll.nameEn;
                const canOfferMissing = !isSelf && !owned && viewerOwnedIds.has(doll.dollId);
                return (
                  <button
                    type="button"
                    key={doll.dollId}
                    className={`glass-panel minigame-collection-card${owned ? '' : ' is-locked'}${
                      canOfferMissing ? ' is-tradeable-missing' : ''
                    }`}
                    onClick={() => {
                      if (isSelf) return;
                      void openTrade(doll);
                    }}
                    disabled={isSelf}
                  >
                    <LazyDollPreview collection={group.collection} doll={doll.doll} silhouette={!owned} />
                    <h2>{owned ? name : dict.family.emptySlot}</h2>
                    {owned ? (
                      <p>{t(dict.minigame.ownedCount, { count: doll.ownedCount })}</p>
                    ) : (
                      <p className="text-muted">{name}</p>
                    )}
                    {!isSelf && owned ? <span className="family-trade-hint">{dict.family.requestTrade}</span> : null}
                    {canOfferMissing ? <span className="family-trade-hint">{dict.family.offerDoll}</span> : null}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      {draft ? (
        <Modal labelledBy="trade-dialog-title" maxWidth="560px">
          <div className="modal-header">
            <h2 id="trade-dialog-title">
              {draft.kind === 'swap' ? dict.family.requestTrade : dict.family.offerDoll}
            </h2>
          </div>
          <form className="modal-form" onSubmit={submitTrade}>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {error ? <div className="error-banner">{error}</div> : null}
              <p>
                {locale === 'th' ? draft.doll.nameTh : draft.doll.nameEn}
                {draft.kind === 'swap' ? ` · ${member.name}` : ''}
              </p>
              {draft.kind === 'gift' && offerOptions.length === 0 ? (
                <p className="text-muted">{dict.family.noOwnedVariant}</p>
              ) : null}
              {draft.kind === 'swap' && offerOptions.length === 0 ? (
                <p className="text-muted">{dict.family.noOwnedDolls}</p>
              ) : null}
              {offerOptions.length > 0 ? (
                <fieldset className="doll-trade-picker">
                  <legend>{dict.family.pickOffer}</legend>
                  {offerOptions.map((option) => (
                    <label
                      key={option.catchId}
                      className={`doll-trade-option${option.theyNeedThis ? ' is-needed' : ''}`}
                    >
                      <input
                        type="radio"
                        name="offer"
                        checked={offeredCatchId === option.catchId}
                        onChange={() => setOfferedCatchId(option.catchId)}
                      />
                      <span>
                        {locale === 'th' ? option.nameTh : option.nameEn} · x{option.ownedCount}
                        {option.theyNeedThis ? ` · ${dict.family.theyNeedThis}` : ''}
                      </span>
                    </label>
                  ))}
                </fieldset>
              ) : null}
              {draft.kind === 'gift' && returnOptions.length > 0 ? (
                <fieldset className="doll-trade-picker">
                  <legend>{dict.family.pickReturn}</legend>
                  {returnOptions.map((option) => (
                    <label
                      key={option.catchId}
                      className={`doll-trade-option${option.theyNeedThis ? ' is-needed' : ''}`}
                    >
                      <input
                        type="radio"
                        name="return"
                        checked={requestedCatchId === option.catchId}
                        onChange={() => setRequestedCatchId(option.catchId)}
                      />
                      <span>
                        {locale === 'th' ? option.nameTh : option.nameEn} · x{option.ownedCount}
                      </span>
                    </label>
                  ))}
                </fieldset>
              ) : null}
              {draft.kind === 'gift' && returnOptions.length === 0 && offerOptions.length > 0 ? (
                <p className="text-muted">{dict.family.giftHint}</p>
              ) : null}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setDraft(null)}>
                {dict.common.cancel}
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ flex: 2 }}
                disabled={
                  loading ||
                  !offeredCatchId ||
                  (draft.kind === 'gift' && returnOptions.length > 0 && !requestedCatchId)
                }
              >
                {loading ? dict.common.saving : dict.family.sendTrade}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
