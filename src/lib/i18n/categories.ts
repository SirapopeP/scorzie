import type { Dictionary } from './en';
import type { Locale } from './locale';
import { getDictionary } from './dictionaries';

const DEFAULT_CATEGORY_KEYS = {
  'mission-daily-routine': 'missionDailyRoutine',
  'mission-study-practice': 'missionStudyPractice',
  'mission-health-sport': 'missionHealthSport',
  'mission-cleaning': 'missionCleaning',
  'mission-family-help': 'missionFamilyHelp',
  'mission-special-challenge': 'missionSpecialChallenge',
  'mission-other': 'missionOther',
  'reward-snack': 'rewardSnack',
  'reward-screen-gaming': 'rewardScreenGaming',
  'reward-privilege': 'rewardPrivilege',
  'reward-small-treat': 'rewardSmallTreat',
  'reward-outing-activity': 'rewardOutingActivity',
  'reward-big-reward': 'rewardBigReward',
} as const;

type DefaultCategorySlug = keyof typeof DEFAULT_CATEGORY_KEYS;

function isDefaultCategorySlug(slug: string): slug is DefaultCategorySlug {
  return slug in DEFAULT_CATEGORY_KEYS;
}

export type CategoryLabelSource = {
  slug?: string | null;
  name: string;
};

export function getCategoryLabel(
  category: CategoryLabelSource | null | undefined,
  locale: Locale,
  dictionary: Dictionary = getDictionary(locale),
): string {
  if (!category) return '';
  const slug = category.slug?.trim();
  if (locale === 'th' && slug && isDefaultCategorySlug(slug)) {
    return dictionary.categories[DEFAULT_CATEGORY_KEYS[slug]];
  }
  return category.name;
}
