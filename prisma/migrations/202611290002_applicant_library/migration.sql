CREATE TABLE `applicant_libraries` (
  `sessionId` VARCHAR(191) NOT NULL,
  `version` INTEGER NOT NULL DEFAULT 0,
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`sessionId`),
  CONSTRAINT `applicant_libraries_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `search_sessions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `saved_jobs` (
  `sessionId` VARCHAR(191) NOT NULL,
  `jobId` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`sessionId`,`jobId`),
  INDEX `saved_jobs_jobId_idx` (`jobId`),
  CONSTRAINT `saved_jobs_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `search_sessions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `saved_jobs_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `application_journal` (
  `sessionId` VARCHAR(191) NOT NULL,
  `jobId` VARCHAR(191) NOT NULL,
  `status` VARCHAR(32) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL,
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`sessionId`,`jobId`),
  INDEX `application_journal_jobId_idx` (`jobId`),
  CONSTRAINT `application_journal_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `search_sessions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `application_journal_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
