ALTER TABLE `daily_health` ADD COLUMN `calories_resting` real;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `stress_qualifier` text;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `stress_rest_proportion` real;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `stress_low_proportion` real;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `stress_medium_proportion` real;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `stress_high_proportion` real;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `body_battery_charged` integer;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `body_battery_drained` integer;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `intensity_total` integer;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `sleep_start_local` text;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `sleep_end_local` text;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `hrv_baseline_low` integer;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `hrv_baseline_high` integer;
--> statement-breakpoint
CREATE TABLE `at_a_glance` (
	`id` integer PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`payload` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `activity_details` (
	`id` integer PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`updated_at` integer NOT NULL
);
