CREATE TABLE job_worksites (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `jobId` VARCHAR(191) NOT NULL,
  `city` VARCHAR(191) NOT NULL,
  `address` VARCHAR(191) NOT NULL,
  `lat` DOUBLE NULL,
  `lng` DOUBLE NULL,
  `confirmed` BOOLEAN NOT NULL,
  `verifiedAt` DATETIME(3) NULL,
  FOREIGN KEY (`jobId`) REFERENCES `jobs`(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE job_shift_options (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `jobId` VARCHAR(191) NOT NULL,
  `ordinal` INT NOT NULL,
  FOREIGN KEY (`jobId`) REFERENCES `jobs`(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE job_shift_windows (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `optionId` VARCHAR(191) NOT NULL,
  `dayIndex` INT NOT NULL,
  `startMinute` INT NOT NULL,
  `endMinute` INT NOT NULL,
  `zone` VARCHAR(191) NOT NULL,
  FOREIGN KEY (`optionId`) REFERENCES `job_shift_options`(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE job_reviews (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `jobId` VARCHAR(191) NOT NULL,
  `version` INT NOT NULL,
  `channel` BOOLEAN NOT NULL,
  `light` BOOLEAN NOT NULL,
  `students` BOOLEAN NULL,
  `actor` VARCHAR(191) NOT NULL,
  `evidence` VARCHAR(191) NOT NULL,
  `decidedAt` DATETIME(3) NOT NULL,
  FOREIGN KEY (`jobId`) REFERENCES `jobs`(id) ON DELETE CASCADE,
  UNIQUE(jobId,version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE employer_verifications (
  `id` VARCHAR(191) NOT NULL PRIMARY KEY,
  `employerId` VARCHAR(191) NOT NULL,
  `verified` BOOLEAN NOT NULL,
  `actor` VARCHAR(191) NOT NULL,
  `evidence` VARCHAR(191) NOT NULL,
  `decidedAt` DATETIME(3) NOT NULL,
  FOREIGN KEY (`employerId`) REFERENCES `employers`(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT INTO employer_verifications SELECT UUID(),id,verified,'seed',evidence,verifiedAt FROM employers;
INSERT INTO job_worksites SELECT UUID(),id,JSON_VALUE(details,'$.city'),JSON_VALUE(details,'$.address'),JSON_VALUE(details,'$.lat'),JSON_VALUE(details,'$.lng'),JSON_VALUE(details,'$.confirmed') IN ('true','1'),reviewedAt FROM jobs;
INSERT INTO job_reviews SELECT UUID(),id,version,JSON_VALUE(details,'$.channel') IN ('true','1'),JSON_VALUE(details,'$.light') IN ('true','1'),JSON_VALUE(details,'$.students') IN ('true','1'),'seed','Migrasi keputusan kurasi',reviewedAt FROM jobs;
INSERT INTO job_shift_options SELECT UUID(),j.id,opt.n FROM jobs j JOIN JSON_TABLE(j.details,'$.shifts[*]' COLUMNS(n FOR ORDINALITY)) opt;
INSERT INTO job_shift_windows SELECT UUID(),o.id,w.dayIndex,w.startMinute,w.endMinute,'Asia/Jakarta' FROM jobs j JOIN JSON_TABLE(j.details,'$.shifts[*]' COLUMNS(n FOR ORDINALITY,NESTED PATH '$[*]' COLUMNS(dayIndex INT PATH '$.day',startMinute INT PATH '$.start',endMinute INT PATH '$.end'))) w JOIN job_shift_options o ON o.jobId=j.id AND o.ordinal=w.n WHERE w.dayIndex IS NOT NULL;
