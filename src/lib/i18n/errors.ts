import type { Dictionary } from './en';
import { interpolate } from './dictionaries';

const ERROR_KEY_BY_MESSAGE: Record<string, keyof Dictionary['errors']> = {
  'Something went wrong': 'somethingWentWrong',
  'Setup is already complete': 'setupAlreadyComplete',
  'Name is required': 'nameRequired',
  'Name must be at most 40 characters': 'nameTooLong',
  'Bio must be at most 160 characters': 'bioTooLong',
  'Invalid avatar configuration': 'invalidAvatar',
  'User not found': 'userNotFound',
  'This parent account needs a PIN. Ask another parent to set one, or complete PIN setup.':
    'parentNeedsPin',
  'Invalid PIN': 'invalidPin',
  'Parent account not found': 'parentAccountNotFound',
  'This account already has a PIN': 'accountAlreadyHasPin',
  'Invalid theme preference': 'invalidTheme',
  'Invalid role': 'invalidRole',
  'Parents must keep a PIN': 'parentsMustKeepPin',
  'Parents must have a PIN': 'parentsMustHavePin',
  'You cannot delete your own account': 'cannotDeleteOwnAccount',
  'This family member has history and cannot be deleted': 'memberHasHistory',
  'At least one parent account is required': 'atLeastOneParent',
  'Tag name is required': 'tagNameRequired',
  'Tag not found': 'tagNotFound',
  'Tag type does not match this points change': 'tagTypeMismatch',
  'Family member not found': 'familyMemberNotFound',
  'Amount must be a non-zero integer': 'amountNonZero',
  'Title is required': 'titleRequired',
  'Points cost must be greater than 0': 'pointsCostPositive',
  'Reward is required': 'rewardRequired',
  'Reward not found': 'rewardNotFound',
  'Not enough points': 'notEnoughPoints',
  'Redemption not found': 'redemptionNotFound',
  'Redemption is already reviewed': 'redemptionAlreadyReviewed',
  'You cannot approve or reject your own redemption': 'cannotReviewOwnRedemption',
  'Only approved rewards can be marked as used': 'onlyApprovedCanBeUsed',
  'Only wallet coupons can be used': 'onlyApprovedCanBeUsed',
  'This reward is already marked as used': 'rewardAlreadyUsed',
  'Only approved rewards can be marked as unused': 'onlyApprovedCanBeUnused',
  'This reward is already ready to use': 'rewardAlreadyReady',
  'Mission not found': 'missionNotFound',
  Forbidden: 'forbidden',
  Unauthorized: 'unauthorized',
  'You cannot assign a mission to its creator': 'cannotAssignToCreator',
  'Assigned family member not found': 'assignedMemberNotFound',
  'Points must be a positive integer': 'pointsPositiveInteger',
  'Invalid mission frequency': 'invalidFrequency',
  'Active status must be true or false': 'activeStatusBoolean',
  'Mission is required': 'missionRequired',
  'Only active missions can be re-opened': 'onlyActiveCanReopen',
  'Only one-time missions can be re-opened': 'onlyOneTimeCanReopen',
  'This mission is waiting for approval': 'missionWaitingApproval',
  'Only completed one-time missions can be re-opened': 'onlyCompletedOneTimeCanReopen',
  'Submission not found': 'submissionNotFound',
  'Submission is already reviewed': 'submissionAlreadyReviewed',
  'You cannot approve or reject your own submission': 'cannotReviewOwnSubmission',
  'Only the mission creator can review this submission': 'onlyCreatorCanReview',
  'Mission is not available': 'missionNotAvailable',
  'You cannot submit a mission you created': 'cannotSubmitOwnMission',
  'This mission is not assigned to you': 'missionNotAssigned',
  'This mission is already waiting for approval': 'missionAlreadyWaiting',
  'This mission is already completed today': 'missionAlreadyCompletedToday',
  'This mission is already completed': 'missionAlreadyCompleted',
  'Mission frequency cannot be changed after submissions exist': 'missionFrequencyLocked',
  'This reward has history and cannot be deleted': 'rewardHasHistory',
  'Category not found': 'categoryNotFound',
  'Category must be a mission category': 'categoryMustBeMission',
  'Category must be a reward category': 'categoryMustBeReward',
  'Category is not active': 'categoryNotActive',
  'Claw play not found': 'clawPlayNotFound',
  'Claw play is already finished': 'clawPlayAlreadyFinished',
  'Invalid claw slot': 'invalidClawSlot',
  'That doll is already caught': 'dollAlreadyCaught',
  'Unknown doll': 'unknownDoll',
  'No play time remaining today': 'noPlayTimeRemaining',
  'Time adjustment must be a non-zero integer': 'timeAdjustmentNonZero',
  'Weekday quota must be an integer from 0 to 1440': 'weekdayQuotaRange',
  'Weekend quota must be an integer from 0 to 1440': 'weekendQuotaRange',
  'Time bonus must be an integer from 0 to 1440': 'timeBonusRange',
  'Time pool label is invalid': 'timePoolLabelInvalid',
  'Time pool label must be at most 40 characters': 'timePoolLabelTooLong',
  'Cabinet not found': 'cabinetNotFound',
  'Cabinet is closed': 'cabinetClosed',
  'Collection not found': 'collectionNotFound',
  'Collection has no doll variants': 'collectionHasNoVariants',
  'Finish your current claw play first': 'finishCurrentPlayFirst',
  'Play cost must be at least 1': 'playCostMin',
  'Model file is required': 'modelFileRequired',
  'Model file is empty': 'modelFileEmpty',
  'Model file must be 5 MB or smaller': 'modelFileTooLarge',
  'Model must be a .glb or .fbx file': 'modelMustBeGlbOrFbx',
  'File is not a valid GLB model': 'invalidGlb',
  'File is not a valid FBX model': 'invalidFbx',
  'Invalid collider data': 'invalidCollider',
  'English name is required': 'englishNameRequired',
  'Thai name is required': 'thaiNameRequired',
  'English name must be at most 40 characters': 'englishNameTooLong',
  'Thai name must be at most 40 characters': 'thaiNameTooLong',
  'The built-in teddy model cannot be replaced': 'teddyModelLocked',
  'The built-in teddy collection cannot be archived': 'teddyCollectionLocked',
  'Close cabinets that use this collection first': 'closeCabinetsFirst',
  'Cabinet cannot open without a model': 'cabinetNeedsModel',
  'Model file is missing': 'modelFileMissing',
  'Cabinet is being played by someone else': 'cabinetBusy',
  'Cabinet lock required': 'cabinetLockRequired',
  'Cabinet lock lost': 'cabinetLockLost',
  'Cabinet color must be a hex color like #ff8fa3': 'invalidCabinetColor',
  'Accent color must be a hex color like #ffd166': 'invalidAccentColor',
  'You cannot trade with yourself': 'cannotTradeSelf',
  'That doll is no longer available': 'dollNoLongerAvailable',
  'That doll is already in a pending trade': 'dollAlreadyInTrade',
  'Pick a doll to receive in return': 'pickDollInReturn',
  'Trade request not found': 'tradeNotFound',
  'This trade is already resolved': 'tradeAlreadyResolved',
  'You do not own that doll': 'youDoNotOwnDoll',
  'Invalid coupon audience': 'invalidCouponAudience',
  'Pick at least one family member for this coupon': 'couponAudienceMembersRequired',
  'Coupon audience member not found': 'couponAudienceMemberNotFound',
  'This coupon is not for you': 'couponNotForYou',
};

export function translateError(message: string, dictionary: Dictionary): string {
  const mappedKey = ERROR_KEY_BY_MESSAGE[message];
  if (mappedKey) {
    return dictionary.errors[mappedKey];
  }

  const minMatch = /^PIN must be at least (\d+) characters$/.exec(message);
  if (minMatch) {
    return interpolate(dictionary.errors.pinMinLength, { count: minMatch[1] });
  }

  const maxMatch = /^PIN must be at most (\d+) characters$/.exec(message);
  if (maxMatch) {
    return interpolate(dictionary.errors.pinMaxLength, { count: maxMatch[1] });
  }

  return message;
}

export function getErrorMessage(error: unknown, dictionary: Dictionary): string {
  if (error instanceof Error) {
    return translateError(error.message, dictionary);
  }
  return dictionary.errors.somethingWentWrong;
}
