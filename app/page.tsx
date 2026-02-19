"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();
  const [playerName, setPlayerName] = useState("");
  const [roomId, setRoomId] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [activeTab, setActiveTab] = useState<"join" | "create">("join");
  const [error, setError] = useState("");

  const handleCreateRoom = async () => {
    if (!playerName.trim()) {
      setError("Vui lòng nhập tên của bạn");
      return;
    }
    setIsCreating(true);
    setError("");

    try {
      const { generateRoomCode } = await import("@/lib/gameLogic");
      const { supabase } = await import("@/lib/supabase");

      const code = generateRoomCode();

      // Create room in Supabase
      const { error: roomError } = await supabase.from("rooms").insert({
        id: code,
        host_name: playerName.trim(),
        status: "waiting",
      });

      if (roomError) {
        console.error("Room creation error:", roomError);
        setError("Không thể tạo phòng. Vui lòng thử lại.");
        setIsCreating(false);
        return;
      }

      // Add host as player
      const { error: playerError } = await supabase.from("players").insert({
        room_id: code,
        name: playerName.trim(),
        is_host: true,
      });

      if (playerError) {
        console.error("Player creation error:", playerError);
        setError("Không thể tạo phòng. Vui lòng thử lại.");
        setIsCreating(false);
        return;
      }

      // Store player name in sessionStorage
      sessionStorage.setItem("playerName", playerName.trim());
      sessionStorage.setItem("isHost", "true");

      router.push(`/room/${code}`);
    } catch {
      setError("Đã xảy ra lỗi. Vui lòng thử lại.");
      setIsCreating(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!playerName.trim()) {
      setError("Vui lòng nhập tên của bạn");
      return;
    }
    if (!roomId.trim()) {
      setError("Vui lòng nhập mã phòng");
      return;
    }
    setIsJoining(true);
    setError("");

    try {
      const { supabase } = await import("@/lib/supabase");
      const code = roomId.trim().toUpperCase();

      // Check if room exists
      const { data: room, error: roomError } = await supabase
        .from("rooms")
        .select("*")
        .eq("id", code)
        .single();

      if (roomError || !room) {
        setError("Phòng không tồn tại. Kiểm tra lại mã phòng.");
        setIsJoining(false);
        return;
      }

      if (room.status !== "waiting") {
        setError("Phòng đã bắt đầu hoặc đã kết thúc.");
        setIsJoining(false);
        return;
      }

      // Check if name is taken in room
      const { data: existingPlayers } = await supabase
        .from("players")
        .select("name")
        .eq("room_id", code);

      if (existingPlayers?.some((p) => p.name === playerName.trim())) {
        setError("Tên này đã được sử dụng trong phòng. Vui lòng chọn tên khác.");
        setIsJoining(false);
        return;
      }

      // Add player
      const { error: playerError } = await supabase.from("players").insert({
        room_id: code,
        name: playerName.trim(),
        is_host: false,
      });

      if (playerError) {
        setError("Không thể vào phòng. Vui lòng thử lại.");
        setIsJoining(false);
        return;
      }

      sessionStorage.setItem("playerName", playerName.trim());
      sessionStorage.setItem("isHost", "false");

      router.push(`/room/${code}`);
    } catch {
      setError("Đã xảy ra lỗi. Vui lòng thử lại.");
      setIsJoining(false);
    }
  };

  return (
    <div className="landing-page">
      {/* Animated Background */}
      <div className="landing-bg">
        <div className="bg-orb orb-1" />
        <div className="bg-orb orb-2" />
        <div className="bg-orb orb-3" />
      </div>

      {/* Navbar */}
      <header className="landing-nav">
        <a href="/" className="nav-logo">
          <span className="wolf-icon">🐺</span>
          TGame
        </a>
        <a href="/rule" className="landing-rule-link">
          📖 Luật Chơi
        </a>
      </header>

      {/* Main Content */}
      <main className="landing-main">
        {/* Logo & Title */}
        <div className="landing-hero-text">
          <div className="landing-wolf-icon">🐺</div>
          <h1 className="landing-title">
            <span className="title-tgame">TGame</span>
            <span className="title-divider">:</span>
            <span className="title-masoi">Ma Sói</span>
          </h1>
          <p className="landing-subtitle">
            Chơi Ma Sói online cùng bạn bè — Có voice chat, quản trò tự động!
          </p>
        </div>

        {/* Action Card */}
        <div className="landing-card">
          {/* Tabs */}
          <div className="landing-tabs">
            <button
              className={`landing-tab ${activeTab === "join" ? "active" : ""}`}
              onClick={() => { setActiveTab("join"); setError(""); }}
            >
              🚪 Vào Phòng
            </button>
            <button
              className={`landing-tab ${activeTab === "create" ? "active" : ""}`}
              onClick={() => { setActiveTab("create"); setError(""); }}
            >
              ✨ Tạo Phòng
            </button>
          </div>

          {/* Name Input - shared */}
          <div className="landing-form">
            <label className="landing-label">Tên của bạn</label>
            <input
              type="text"
              className="landing-input"
              placeholder="Nhập tên hiển thị..."
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              maxLength={20}
            />

            {/* Room ID - only for join */}
            {activeTab === "join" && (
              <>
                <label className="landing-label" style={{ marginTop: 16 }}>
                  Mã phòng
                </label>
                <input
                  type="text"
                  className="landing-input room-code-input"
                  placeholder="VD: ABC123"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                  maxLength={6}
                />
              </>
            )}

            {error && <div className="landing-error">{error}</div>}

            {activeTab === "join" ? (
              <button
                className="landing-button join-btn"
                onClick={handleJoinRoom}
                disabled={isJoining}
              >
                {isJoining ? (
                  <span className="btn-loading">⏳ Đang vào...</span>
                ) : (
                  <>🚪 Vào Phòng</>
                )}
              </button>
            ) : (
              <button
                className="landing-button create-btn"
                onClick={handleCreateRoom}
                disabled={isCreating}
              >
                {isCreating ? (
                  <span className="btn-loading">⏳ Đang tạo...</span>
                ) : (
                  <>✨ Tạo Phòng Mới</>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Features */}
        <div className="landing-features">
          <div className="feature-item">
            <span className="feature-icon">🎙️</span>
            <span>Voice Chat</span>
          </div>
          <div className="feature-item">
            <span className="feature-icon">🤖</span>
            <span>Quản trò tự động</span>
          </div>
          <div className="feature-item">
            <span className="feature-icon">👥</span>
            <span>6–18 người chơi</span>
          </div>
          <div className="feature-item">
            <span className="feature-icon">📱</span>
            <span>Chơi trên mọi thiết bị</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="landing-footer">
        <p>TGame: Ma Sói — Chơi board game online cùng bạn bè</p>
        <a href="/rule">📖 Xem Luật Chơi</a>
      </footer>
    </div>
  );
}
