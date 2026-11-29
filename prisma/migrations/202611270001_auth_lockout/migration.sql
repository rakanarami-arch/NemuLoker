ALTER TABLE twoFactor
  ADD COLUMN failedVerificationCount INT NULL DEFAULT 0,
  ADD COLUMN lockedUntil DATETIME(3) NULL;
