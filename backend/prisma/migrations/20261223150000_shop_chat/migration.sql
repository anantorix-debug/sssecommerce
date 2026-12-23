-- CreateEnum
CREATE TYPE "ChatSource" AS ENUM ('AI', 'GUIDED', 'TAUGHT');

-- CreateTable
CREATE TABLE "ChatSession" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatExchange" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "source" "ChatSource" NOT NULL,
    "unanswered" BOOLEAN NOT NULL DEFAULT false,
    "reviewedAt" TIMESTAMP(3),
    "taughtAnswerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatExchange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatAnswer" (
    "id" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "phrases" TEXT[],
    "answer" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updatedByEmail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChatAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChatSession_lastAt_idx" ON "ChatSession"("lastAt");

-- CreateIndex
CREATE INDEX "ChatExchange_sessionId_createdAt_idx" ON "ChatExchange"("sessionId", "createdAt");

-- CreateIndex
CREATE INDEX "ChatExchange_unanswered_reviewedAt_createdAt_idx" ON "ChatExchange"("unanswered", "reviewedAt", "createdAt");

-- CreateIndex
CREATE INDEX "ChatAnswer_active_updatedAt_idx" ON "ChatAnswer"("active", "updatedAt");

-- AddForeignKey
ALTER TABLE "ChatExchange" ADD CONSTRAINT "ChatExchange_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatExchange" ADD CONSTRAINT "ChatExchange_taughtAnswerId_fkey" FOREIGN KEY ("taughtAnswerId") REFERENCES "ChatAnswer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

