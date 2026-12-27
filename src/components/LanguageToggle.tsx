'use client';

import { useI18n } from '@/components/I18nProvider';

export default function LanguageToggle({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { locale, dict, setLocale } = useI18n();
  const nextLocale = locale === 'th' ? 'en' : 'th';

  return (
    <button
      type="button"
      className={`locale-toggle${compact ? ' locale-toggle-compact' : ''}`}
      aria-label={nextLocale === 'th' ? dict.common.switchToThai : dict.common.switchToEnglish}
      title={dict.common.language}
      onClick={() => {
        void setLocale(nextLocale);
      }}
    >
      <span className={locale === 'th' ? 'is-active' : undefined}>TH</span>
      <span className="locale-toggle-sep" aria-hidden="true">
        /
      </span>
      <span className={locale === 'en' ? 'is-active' : undefined}>EN</span>
    </button>
  );
}
