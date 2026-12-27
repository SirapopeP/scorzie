export type CategoryType = 'MISSION' | 'REWARD';

export type CategoryOption = {
  id: string;
  slug: string;
  name: string;
  defaultPoints: number;
  isActive: boolean;
};

export type CategoryTag = {
  id: string;
  slug?: string;
  name: string;
} | null;
