/*
  Warnings:

  - You are about to drop the column `caption` on the `Reel` table. All the data in the column will be lost.
  - You are about to drop the column `createdAt` on the `Reel` table. All the data in the column will be lost.
  - You are about to drop the column `likes` on the `Reel` table. All the data in the column will be lost.
  - You are about to drop the column `shortcode` on the `Reel` table. All the data in the column will be lost.
  - You are about to drop the column `tags` on the `Reel` table. All the data in the column will be lost.
  - You are about to drop the column `videoUrl` on the `Reel` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[url]` on the table `Reel` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `extractedContent` to the `Reel` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Reel_shortcode_key";

-- AlterTable
ALTER TABLE "Reel" DROP COLUMN "caption",
DROP COLUMN "createdAt",
DROP COLUMN "likes",
DROP COLUMN "shortcode",
DROP COLUMN "tags",
DROP COLUMN "videoUrl",
ADD COLUMN     "extractedContent" JSONB NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Reel_url_key" ON "Reel"("url");
