-- AlterTable
ALTER TABLE "servicenow_integrations" ADD COLUMN     "api_key_header" TEXT NOT NULL DEFAULT 'x-api-key',
ADD COLUMN     "correlation_id_header" TEXT NOT NULL DEFAULT 'x-correlation-id';
