'use client';

import { useState } from 'react';
import UserAvatar from '@/components/UserAvatar';
import { useI18n } from '@/components/I18nProvider';
import {
  AVATAR_ACCESSORIES,
  AVATAR_BACKGROUNDS,
  AVATAR_BACKGROUND_COLORS,
  AVATAR_EXPRESSIONS,
  AVATAR_HAIR_COLORS,
  AVATAR_HAIR_COLOR_VALUES,
  AVATAR_HAIR_STYLES,
  AVATAR_SHIRTS,
  AVATAR_SHIRT_COLORS,
  AVATAR_SKINS,
  AVATAR_SKIN_COLORS,
  randomAvatarConfig,
  type AvatarConfig,
} from '@/lib/avatar-config';

type CustomizerTab = 'background' | 'face' | 'hair' | 'style';

const TABS: CustomizerTab[] = ['background', 'face', 'hair', 'style'];

export default function AvatarCustomizer({
  value,
  onChange,
}: {
  value: AvatarConfig;
  onChange: (next: AvatarConfig) => void;
}) {
  const { dict } = useI18n();
  const [tab, setTab] = useState<CustomizerTab>('background');

  const tabLabels: Record<CustomizerTab, string> = {
    background: dict.profile.tabBackground,
    face: dict.profile.tabFace,
    hair: dict.profile.tabHair,
    style: dict.profile.tabStyle,
  };

  return (
    <div className="avatar-customizer">
      <div className="avatar-customizer-preview">
        <UserAvatar config={value} size={120} title={dict.profile.avatarPreview} />
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => onChange(randomAvatarConfig())}
        >
          {dict.profile.randomize}
        </button>
      </div>

      <div className="avatar-customizer-tabs" role="tablist" aria-label={dict.profile.customizeAvatar}>
        {TABS.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item}
            className={`avatar-customizer-tab${tab === item ? ' is-active' : ''}`}
            onClick={() => setTab(item)}
          >
            {tabLabels[item]}
          </button>
        ))}
      </div>

      {tab === 'background' && (
        <div className="avatar-option-block">
          <div className="avatar-option-label">{dict.profile.background}</div>
          <div className="avatar-swatch-grid">
            {AVATAR_BACKGROUNDS.map((background) => (
              <button
                key={background}
                type="button"
                className={`avatar-swatch${value.background === background ? ' is-active' : ''}`}
                style={{ background: AVATAR_BACKGROUND_COLORS[background] }}
                aria-label={dict.profile.backgroundOptions[background]}
                aria-pressed={value.background === background}
                onClick={() => onChange({ ...value, background })}
              />
            ))}
          </div>
        </div>
      )}

      {tab === 'face' && (
        <div className="avatar-option-block">
          <div className="avatar-option-label">{dict.profile.skin}</div>
          <div className="avatar-swatch-grid">
            {AVATAR_SKINS.map((skin) => (
              <button
                key={skin}
                type="button"
                className={`avatar-swatch${value.skin === skin ? ' is-active' : ''}`}
                style={{ background: AVATAR_SKIN_COLORS[skin] }}
                aria-label={dict.profile.skinOptions[skin]}
                aria-pressed={value.skin === skin}
                onClick={() => onChange({ ...value, skin })}
              />
            ))}
          </div>
          <div className="avatar-option-label">{dict.profile.expression}</div>
          <div className="avatar-chip-grid">
            {AVATAR_EXPRESSIONS.map((expression) => (
              <button
                key={expression}
                type="button"
                className={`avatar-chip${value.expression === expression ? ' is-active' : ''}`}
                aria-pressed={value.expression === expression}
                onClick={() => onChange({ ...value, expression })}
              >
                {dict.profile.expressionOptions[expression]}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'hair' && (
        <div className="avatar-option-block">
          <div className="avatar-option-label">{dict.profile.hairStyle}</div>
          <div className="avatar-chip-grid">
            {AVATAR_HAIR_STYLES.map((hair) => (
              <button
                key={hair}
                type="button"
                className={`avatar-chip${value.hair === hair ? ' is-active' : ''}`}
                aria-pressed={value.hair === hair}
                onClick={() => onChange({ ...value, hair })}
              >
                {dict.profile.hairOptions[hair]}
              </button>
            ))}
          </div>
          <div className="avatar-option-label">{dict.profile.hairColor}</div>
          <div className="avatar-swatch-grid">
            {AVATAR_HAIR_COLORS.map((hairColor) => (
              <button
                key={hairColor}
                type="button"
                className={`avatar-swatch${value.hairColor === hairColor ? ' is-active' : ''}`}
                style={{ background: AVATAR_HAIR_COLOR_VALUES[hairColor] }}
                aria-label={dict.profile.hairColorOptions[hairColor]}
                aria-pressed={value.hairColor === hairColor}
                onClick={() => onChange({ ...value, hairColor })}
              />
            ))}
          </div>
        </div>
      )}

      {tab === 'style' && (
        <div className="avatar-option-block">
          <div className="avatar-option-label">{dict.profile.accessory}</div>
          <div className="avatar-chip-grid">
            {AVATAR_ACCESSORIES.map((accessory) => (
              <button
                key={accessory}
                type="button"
                className={`avatar-chip${value.accessory === accessory ? ' is-active' : ''}`}
                aria-pressed={value.accessory === accessory}
                onClick={() => onChange({ ...value, accessory })}
              >
                {dict.profile.accessoryOptions[accessory]}
              </button>
            ))}
          </div>
          <div className="avatar-option-label">{dict.profile.shirt}</div>
          <div className="avatar-swatch-grid">
            {AVATAR_SHIRTS.map((shirt) => (
              <button
                key={shirt}
                type="button"
                className={`avatar-swatch${value.shirt === shirt ? ' is-active' : ''}`}
                style={{ background: AVATAR_SHIRT_COLORS[shirt] }}
                aria-label={dict.profile.shirtOptions[shirt]}
                aria-pressed={value.shirt === shirt}
                onClick={() => onChange({ ...value, shirt })}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
