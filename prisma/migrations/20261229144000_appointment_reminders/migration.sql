ALTER TABLE `User`
  ADD COLUMN `reminderEmail` BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN `reminderInApp` BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE `BookingOrder`
  ADD COLUMN `reminderEmailFor` DATETIME(3) NULL,
  ADD COLUMN `reminderInAppFor` DATETIME(3) NULL;

CREATE INDEX `BookingSegment_status_startsAt_idx` ON `BookingSegment`(`status`, `startsAt`);
