export type CategoryType = 'MISSION' | 'REWARD';

export type CategoryOption = {
  id: string;
  name: string;
  defaultPoints: number;
  isActive: boolean;
};

export type CategoryTag = {
  id: string;
  name: string;
} | null;
