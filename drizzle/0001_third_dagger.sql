CREATE TABLE `circle_invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `circle_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`invite_id` text NOT NULL,
	`expires` integer NOT NULL,
	`preview` integer DEFAULT false NOT NULL
);
