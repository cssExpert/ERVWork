ALTER TABLE "issues" ADD COLUMN "description_doc" JSONB;
ALTER TABLE "issue_comments" ADD COLUMN "body_doc" JSONB;

CREATE TABLE "issue_attachments" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "issue_id" UUID NOT NULL,
    "uploader_user_id" UUID NOT NULL,
    "uploader_name" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "image_type" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "issue_attachments_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "issue_attachments_issue_id_id_idx" ON "issue_attachments"("issue_id", "id");
ALTER TABLE "issue_attachments" ADD CONSTRAINT "issue_attachments_organization_id_issue_id_fkey" FOREIGN KEY ("organization_id", "issue_id") REFERENCES "issues"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Tenant isolation (ADR-002). Files are added and removed, never changed.
GRANT SELECT, INSERT, DELETE ON "issue_attachments" TO app_tenant;
ALTER TABLE "issue_attachments" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "issue_attachments" TO app_tenant USING (organization_id = app_current_organization()) WITH CHECK (organization_id = app_current_organization());
