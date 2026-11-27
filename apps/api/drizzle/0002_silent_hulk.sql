CREATE TABLE `decision_traces` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`label` text NOT NULL,
	`manifest` text NOT NULL,
	`events` text NOT NULL,
	`trace_hash` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `decision_trace_tenant_idx` ON `decision_traces` (`tenant_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `evidence_sources` (
	`key` text PRIMARY KEY NOT NULL,
	`tenant_id` text NOT NULL,
	`source_id` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`text` text NOT NULL,
	`content_hash` text NOT NULL,
	`parser_version` text NOT NULL,
	`captured_at` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `evidence_source_tenant_idx` ON `evidence_sources` (`tenant_id`,`source_id`);--> statement-breakpoint
CREATE INDEX `evidence_source_created_idx` ON `evidence_sources` (`tenant_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `evidence_units` (
	`id` text PRIMARY KEY NOT NULL,
	`unit_id` text NOT NULL,
	`tenant_id` text NOT NULL,
	`source_id` text NOT NULL,
	`text` text NOT NULL,
	`pointer` text NOT NULL,
	`version` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `evidence_unit_tenant_idx` ON `evidence_units` (`tenant_id`,`source_id`);--> statement-breakpoint
CREATE INDEX `evidence_unit_lookup_idx` ON `evidence_units` (`tenant_id`,`unit_id`);