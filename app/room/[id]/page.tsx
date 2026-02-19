"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Player, RoleConfig } from "@/lib/types";
import dynamic from "next/dynamic";
import GameSettings from "@/components/GameSettings";

// Lazy-load VoiceChat (uses browser APIs)
const VoiceChat = dynamic(() => import("@/components/VoiceChat"), {
    ssr: false,
    loading: () => (
        <div className="p-5 bg-white/[0.03] border border-white/[0.08] rounded-2xl backdrop-blur-sm">
            <div className="text-sm font-semibold text-gray-300" style={{ fontFamily: "'Cinzel', serif" }}>
                🎙️ Voice Chat
            </div>
            <p className="text-gray-500 text-sm mt-2">Đang tải...</p>
        </div>
    ),
});

export default function RoomLobby() {
    const params = useParams();
    const router = useRouter();
    const roomId = params.id as string;

    const [players, setPlayers] = useState<Player[]>([]);
    const [isHost, setIsHost] = useState(false);
    const [playerName, setPlayerName] = useState("");
    const [copied, setCopied] = useState(false);
    const [loading, setLoading] = useState(true);
    const [starting, setStarting] = useState(false);
    const [kickingId, setKickingId] = useState<string | null>(null);
    const [roleConfig, setRoleConfig] = useState<RoleConfig>({
        werewolfCount: 1,
        enabledRoles: [],
    });

    // Load initial data
    const loadRoom = useCallback(async () => {
        const name = sessionStorage.getItem("playerName");
        const host = sessionStorage.getItem("isHost") === "true";

        if (!name) {
            router.push("/");
            return;
        }

        setPlayerName(name);
        setIsHost(host);

        // Check if room exists
        const { data: room } = await supabase
            .from("rooms")
            .select("*")
            .eq("id", roomId)
            .single();

        if (!room) {
            alert("Phòng không tồn tại!");
            router.push("/");
            return;
        }

        // If game already playing, redirect
        if (room.status === "playing") {
            router.push(`/room/${roomId}/game`);
            return;
        }

        // Fetch players
        const { data: existingPlayers } = await supabase
            .from("players")
            .select("*")
            .eq("room_id", roomId)
            .order("joined_at", { ascending: true });

        if (existingPlayers) {
            setPlayers(existingPlayers);
        }

        setLoading(false);
    }, [roomId, router]);

    useEffect(() => {
        loadRoom();
    }, [loadRoom]);

    // Subscribe to realtime changes
    useEffect(() => {
        const channel = supabase
            .channel(`room-${roomId}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "players",
                    filter: `room_id=eq.${roomId}`,
                },
                (payload) => {
                    // Check if this player was kicked
                    if (payload.eventType === "DELETE") {
                        const deleted = payload.old as Partial<Player>;
                        const name = sessionStorage.getItem("playerName");
                        if (deleted.name === name) {
                            alert("Bạn đã bị kick khỏi phòng!");
                            sessionStorage.removeItem("playerName");
                            sessionStorage.removeItem("isHost");
                            router.push("/");
                            return;
                        }
                    }

                    // Reload players on any change
                    supabase
                        .from("players")
                        .select("*")
                        .eq("room_id", roomId)
                        .order("joined_at", { ascending: true })
                        .then(({ data }) => {
                            if (data) setPlayers(data);
                        });
                }
            )
            .on(
                "postgres_changes",
                {
                    event: "UPDATE",
                    schema: "public",
                    table: "rooms",
                    filter: `id=eq.${roomId}`,
                },
                (payload) => {
                    // If game started, redirect to game page
                    if (
                        payload.new &&
                        (payload.new as { status: string }).status === "playing"
                    ) {
                        router.push(`/room/${roomId}/game`);
                    }
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [roomId, router]);

    const copyRoomCode = () => {
        navigator.clipboard.writeText(roomId);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleKickPlayer = async (player: Player) => {
        if (!isHost || player.is_host) return;
        setKickingId(player.id);

        try {
            await supabase
                .from("players")
                .delete()
                .eq("id", player.id);
        } catch (err) {
            console.error("Kick error:", err);
        }

        setKickingId(null);
    };

    // Toggle ready status
    const [readying, setReadying] = useState(false);
    const handleToggleReady = async () => {
        const me = players.find((p) => p.name === playerName);
        if (!me || readying) return;
        setReadying(true);
        try {
            await supabase
                .from("players")
                .update({ is_ready: !me.is_ready })
                .eq("id", me.id);
        } finally {
            setReadying(false);
        }
    };

    const handleStartGame = async () => {
        if (players.length < 4) return;

        // Check all non-host players are ready
        const nonHostPlayers = players.filter((p) => !p.is_host);
        const allReady = nonHostPlayers.every((p) => p.is_ready);
        if (!allReady) {
            alert("Chưa tất cả người chơi sẵn sàng!");
            return;
        }

        // Validate role config
        const { validateRoleConfig } = await import("@/lib/gameLogic");
        const validationError = validateRoleConfig(players.length, roleConfig);
        if (validationError) {
            alert(validationError);
            return;
        }

        setStarting(true);

        try {
            const { assignRolesFromConfig } = await import("@/lib/gameLogic");

            // Assign roles from host config
            const { assignments, thiefExtraCards } = assignRolesFromConfig(players, roleConfig);

            // Update each player's role + reset ready/alive
            for (const [playerId, roleId] of assignments) {
                await supabase
                    .from("players")
                    .update({ role: roleId, is_ready: false, is_alive: true })
                    .eq("id", playerId);
            }

            // Create game state with original role assignments stored in night_results JSONB
            const roleMap: Record<string, string> = {};
            for (const [playerId, roleId] of assignments) {
                roleMap[playerId] = roleId;
            }

            await supabase.from("game_states").insert({
                room_id: roomId,
                phase: "night",
                round: 1,
                night_results: {
                    role_assignments: roleMap,
                    ...(thiefExtraCards.length > 0 ? { thief_extra_cards: thiefExtraCards } : {}),
                },
            });
            // Update room status
            await supabase
                .from("rooms")
                .update({ status: "playing" })
                .eq("id", roomId);

            router.push(`/room/${roomId}/game`);
        } catch (err) {
            console.error("Start game error:", err);
            alert("Lỗi khi bắt đầu game. Hãy thử lại.");
            setStarting(false);
        }
    };

    const handleLeaveRoom = async () => {
        // Remove this player
        await supabase
            .from("players")
            .delete()
            .eq("room_id", roomId)
            .eq("name", playerName);

        // If this player is host, transfer host to next player
        if (isHost) {
            const otherPlayers = players.filter((p) => p.name !== playerName);

            if (otherPlayers.length > 0) {
                const newHost = otherPlayers[0];
                await supabase
                    .from("players")
                    .update({ is_host: true })
                    .eq("id", newHost.id);

                await supabase
                    .from("rooms")
                    .update({ host_name: newHost.name })
                    .eq("id", roomId);
            } else {
                await supabase.from("rooms").delete().eq("id", roomId);
            }
        }

        sessionStorage.removeItem("playerName");
        sessionStorage.removeItem("isHost");
        router.push("/");
    };

    // Derived state
    const myPlayer = players.find((p) => p.name === playerName);
    const nonHostPlayers = players.filter((p) => !p.is_host);
    const allReady = nonHostPlayers.length > 0 && nonHostPlayers.every((p) => p.is_ready);
    const readyCount = nonHostPlayers.filter((p) => p.is_ready).length;

    if (loading) {
        return (
            <div className="landing-page">
                <div className="landing-bg">
                    <div className="bg-orb orb-1" />
                    <div className="bg-orb orb-2" />
                </div>
                <main className="landing-main">
                    <div className="landing-wolf-icon">🐺</div>
                    <p style={{ color: "var(--text-secondary)", marginTop: 16 }}>
                        Đang tải phòng...
                    </p>
                </main>
            </div>
        );
    }

    return (
        <div className="lobby-page">
            {/* Animated BG */}
            <div className="landing-bg">
                <div className="bg-orb orb-1" />
                <div className="bg-orb orb-2" />
                <div className="bg-orb orb-3" />
            </div>

            {/* Nav */}
            <header className="lobby-nav">
                <a href="/" className="nav-logo">
                    <span className="wolf-icon">🐺</span>
                    TGame: Ma Sói
                </a>
                <span
                    style={{
                        color: "var(--text-secondary)",
                        fontSize: "0.9rem",
                    }}
                >
                    Phòng chờ
                </span>
            </header>

            {/* Main */}
            <div className="lobby-main">
                {/* Left - Player List */}
                <div className="lobby-players-panel">
                    <div className="lobby-panel-title">
                        👥 Người Chơi
                        <span className="player-count-badge">{players.length}</span>
                    </div>

                    <div className="player-list">
                        {players.map((player) => (
                            <div key={player.id} className="player-item">
                                <div className="player-avatar">
                                    {player.name.charAt(0).toUpperCase()}
                                </div>
                                <span className="player-name">
                                    {player.name}
                                    {player.name === playerName && " (Bạn)"}
                                </span>
                                {player.is_host && (
                                    <span className="host-badge">👑 HOST</span>
                                )}
                                {/* Ready indicator for non-host */}
                                {!player.is_host && (
                                    <span style={{
                                        fontSize: "0.7rem",
                                        padding: "2px 8px",
                                        borderRadius: 100,
                                        background: player.is_ready ? "rgba(34, 197, 94, 0.15)" : "rgba(250, 204, 21, 0.15)",
                                        color: player.is_ready ? "#22c55e" : "#facc15",
                                        border: `1px solid ${player.is_ready ? "rgba(34, 197, 94, 0.3)" : "rgba(250, 204, 21, 0.3)"}`,
                                        fontWeight: 600,
                                    }}>
                                        {player.is_ready ? "✅ Sẵn sàng" : "⏳ Chưa sẵn sàng"}
                                    </span>
                                )}
                                <span className="online-dot" />
                                {/* Kick button for host */}
                                {isHost && !player.is_host && (
                                    <button
                                        className="kick-btn"
                                        onClick={() => handleKickPlayer(player)}
                                        disabled={kickingId === player.id}
                                        title={`Kick ${player.name}`}
                                    >
                                        {kickingId === player.id ? "..." : "✕"}
                                    </button>
                                )}
                            </div>
                        ))}

                        {players.length === 0 && (
                            <p
                                style={{
                                    color: "var(--text-muted)",
                                    textAlign: "center",
                                    padding: 32,
                                }}
                            >
                                Chưa có ai trong phòng...
                            </p>
                        )}
                    </div>

                    {players.length < 4 && (
                        <div className="min-players-warning">
                            ⚠️ Cần tối thiểu 4 người chơi (còn thiếu{" "}
                            {4 - players.length})
                        </div>
                    )}
                </div>

                {/* Right - Room Info + Voice */}
                <div className="lobby-info-panel">
                    {/* Room Code */}
                    <div className="room-code-card">
                        <div className="room-code-label">Mã Phòng</div>
                        <div className="room-code-value">{roomId}</div>
                        <button className="copy-code-btn" onClick={copyRoomCode}>
                            {copied ? "✅ Đã copy!" : "📋 Copy mã phòng"}
                        </button>
                    </div>

                    {/* Voice Chat */}
                    <VoiceChat
                        channelName={`tgame-${roomId}`}
                        playerName={playerName}
                    />

                    {/* Ready Toggle for non-host */}
                    {!isHost && myPlayer && (
                        <button
                            onClick={handleToggleReady}
                            disabled={readying}
                            style={{
                                width: "100%",
                                padding: "14px 0",
                                borderRadius: 14,
                                border: `1px solid ${myPlayer.is_ready ? "rgba(34, 197, 94, 0.4)" : "rgba(250, 204, 21, 0.4)"}`,
                                background: myPlayer.is_ready
                                    ? "rgba(34, 197, 94, 0.1)"
                                    : "rgba(250, 204, 21, 0.1)",
                                color: myPlayer.is_ready ? "#22c55e" : "#facc15",
                                fontWeight: 700,
                                fontSize: "1rem",
                                cursor: readying ? "wait" : "pointer",
                                fontFamily: "'Cinzel', serif",
                                transition: "all 0.3s ease",
                                opacity: readying ? 0.6 : 1,
                            }}
                        >
                            {readying ? "⏳ Đang xử lý..." : myPlayer.is_ready ? "✅ Đã sẵn sàng — Bấm để huỷ" : "🙋 Bấm để sẵn sàng"}
                        </button>
                    )}

                    {/* Actions */}
                    {isHost ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                            {/* Game Settings */}
                            <GameSettings
                                playerCount={players.length}
                                onConfigChange={setRoleConfig}
                            />

                            <button
                                className="start-game-btn"
                                onClick={handleStartGame}
                                disabled={players.length < 4 || starting || !allReady}
                                style={{
                                    opacity: (!allReady || players.length < 4) ? 0.4 : 1,
                                }}
                            >
                                {starting
                                    ? "⏳ Đang phân vai..."
                                    : `🎮 Bắt Đầu Game (${players.length} người)`}
                            </button>
                            {!allReady && players.length >= 4 && (
                                <div style={{
                                    textAlign: "center",
                                    fontSize: "0.8rem",
                                    color: "#facc15",
                                    padding: "4px 0",
                                }}>
                                    ⏳ Đang chờ {nonHostPlayers.length - readyCount}/{nonHostPlayers.length} người sẵn sàng
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="waiting-text">
                            ⏳ Đang chờ host bắt đầu game...
                        </div>
                    )}

                    <button className="leave-btn" onClick={handleLeaveRoom}>
                        🚪 Rời Phòng
                    </button>
                </div>
            </div>
        </div>
    );
}
