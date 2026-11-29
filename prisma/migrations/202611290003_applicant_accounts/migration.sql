ALTER TABLE `search_sessions`
  MODIFY `expiresAt` DATETIME(3) NULL,
  ADD COLUMN `userId` VARCHAR(191) NULL,
  ADD COLUMN `profileExpiresAt` DATETIME(3) NULL,
  ADD UNIQUE INDEX `search_sessions_userId_key` (`userId`),
  ADD CONSTRAINT `search_sessions_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE `applicant_consents` (
  `userId` VARCHAR(191) NOT NULL PRIMARY KEY,
  `policyVersion` VARCHAR(64) NOT NULL,
  `acceptedAt` DATETIME(3) NOT NULL,
  CONSTRAINT `applicant_consents_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
