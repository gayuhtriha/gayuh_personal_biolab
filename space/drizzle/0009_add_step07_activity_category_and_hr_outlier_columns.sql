ALTER TABLE `activities` ADD COLUMN `kategori` text;
--> statement-breakpoint
ALTER TABLE `activities` ADD COLUMN `kategori_label` text;
--> statement-breakpoint
ALTER TABLE `activities` ADD COLUMN `tampilan` text;
--> statement-breakpoint
ALTER TABLE `activities` ADD COLUMN `hr_outlier` integer;
--> statement-breakpoint
ALTER TABLE `activities` ADD COLUMN `hr_outlier_peak` real;
--> statement-breakpoint
ALTER TABLE `activities` ADD COLUMN `avg_cadence_spm` real;
--> statement-breakpoint
ALTER TABLE `activities` ADD COLUMN `avg_power` real;
--> statement-breakpoint
ALTER TABLE `daily_health` ADD COLUMN `hr_outlier` integer;
