CREATE TABLE `matches` (
	`user_a_id` integer NOT NULL,
	`user_b_id` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	PRIMARY KEY(`user_a_id`, `user_b_id`),
	FOREIGN KEY (`user_a_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_b_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "matches_ordered_pair" CHECK("matches"."user_a_id" < "matches"."user_b_id")
);
--> statement-breakpoint
CREATE INDEX `matches_user_b_idx` ON `matches` (`user_b_id`);--> statement-breakpoint
CREATE TABLE `profiles` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`age` integer NOT NULL,
	`photo_url` text NOT NULL,
	`bio` text NOT NULL,
	`location` text NOT NULL,
	`interests` text NOT NULL,
	CONSTRAINT "profiles_age_adult" CHECK("profiles"."age" >= 18)
);
--> statement-breakpoint
CREATE TABLE `swipes` (
	`swiper_id` integer NOT NULL,
	`target_id` integer NOT NULL,
	`action` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	PRIMARY KEY(`swiper_id`, `target_id`),
	FOREIGN KEY (`swiper_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`target_id`) REFERENCES `profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "swipes_not_self" CHECK("swipes"."swiper_id" <> "swipes"."target_id"),
	CONSTRAINT "swipes_action" CHECK("swipes"."action" in ('like', 'pass'))
);
--> statement-breakpoint
CREATE INDEX `swipes_target_idx` ON `swipes` (`target_id`);