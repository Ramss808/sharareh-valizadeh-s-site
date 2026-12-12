ALTER TABLE articles ADD COLUMN title_en TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE articles ADD COLUMN category_en TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE articles ADD COLUMN summary_en TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE articles ADD COLUMN body_en TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE videos ADD COLUMN title_en TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE videos ADD COLUMN description_en TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE events ADD COLUMN title_en TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE events ADD COLUMN description_en TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE events ADD COLUMN venue_en TEXT NOT NULL DEFAULT '';
