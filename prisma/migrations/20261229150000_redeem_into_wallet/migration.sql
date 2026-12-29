-- Pending redemptions already deducted points when they were requested.
-- Move them into the owner's wallet without changing balances.
UPDATE "Redemption" SET "status" = 'APPROVED' WHERE "status" = 'PENDING';

-- Keep the default category label aligned with the coupon wording.
UPDATE "Category" SET "name" = 'Big Coupon' WHERE "slug" = 'reward-big-reward' AND "name" = 'Big Reward';
