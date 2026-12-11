-- Phase 3: Kanban Boards (boardRank, TeamBoard, TeamBoardColumn)

ALTER TABLE "project_tasks"
  ADD COLUMN IF NOT EXISTS "boardRank" TEXT NOT NULL DEFAULT 'n';

CREATE INDEX IF NOT EXISTS "project_tasks_teamId_status_boardRank_idx"
  ON "project_tasks"("teamId", "status", "boardRank");
CREATE INDEX IF NOT EXISTS "project_tasks_projectId_status_boardRank_idx"
  ON "project_tasks"("projectId", "status", "boardRank");

CREATE TABLE IF NOT EXISTS "team_boards" (
  "id" TEXT NOT NULL,
  "teamId" TEXT NOT NULL,
  "name" TEXT NOT NULL DEFAULT 'Default Board',
  "isDefault" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "team_boards_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "team_boards_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "project_teams"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "team_boards_teamId_idx" ON "team_boards"("teamId");

CREATE TABLE IF NOT EXISTS "team_board_columns" (
  "id" TEXT NOT NULL,
  "boardId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "mappedStatus" "TaskStatus" NOT NULL,
  "orderIndex" INTEGER NOT NULL DEFAULT 0,
  "wipLimit" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "team_board_columns_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "team_board_columns_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "team_boards"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "team_board_columns_boardId_orderIndex_idx"
  ON "team_board_columns"("boardId", "orderIndex");
