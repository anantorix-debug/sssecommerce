-- AlterTable
ALTER TABLE "ChatSession" ADD COLUMN     "userId" TEXT;

-- CreateIndex
CREATE INDEX "ChatSession_userId_lastAt_idx" ON "ChatSession"("userId", "lastAt");

-- AddForeignKey
ALTER TABLE "ChatSession" ADD CONSTRAINT "ChatSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

