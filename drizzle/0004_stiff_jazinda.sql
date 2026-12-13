CREATE TABLE `circle_enrollments` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`invite_id` text NOT NULL,
	`owner` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `circle_enrollments_invite_id_unique` ON `circle_enrollments` (`invite_id`);--> statement-breakpoint
CREATE TABLE `circle_memberships` (
	`invite_id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`auth_user_id` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `circle_sessions` ADD `auth_user_id` text;