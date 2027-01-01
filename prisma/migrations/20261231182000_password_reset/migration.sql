CREATE TABLE `PasswordReset` (
  `userId` VARCHAR(191) NOT NULL,
  `digest` CHAR(64) NOT NULL,
  `sessionVersion` INTEGER NOT NULL,
  `requestedAt` DATETIME(3) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`userId`),
  UNIQUE INDEX `PasswordReset_digest_key` (`digest`),
  CONSTRAINT `PasswordReset_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
