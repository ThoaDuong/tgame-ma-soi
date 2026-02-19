-- =============================================
-- TGame: Ma Sói — Supabase Database Schema
-- =============================================
-- Chạy script này trong Supabase SQL Editor
-- Dashboard > SQL Editor > New Query > Paste & Run

-- 1. Bảng ROOMS (Phòng chơi)
CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,                           -- Mã phòng 6 ký tự (VD: "ABC123")
  host_name TEXT NOT NULL,                       -- Tên người tạo phòng
  status TEXT NOT NULL DEFAULT 'waiting'          -- waiting | playing | finished
    CHECK (status IN ('waiting', 'playing', 'finished')),
  min_players INT DEFAULT 6,
  max_players INT DEFAULT 18,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Bảng PLAYERS (Người chơi trong phòng)
CREATE TABLE IF NOT EXISTS players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT,                                      -- ID vai trò (seer, werewolf, etc.)
  is_host BOOLEAN DEFAULT FALSE,
  is_alive BOOLEAN DEFAULT TRUE,
  is_ready BOOLEAN DEFAULT FALSE,                 -- Trạng thái sẵn sàng
  joined_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(room_id, name)                          -- Mỗi tên chỉ dùng 1 lần trong phòng
);

-- 3. Bảng GAME_STATES (Trạng thái game hiện tại)
CREATE TABLE IF NOT EXISTS game_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE UNIQUE,
  phase TEXT NOT NULL DEFAULT 'night'
    CHECK (phase IN ('night', 'day', 'vote', 'end')),
  round INT DEFAULT 1,
  current_targets JSONB DEFAULT '{}',            -- Mục tiêu hiện tại (sói cắn ai, etc.)
  night_results JSONB DEFAULT '{}',              -- Kết quả đêm
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Bảng GAME_ACTIONS (Log hành động trong game)
CREATE TABLE IF NOT EXISTS game_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  player_id UUID REFERENCES players(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,                     -- bite, protect, seer, vote, etc.
  target_id UUID REFERENCES players(id) ON DELETE SET NULL,
  phase TEXT NOT NULL,
  round INT NOT NULL,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Bảng GAME_HISTORY (Lịch sử game đã hoàn thành)
CREATE TABLE IF NOT EXISTS game_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id TEXT NOT NULL,
  winner TEXT,                                   -- villager | werewolf | solo
  total_rounds INT,
  player_count INT,
  duration_seconds INT,
  ended_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Bảng PLAYER_STATS (Thống kê người chơi)
CREATE TABLE IF NOT EXISTS player_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_name TEXT NOT NULL,
  game_id UUID REFERENCES game_history(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  faction TEXT NOT NULL,
  survived BOOLEAN DEFAULT FALSE,
  won BOOLEAN DEFAULT FALSE
);

-- =============================================
-- Indexes cho performance
-- =============================================
CREATE INDEX IF NOT EXISTS idx_players_room ON players(room_id);
CREATE INDEX IF NOT EXISTS idx_game_states_room ON game_states(room_id);
CREATE INDEX IF NOT EXISTS idx_game_actions_room ON game_actions(room_id);
CREATE INDEX IF NOT EXISTS idx_player_stats_name ON player_stats(player_name);

-- =============================================
-- Enable Realtime cho các bảng cần thiết
-- =============================================
ALTER PUBLICATION supabase_realtime ADD TABLE rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE players;
ALTER PUBLICATION supabase_realtime ADD TABLE game_states;

-- =============================================
-- Row Level Security (RLS)
-- Cho phép tất cả truy cập trong giai đoạn dev
-- =============================================
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE player_stats ENABLE ROW LEVEL SECURITY;

-- Policy: Cho phép tất cả (development)
CREATE POLICY "Allow all for rooms" ON rooms FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for players" ON players FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for game_states" ON game_states FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for game_actions" ON game_actions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for game_history" ON game_history FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for player_stats" ON player_stats FOR ALL USING (true) WITH CHECK (true);

-- ✅ Done! Bạn đã sẵn sàng chơi TGame: Ma Sói
