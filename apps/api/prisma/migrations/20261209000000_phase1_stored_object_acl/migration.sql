-- AlterTable
ALTER TABLE "stored_objects"
ADD COLUMN "ownerId" TEXT,
ADD COLUMN "resourceType" TEXT,
ADD COLUMN "resourceId" TEXT;

-- CreateIndex
CREATE INDEX "stored_objects_ownerId_idx" ON "stored_objects"("ownerId");

-- CreateIndex
CREATE INDEX "stored_objects_resourceType_resourceId_idx" ON "stored_objects"("resourceType", "resourceId");
