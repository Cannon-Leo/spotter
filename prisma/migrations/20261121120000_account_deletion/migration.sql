-- Account deletion lifecycle.
--
-- deletionRequestedAt  when the member asked for deletion
-- deletionScheduledFor when the grace period ends and the nightly sweep may purge
-- deletedAt            when the row became an anonymized financial tombstone
--
-- The Member row is deliberately not hard-deleted: Payment and LedgerEntry rows
-- are immutable financial records retained for seven years (FR-60 and the
-- payments rules). The purge deletes non-financial data and anonymizes the
-- identity fields, leaving those financial rows linked to a tombstone.
ALTER TABLE "Member" ADD COLUMN     "deletionRequestedAt" TIMESTAMP(3),
ADD COLUMN     "deletionScheduledFor" TIMESTAMP(3),
ADD COLUMN     "deletedAt" TIMESTAMP(3);

CREATE INDEX "Member_deletionScheduledFor_idx" ON "Member"("deletionScheduledFor");
CREATE INDEX "Member_deletedAt_idx" ON "Member"("deletedAt");

-- A schedule only exists when a request exists.
ALTER TABLE "Member" ADD CONSTRAINT "Member_deletion_schedule_requires_request_check"
  CHECK ("deletionScheduledFor" IS NULL OR "deletionRequestedAt" IS NOT NULL);

-- The grace period cannot end before the request was made.
ALTER TABLE "Member" ADD CONSTRAINT "Member_deletion_schedule_after_request_check"
  CHECK ("deletionScheduledFor" IS NULL OR "deletionScheduledFor" >= "deletionRequestedAt");

-- A tombstone only exists after a request and after the scheduled date.
ALTER TABLE "Member" ADD CONSTRAINT "Member_deleted_after_schedule_check"
  CHECK (
    "deletedAt" IS NULL
    OR ("deletionRequestedAt" IS NOT NULL AND "deletionScheduledFor" IS NOT NULL AND "deletedAt" >= "deletionScheduledFor")
  );
