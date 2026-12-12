-- Idempotent production variant of 0027_constellation_ai_usage.sql (Railway). Adds one new table only.
CREATE TABLE IF NOT EXISTS `constellationAiUsage` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`monthYear` varchar(7) NOT NULL,
	`usageCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `constellationAiUsage_id` PRIMARY KEY(`id`),
	CONSTRAINT `uniq_constellation_usage_user_month` UNIQUE(`userId`,`monthYear`)
);
