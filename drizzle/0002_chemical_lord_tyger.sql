ALTER TABLE "payments" ADD COLUMN "bot_message_id" varchar(128);--> statement-breakpoint
CREATE UNIQUE INDEX "payments_bot_message_id_uq" ON "payments" USING btree ("bot_message_id");