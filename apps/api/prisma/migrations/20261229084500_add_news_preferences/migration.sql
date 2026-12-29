-- AlterTable
ALTER TABLE "users"
ADD COLUMN "news_sources" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "interest_keywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
