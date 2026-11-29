CREATE TABLE `employers` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NOT NULL,
  `verified` BOOLEAN NOT NULL,
  `verifiedAt` DATETIME(3) NOT NULL,
  `evidence` VARCHAR(191) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `jobs` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `employerId` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `status` VARCHAR(191) NOT NULL,
  `version` INT NOT NULL,
  `reviewedAt` DATETIME(3) NOT NULL,
  `deadline` DATETIME(3),
  `details` JSON NOT NULL,
  FOREIGN KEY (`employerId`) REFERENCES `employers`(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `audit_events` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `jobId` VARCHAR(191) NOT NULL,
  `actor` VARCHAR(191) NOT NULL,
  `oldStatus` VARCHAR(191) NOT NULL,
  `newStatus` VARCHAR(191) NOT NULL,
  `reason` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL,
  FOREIGN KEY (`jobId`) REFERENCES `jobs`(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `reports` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `jobId` VARCHAR(191) NOT NULL,
  `requestKey` VARCHAR(191) NOT NULL,
  `category` VARCHAR(191) NOT NULL,
  `status` VARCHAR(191) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL,
  FOREIGN KEY (`jobId`) REFERENCES `jobs`(id) ON DELETE CASCADE,
  UNIQUE (jobId,requestKey)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `search_sessions` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `expiresAt` DATETIME(3) NOT NULL,
  `profile` JSON NOT NULL,
  INDEX (expiresAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `profile_cvs` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `sessionId` VARCHAR(191) NOT NULL,
  `version` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `mime` VARCHAR(191) NOT NULL,
  `size` INT NOT NULL,
  `bytes` MEDIUMBLOB NOT NULL,
  FOREIGN KEY (`sessionId`) REFERENCES `search_sessions`(id) ON DELETE CASCADE,
  UNIQUE (sessionId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `cv_reviews` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `cvId` VARCHAR(191) NOT NULL,
  `jobId` VARCHAR(191) NOT NULL,
  `cvVersion` VARCHAR(191) NOT NULL,
  `jobVersion` INT NOT NULL,
  `requestKey` VARCHAR(191) NOT NULL,
  `result` JSON NOT NULL,
  `createdAt` DATETIME(3) NOT NULL,
  FOREIGN KEY (`cvId`) REFERENCES `profile_cvs`(id) ON DELETE CASCADE,
  FOREIGN KEY (`jobId`) REFERENCES `jobs`(id) ON DELETE CASCADE,
  UNIQUE (cvId,requestKey)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `usage_daily` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `count` INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `user` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `name` VARCHAR(191) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `emailVerified` BOOLEAN NOT NULL,
  `image` VARCHAR(191),
  `createdAt` DATETIME(3) NOT NULL,
  `updatedAt` DATETIME(3) NOT NULL,
  `role` VARCHAR(191) NOT NULL,
  `twoFactorEnabled` BOOLEAN,
  UNIQUE (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `session` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `userId` VARCHAR(191) NOT NULL,
  `token` VARCHAR(191) NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL,
  `updatedAt` DATETIME(3) NOT NULL,
  `ipAddress` VARCHAR(191),
  `userAgent` VARCHAR(191),
  FOREIGN KEY (`userId`) REFERENCES `user`(id) ON DELETE CASCADE,
  UNIQUE (token)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `account` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `userId` VARCHAR(191) NOT NULL,
  `accountId` VARCHAR(191) NOT NULL,
  `providerId` VARCHAR(191) NOT NULL,
  `password` VARCHAR(191),
  `accessToken` TEXT,
  `refreshToken` TEXT,
  `idToken` TEXT,
  `accessTokenExpiresAt` DATETIME(3),
  `refreshTokenExpiresAt` DATETIME(3),
  `scope` VARCHAR(191),
  `createdAt` DATETIME(3) NOT NULL,
  `updatedAt` DATETIME(3) NOT NULL,
  FOREIGN KEY (`userId`) REFERENCES `user`(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `verification` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `identifier` VARCHAR(191) NOT NULL,
  `value` TEXT NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `createdAt` DATETIME(3),
  `updatedAt` DATETIME(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE `twoFactor` (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `userId` VARCHAR(191) NOT NULL,
  `secret` VARCHAR(191) NOT NULL,
  `backupCodes` TEXT NOT NULL,
  `verified` BOOLEAN,
  FOREIGN KEY (`userId`) REFERENCES `user`(id) ON DELETE CASCADE,
  UNIQUE (userId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


