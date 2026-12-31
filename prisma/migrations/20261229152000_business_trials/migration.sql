ALTER TABLE `Business`
  ADD COLUMN `trialStartedAt` DATETIME(3) NULL,
  ADD COLUMN `trialEndsAt` DATETIME(3) NULL,
  ADD COLUMN `upgradeRequestedAt` DATETIME(3) NULL,
  ADD COLUMN `subscriptionEndsAt` DATETIME(3) NULL;
