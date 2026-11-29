CREATE TABLE applicant_profiles (sessionId VARCHAR(191) PRIMARY KEY,
`first` VARCHAR(191) NULL,
`last` VARCHAR(191) NULL,
`phone` VARCHAR(191) NULL,
`email` VARCHAR(191) NULL,
`birth` DATE NULL,
`age` INT NULL,
`education` VARCHAR(191) NULL,
`level` VARCHAR(191) NULL,
`interests` VARCHAR(191) NULL,
FOREIGN KEY (sessionId) REFERENCES search_sessions(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE session_availability (sessionId VARCHAR(191) NOT NULL, ordinal INT NOT NULL, dayIndex INT NOT NULL, startMinute INT NOT NULL, endMinute INT NOT NULL, PRIMARY KEY(sessionId,ordinal), FOREIGN KEY(sessionId) REFERENCES search_sessions(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT INTO applicant_profiles SELECT id,JSON_VALUE(profile,'$.first'),JSON_VALUE(profile,'$.last'),JSON_VALUE(profile,'$.phone'),JSON_VALUE(profile,'$.email'),JSON_VALUE(profile,'$.birth'),JSON_VALUE(profile,'$.age'),JSON_VALUE(profile,'$.education'),JSON_VALUE(profile,'$.level'),JSON_VALUE(profile,'$.interests') FROM search_sessions;
INSERT INTO session_availability SELECT s.id,w.n,w.d,w.a,w.b FROM search_sessions s JOIN JSON_TABLE(s.profile,'$.slots[*]' COLUMNS(n FOR ORDINALITY,d INT PATH '$.day',a INT PATH '$.start',b INT PATH '$.end')) w;
ALTER TABLE search_sessions DROP COLUMN profile;
