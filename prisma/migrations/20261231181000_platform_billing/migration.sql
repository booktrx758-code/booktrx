CREATE TABLE `PlatformRate` (
  `scope` VARCHAR(191) NOT NULL PRIMARY KEY,
  `monthlyCents` INTEGER NULL,
  `commissionBps` INTEGER NULL,
  `updatedAt` DATETIME(3) NOT NULL
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `PlatformInvoice` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `businessId` VARCHAR(191) NOT NULL,
  `businessName` VARCHAR(191) NOT NULL,
  `month` VARCHAR(7) NOT NULL,
  `monthlyCents` INTEGER NOT NULL,
  `commissionBps` INTEGER NOT NULL,
  `eligibleCents` INTEGER NOT NULL,
  `commissionCents` INTEGER NOT NULL,
  `totalCents` INTEGER NOT NULL,
  `paidCents` INTEGER NOT NULL DEFAULT 0,
  `issuedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `PlatformInvoice_businessId_month_key` (`businessId`, `month`),
  INDEX `PlatformInvoice_month_issuedAt_idx` (`month`, `issuedAt`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `PlatformReceipt` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `invoiceId` VARCHAR(191) NOT NULL,
  `reference` VARCHAR(100) NOT NULL,
  `amountCents` INTEGER NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `PlatformReceipt_invoiceId_reference_key` (`invoiceId`, `reference`),
  CONSTRAINT `PlatformReceipt_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `PlatformInvoice`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
