-- AlterTable
ALTER TABLE "calendar_integrations" ADD COLUMN     "accessTokenExpiresAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "calendar_integrations_businessId_provider_key" ON "calendar_integrations"("businessId", "provider");
