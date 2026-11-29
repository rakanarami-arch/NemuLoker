-- Align the existing SQL history with Prisma constraint names and ON UPDATE CASCADE.
-- Resolve legacy FK names dynamically: MariaDB versions use different generated names.
-- No application rows or columns are removed. Run with a verified backup available.

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='account' AND COLUMN_NAME='userId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `account` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='applicant_profiles' AND COLUMN_NAME='sessionId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `applicant_profiles` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='audit_events' AND COLUMN_NAME='jobId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `audit_events` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='cv_reviews' AND COLUMN_NAME='cvId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `cv_reviews` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='cv_reviews' AND COLUMN_NAME='jobId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `cv_reviews` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='employer_verifications' AND COLUMN_NAME='employerId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `employer_verifications` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='job_reviews' AND COLUMN_NAME='jobId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `job_reviews` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='job_shift_options' AND COLUMN_NAME='jobId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `job_shift_options` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='job_shift_windows' AND COLUMN_NAME='optionId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `job_shift_windows` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='job_worksites' AND COLUMN_NAME='jobId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `job_worksites` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='jobs' AND COLUMN_NAME='employerId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `jobs` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='profile_cvs' AND COLUMN_NAME='sessionId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `profile_cvs` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='reports' AND COLUMN_NAME='jobId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `reports` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='session' AND COLUMN_NAME='userId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `session` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='session_availability' AND COLUMN_NAME='sessionId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `session_availability` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

SET @nemu_fk = (SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE WHERE CONSTRAINT_SCHEMA=DATABASE() AND TABLE_NAME='twoFactor' AND COLUMN_NAME='userId' AND REFERENCED_TABLE_NAME IS NOT NULL LIMIT 1);
SET @nemu_ddl = IF(@nemu_fk IS NULL, 'SELECT 1', CONCAT('ALTER TABLE `twoFactor` DROP FOREIGN KEY `', REPLACE(@nemu_fk, '`', '``'), '`'));
PREPARE nemu_statement FROM @nemu_ddl;
EXECUTE nemu_statement;
DEALLOCATE PREPARE nemu_statement;

DROP INDEX `userId` ON `account`;
DROP INDEX `jobId` ON `audit_events`;
DROP INDEX `jobId` ON `cv_reviews`;
DROP INDEX `employerId` ON `employer_verifications`;
DROP INDEX `jobId` ON `job_shift_options`;
DROP INDEX `optionId` ON `job_shift_windows`;
DROP INDEX `jobId` ON `job_worksites`;
DROP INDEX `employerId` ON `jobs`;
DROP INDEX `userId` ON `session`;

ALTER TABLE `account` ADD CONSTRAINT `account_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `applicant_profiles` ADD CONSTRAINT `applicant_profiles_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `search_sessions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `audit_events` ADD CONSTRAINT `audit_events_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `cv_reviews` ADD CONSTRAINT `cv_reviews_cvId_fkey` FOREIGN KEY (`cvId`) REFERENCES `profile_cvs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `cv_reviews` ADD CONSTRAINT `cv_reviews_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `employer_verifications` ADD CONSTRAINT `employer_verifications_employerId_fkey` FOREIGN KEY (`employerId`) REFERENCES `employers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `job_reviews` ADD CONSTRAINT `job_reviews_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `job_shift_options` ADD CONSTRAINT `job_shift_options_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `job_shift_windows` ADD CONSTRAINT `job_shift_windows_optionId_fkey` FOREIGN KEY (`optionId`) REFERENCES `job_shift_options` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `job_worksites` ADD CONSTRAINT `job_worksites_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `jobs` ADD CONSTRAINT `jobs_employerId_fkey` FOREIGN KEY (`employerId`) REFERENCES `employers` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `profile_cvs` ADD CONSTRAINT `profile_cvs_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `search_sessions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `reports` ADD CONSTRAINT `reports_jobId_fkey` FOREIGN KEY (`jobId`) REFERENCES `jobs` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `session` ADD CONSTRAINT `session_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `session_availability` ADD CONSTRAINT `session_availability_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `search_sessions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `twoFactor` ADD CONSTRAINT `twoFactor_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX `cv_reviews_cvId_requestKey_key` ON `cv_reviews` (`cvId`, `requestKey`);
DROP INDEX `cvId` ON `cv_reviews`;
CREATE UNIQUE INDEX `job_reviews_jobId_version_key` ON `job_reviews` (`jobId`, `version`);
DROP INDEX `jobId` ON `job_reviews`;
CREATE UNIQUE INDEX `profile_cvs_sessionId_key` ON `profile_cvs` (`sessionId`);
DROP INDEX `sessionId` ON `profile_cvs`;
CREATE UNIQUE INDEX `reports_jobId_requestKey_key` ON `reports` (`jobId`, `requestKey`);
DROP INDEX `jobId` ON `reports`;
CREATE INDEX `search_sessions_expiresAt_idx` ON `search_sessions` (`expiresAt`);
DROP INDEX `expiresAt` ON `search_sessions`;
CREATE UNIQUE INDEX `session_token_key` ON `session` (`token`);
DROP INDEX `token` ON `session`;
CREATE UNIQUE INDEX `twoFactor_userId_key` ON `twoFactor` (`userId`);
DROP INDEX `userId` ON `twoFactor`;
CREATE UNIQUE INDEX `user_email_key` ON `user` (`email`);
DROP INDEX `email` ON `user`;
