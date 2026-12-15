-- Apply before deploying the payment controller; then run prisma generate.
CREATE TABLE `AnalyticsPurchase` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `transactionId` VARCHAR(191) NOT NULL,
  `payload` JSON NOT NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  `attempts` INTEGER NOT NULL DEFAULT 0,
  `lease` VARCHAR(36) NULL,
  `lockedUntil` DATETIME(3) NULL,
  `lastError` VARCHAR(191) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `sentAt` DATETIME(3) NULL,
  `trackedAt` DATETIME(3) NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `AnalyticsPurchase_transactionId_key` (`transactionId`),
  INDEX `AnalyticsPurchase_status_lockedUntil_idx` (`status`, `lockedUntil`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
