-- AlterTable
ALTER TABLE "prompts" ADD COLUMN     "gmud" TEXT;

-- CreateTable
CREATE TABLE "servicenow_integrations" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "sts_url" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "secret_manager_arn" TEXT NOT NULL,
    "change_api_url" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "servicenow_integrations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "servicenow_integrations_org_id_key" ON "servicenow_integrations"("org_id");

-- AddForeignKey
ALTER TABLE "servicenow_integrations" ADD CONSTRAINT "servicenow_integrations_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
