ALTER TABLE `User`
  ADD COLUMN `deletionRequestedAt` DATETIME(3) NULL,
  ADD COLUMN `deletionRequestReason` TEXT NULL;

CREATE INDEX `User_deletionRequestedAt_idx` ON `User`(`deletionRequestedAt`);
