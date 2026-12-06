CREATE TABLE `layers` (
	`id` integer PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `history_queries` (
	`id` text PRIMARY KEY NOT NULL,
	`question` text NOT NULL,
	`params` text NOT NULL,
	`status` text NOT NULL,
	`result_json` text,
	`answer` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
