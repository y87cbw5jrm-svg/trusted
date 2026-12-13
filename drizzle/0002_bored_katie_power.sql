CREATE TABLE `waitlist` (
	`email` text PRIMARY KEY NOT NULL,
	`consent_at` integer NOT NULL,
	`source` text NOT NULL
);
