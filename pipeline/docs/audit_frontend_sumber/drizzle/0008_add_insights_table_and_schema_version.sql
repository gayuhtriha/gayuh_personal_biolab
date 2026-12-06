CREATE TABLE `insights` (
	`id` integer PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `snapshot_meta` ADD COLUMN `schema_version` integer;
