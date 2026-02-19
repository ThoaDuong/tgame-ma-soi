"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { supabase } from "@/lib/supabase";
import type { Player, GameState } from "@/lib/types";
import { ROLES } from "@/lib/roleConfig";
import {
    resolveNight,
    resolveVotes,
    checkWin,
    advanceToDay,
    advanceToVote,
    advanceToNight,
    endGame,
    submitNightAction,
    submitVote,
    getNightRoles,
} from "@/lib/gameEngine";
import type { NightActions, NightResult } from "@/lib/gameEngine";
import RoleCard from "@/components/RoleCard";

const VoiceChat = dynamic(() => import("@/components/VoiceChat"), { ssr: false });

export default function GamePage() {
    const params = useParams();
    const router = useRouter();
    const roomId = params.id as string;

    const [players, setPlayers] = useState<Player[]>([]);
    const [gameState, setGameState] = useState<GameState | null>(null);
    const [playerName, setPlayerName] = useState("");
    const [isHost, setIsHost] = useState(false);
    const [myRole, setMyRole] = useState<string | null>(null);
    const [showRole, setShowRole] = useState(true);

    const [selectedTarget, setSelectedTarget] = useState<string[]>([]);
    const [actionSubmitted, setActionSubmitted] = useState(false);
    const [voteTarget, setVoteTarget] = useState<string | null>(null);
    const [voteSubmitted, setVoteSubmitted] = useState(false);
    const [announcement, setAnnouncement] = useState("");
    const [timer, setTimer] = useState(0);
    const [copied, setCopied] = useState(false);
    const [cancellingGame, setCancellingGame] = useState(false);
    const [showRoleInfo, setShowRoleInfo] = useState(false);

    const phase = gameState?.phase || "loading";
    const round = gameState?.round || 1;

    // Load game data
    const loadGameData = useCallback(async () => {
        const name = sessionStorage.getItem("playerName");
        const host = sessionStorage.getItem("isHost") === "true";
        if (!name) { router.push("/"); return; }
        setPlayerName(name);
        setIsHost(host);

        const { data: gamePlayers } = await supabase
            .from("players").select("*").eq("room_id", roomId);
        if (gamePlayers) {
            setPlayers(gamePlayers);
            const me = gamePlayers.find((p) => p.name === name);
            if (me?.role) setMyRole(me.role);
        }

        const { data: gs } = await supabase
            .from("game_states").select("*").eq("room_id", roomId).single();
        if (gs) {
            setGameState(gs as GameState);
            const results = gs.night_results as Record<string, unknown>;
            if (results?.message) setAnnouncement(results.message as string);
        }
    }, [roomId, router]);

    useEffect(() => { loadGameData(); }, [loadGameData]);

    // Realtime subscriptions
    useEffect(() => {
        const channel = supabase
            .channel(`game-${roomId}`)
            .on("postgres_changes", { event: "*", schema: "public", table: "game_states", filter: `room_id=eq.${roomId}` },
                (payload) => {
                    const newState = payload.new as GameState;
                    if (newState) {
                        setGameState(newState);
                        setActionSubmitted(false);
                        setVoteSubmitted(false);
                        setSelectedTarget([]);
                        setVoteTarget(null);
                        const results = newState.night_results as Record<string, unknown>;
                        if (results?.message) setAnnouncement(results.message as string);
                        if (results?.winner) {
                            setAnnouncement(results.winner === "werewolf"
                                ? "🐺 Phe Ma Sói chiến thắng! Sói đã áp đảo dân làng."
                                : "🏘️ Phe Dân Làng chiến thắng! Tất cả Ma Sói đã bị tiêu diệt."
                            );
                        }
                    }
                })
            .on("postgres_changes", { event: "*", schema: "public", table: "players", filter: `room_id=eq.${roomId}` },
                () => {
                    supabase.from("players").select("*").eq("room_id", roomId)
                        .then(({ data }) => { if (data) setPlayers(data); });
                })
            .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${roomId}` },
                (payload) => {
                    // If host cancelled game → room back to waiting → redirect to lobby
                    if (payload.new && (payload.new as { status: string }).status === "waiting") {
                        router.push(`/room/${roomId}`);
                    }
                })
            .subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [roomId]);

    // Phase timers
    useEffect(() => {
        if (phase === "day") setTimer(120);
        else if (phase === "vote") setTimer(30);
        else if (phase === "night") setTimer(45);
        else setTimer(0);
    }, [phase, round]);

    useEffect(() => {
        if (timer <= 0) return;
        const interval = setInterval(() => {
            setTimer((t) => { if (t <= 1) { clearInterval(interval); return 0; } return t - 1; });
        }, 1000);
        return () => clearInterval(interval);
    }, [timer]);

    useEffect(() => {
        if (showRole && myRole) {
            const t = setTimeout(() => setShowRole(false), 8000);
            return () => clearTimeout(t);
        }
    }, [showRole, myRole]);

    // HOST ACTIONS
    const handleResolveNight = async () => {
        if (!isHost || !gameState) return;
        const targets = (gameState.current_targets || {}) as Record<string, string | boolean | null>;
        const actions: NightActions = {
            wolfTarget: (targets.wolfTarget as string) || null,
            guardTarget: (targets.guardTarget as string) || null,
            seerTarget: (targets.seerTarget as string) || null,
            witchSave: (targets.witchSave as boolean) || false,
            witchKill: (targets.witchKill as string) || null,
            hunterTarget: null,
            piperTargets: (targets.piperTargets as unknown as string[]) || null,
            thiefChoice: (targets.thiefChoice as string) || null,
        };
        const result: NightResult = resolveNight(actions, players);
        await advanceToDay(roomId, result);
        const updatedPlayers = players.map((p) =>
            result.killed.includes(p.id) ? { ...p, is_alive: false } : p
        );
        const win = checkWin(updatedPlayers);
        if (win.winner) setTimeout(() => endGame(roomId, win.winner!), 2000);
    };

    const handleAdvanceToVote = async () => { if (!isHost) return; await advanceToVote(roomId); };

    const handleResolveVotes = async () => {
        if (!isHost || !gameState) return;
        const votes = (gameState.current_targets || {}) as Record<string, string>;
        const result = resolveVotes(votes, players);
        if (result.target) {
            await supabase.from("players").update({ is_alive: false }).eq("id", result.target);
        }
        setAnnouncement(result.message);
        const updatedPlayers = players.map((p) =>
            p.id === result.target ? { ...p, is_alive: false } : p
        );
        const win = checkWin(updatedPlayers);
        if (win.winner) setTimeout(() => endGame(roomId, win.winner!), 2000);
        else setTimeout(() => advanceToNight(roomId, round), 3000);
    };

    // HOST: Cancel game and return everyone to lobby
    const handleCancelGame = async () => {
        if (!isHost || cancellingGame) return;
        if (!confirm("Bạn có chắc muốn kết thúc game và đưa mọi người về sảnh chờ?")) return;
        setCancellingGame(true);
        try {
            // Reset all players: alive, no role, not ready
            await supabase
                .from("players")
                .update({ is_alive: true, role: null, is_ready: false })
                .eq("room_id", roomId);

            // Delete game state
            await supabase.from("game_states").delete().eq("room_id", roomId);

            // Set room back to waiting
            await supabase
                .from("rooms")
                .update({ status: "waiting" })
                .eq("id", roomId);

            router.push(`/room/${roomId}`);
        } catch (err) {
            console.error("Cancel game error:", err);
            setCancellingGame(false);
        }
    };

    const copyRoomCode = () => {
        navigator.clipboard.writeText(roomId);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    // PLAYER DATA
    const myPlayer = players.find((p) => p.name === playerName);
    const roleInfo = myRole ? ROLES[myRole] : null;
    const alivePlayers = players.filter((p) => p.is_alive);
    const deadPlayers = players.filter((p) => !p.is_alive);

    const handleNightAction = async () => {
        if (!myRole || selectedTarget.length === 0 || actionSubmitted) return;
        let actionKey = "";
        if (myRole === "werewolf" || myRole === "alpha_wolf") actionKey = "wolfTarget";
        else if (myRole === "guard") actionKey = "guardTarget";
        else if (myRole === "seer") actionKey = "seerTarget";
        else if (myRole === "witch") actionKey = "witchKill";
        else if (myRole === "piper") actionKey = "piperTargets";
        else return;

        // Piper submits array, others submit single value
        const value = myRole === "piper" ? selectedTarget : selectedTarget[0];
        await submitNightAction(roomId, actionKey, value);
        setActionSubmitted(true);
    };

    // Thief: choose one of 2 extra cards to become that role
    const handleThiefChoice = async (chosenRoleId: string) => {
        if (!myPlayer || actionSubmitted) return;
        await submitNightAction(roomId, "thiefChoice", chosenRoleId);
        // Swap role in DB
        await supabase
            .from("players")
            .update({ role: chosenRoleId })
            .eq("id", myPlayer.id);
        setMyRole(chosenRoleId);
        setActionSubmitted(true);
    };

    const handleVote = async () => {
        if (!voteTarget || voteSubmitted || !myPlayer) return;
        await submitVote(roomId, myPlayer.id, voteTarget);
        setVoteSubmitted(true);
    };

    const seerCheckResult = (() => {
        if (myRole !== "seer" || !gameState) return null;
        const targets = (gameState.current_targets || {}) as Record<string, string>;
        const myTarget = targets.seerTarget;
        if (!myTarget) return null;
        const targetPlayer = players.find((p) => p.id === myTarget);
        if (!targetPlayer?.role) return null;
        const targetRole = ROLES[targetPlayer.role];
        return { name: targetPlayer.name, isWerewolf: targetRole?.faction === "werewolf" };
    })();

    const nightRoles = getNightRoles(players);
    const formatTimer = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;

    // Phase colors
    const phaseColor = phase === "night" ? "indigo" : phase === "day" ? "amber" : phase === "vote" ? "purple" : "emerald";
    const factionColor = (f: string) => f === "werewolf" ? "red" : f === "solo" ? "amber" : "green";

    // Faction label for role info popup
    const factionLabel = roleInfo?.faction === "werewolf" ? "🐺 Phe Ma Sói" : roleInfo?.faction === "solo" ? "🃏 Phe Trung lập" : "🏘️ Phe Dân Làng";

    // Circular layout: other players (excluding me)
    const otherPlayers = useMemo(() => players.filter(p => p.name !== playerName), [players, playerName]);
    const circlePositions = useMemo(() => {
        const count = otherPlayers.length;
        const radius = 42; // % from center
        return otherPlayers.map((_, i) => {
            const angle = (2 * Math.PI * i) / count - Math.PI / 2; // start from top
            const x = 50 + radius * Math.cos(angle);
            const y = 50 + radius * Math.sin(angle);
            return { left: `${x}%`, top: `${y}%`, transform: "translate(-50%, -50%)" };
        });
    }, [otherPlayers]);

    return (
        <div className="min-h-screen relative overflow-x-hidden bg-[#0a0a12]">
            {/* Animated BG */}
            <div className="fixed inset-0 z-0 overflow-hidden">
                <div className={`absolute w-[600px] h-[600px] rounded-full blur-[120px] -top-[200px] -left-[200px] animate-pulse ${phase === "night" ? "bg-indigo-900/20" : "bg-purple-800/30"}`} />
                <div className={`absolute w-[500px] h-[500px] rounded-full blur-[120px] -bottom-[150px] -right-[150px] animate-pulse ${phase === "night" ? "bg-blue-900/15" : "bg-violet-800/25"}`} />
            </div>

            {/* Nav */}
            <header className="relative z-10 flex items-center justify-between px-4 sm:px-8 py-4">
                <div className="flex items-center gap-2 text-lg font-bold" style={{ fontFamily: "'Cinzel', serif" }}>
                    <span className="text-2xl">🐺</span>
                    <span className="bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">TGame</span>
                </div>
                <div className="flex items-center gap-3">
                    <span className={`px-4 py-1.5 rounded-full text-sm font-semibold border ${phaseColor === "indigo" ? "bg-indigo-500/15 text-indigo-300 border-indigo-500/40" :
                        phaseColor === "amber" ? "bg-amber-500/15 text-amber-300 border-amber-500/40" :
                            phaseColor === "purple" ? "bg-purple-500/15 text-purple-300 border-purple-500/40" :
                                "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                        }`} style={{ fontFamily: "'Cinzel', serif" }}>
                        {phase === "night" ? "🌙 Đêm" : phase === "day" ? "☀️ Ngày" : phase === "vote" ? "🗳️ Bỏ phiếu" : phase === "end" ? "🏁 Kết thúc" : "⏳"} — Lượt {round}
                    </span>
                    {timer > 0 && (
                        <span className={`px-3 py-1.5 rounded-full text-sm font-bold tabular-nums border ${timer <= 10 ? "bg-red-500/15 text-red-400 border-red-500/40 animate-pulse" : "bg-white/5 text-gray-300 border-white/10"
                            }`}>
                            ⏱ {formatTimer(timer)}
                        </span>
                    )}
                </div>
            </header>

            {/* ===== ROLE INFO POPUP ===== */}
            {showRoleInfo && roleInfo && (
                <div
                    className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center animate-[fadeIn_0.3s_ease] p-4"
                    onClick={() => setShowRoleInfo(false)}
                >
                    <div
                        className="relative w-full max-w-sm bg-[#1a1a3e] border border-white/10 rounded-2xl p-6 shadow-2xl animate-[fadeInUp_0.3s_ease]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            onClick={() => setShowRoleInfo(false)}
                            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/[0.06] border border-white/10 text-gray-400 hover:text-white hover:bg-white/[0.12] transition-all flex items-center justify-center cursor-pointer text-sm"
                        >
                            ✕
                        </button>
                        <div className="text-center mb-4">
                            <div className="text-3xl mb-2">{roleInfo.icon}</div>
                            <h3 className="text-xl font-bold text-white" style={{ fontFamily: "'Cinzel', serif" }}>{roleInfo.name}</h3>
                            <span className={`inline-block mt-1 px-3 py-0.5 rounded-full text-xs font-semibold border ${roleInfo.faction === "werewolf" ? "bg-red-500/10 text-red-400 border-red-500/30" :
                                roleInfo.faction === "solo" ? "bg-amber-500/10 text-amber-400 border-amber-500/30" :
                                    "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                }`}>{factionLabel}</span>
                        </div>
                        {roleInfo.cardImage && (
                            <div className="flex justify-center mb-4">
                                <img
                                    src={roleInfo.cardImage}
                                    alt={roleInfo.name}
                                    className="w-32 h-32 object-cover rounded-xl border-2 border-white/10"
                                    draggable={false}
                                />
                            </div>
                        )}
                        <div className="space-y-3 text-sm">
                            <div className="p-3 bg-white/[0.04] rounded-xl border border-white/[0.06]">
                                <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">Mô tả</div>
                                <div className="text-gray-200 leading-relaxed">{roleInfo.description}</div>
                            </div>
                            <div className="p-3 bg-white/[0.04] rounded-xl border border-white/[0.06]">
                                <div className="text-gray-400 text-xs uppercase tracking-wider mb-1">Hành động đêm</div>
                                <div className="text-gray-200">
                                    {roleInfo.nightAction ? "✅ Có — Bạn sẽ được hành động trong đêm" : "❌ Không — Bạn không có hành động đêm"}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Two-column layout: Game content + Sidebar */}
            <div className="relative z-10 max-w-5xl mx-auto px-4 pb-12 flex flex-col lg:flex-row gap-5">

                {/* Main game area */}
                <main className="flex-1 flex flex-col items-center gap-5">

                    {/* ===== ROLE REVEAL MODAL ===== */}
                    {showRole && roleInfo && myPlayer && (
                        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center animate-[fadeIn_0.5s_ease]">
                            <div className="text-center max-w-sm px-5 animate-[fadeInUp_0.8s_ease]">
                                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
                                    <RoleCard
                                        player={myPlayer}
                                        isFaceUp={true}
                                        isCurrentUser={true}
                                        size="lg"
                                        showName={false}
                                    />
                                </div>
                                <h2 className="text-3xl font-bold mb-3" style={{
                                    fontFamily: "'Cinzel', serif",
                                    color: roleInfo.faction === "werewolf" ? "#f87171" : roleInfo.faction === "solo" ? "#fbbf24" : "#a78bfa",
                                }}>
                                    {roleInfo.name}
                                </h2>
                                <p className="text-gray-400 leading-relaxed mb-5">{roleInfo.description}</p>
                                <span className={`inline-block px-5 py-2 rounded-full text-sm font-semibold border ${roleInfo.faction === "werewolf" ? "bg-red-500/20 text-red-400 border-red-500/40" :
                                    roleInfo.faction === "solo" ? "bg-amber-500/20 text-amber-400 border-amber-500/40" :
                                        "bg-green-500/20 text-green-400 border-green-500/40"
                                    }`}>
                                    Phe {roleInfo.faction === "werewolf" ? "Ma Sói 🐺" : roleInfo.faction === "solo" ? "Solo 🎭" : "Dân Làng 🏘️"}
                                </span>
                                <p className="mt-5 text-gray-500 text-sm">Tự động ẩn sau 8 giây...</p>
                                <button
                                    onClick={() => setShowRole(false)}
                                    className="mt-3 px-7 py-2.5 rounded-xl border border-white/10 bg-white/5 text-white hover:bg-white/10 transition-all cursor-pointer"
                                >
                                    Đã hiểu ✓
                                </button>
                            </div>
                        </div>
                    )}

                    {/* ===== TGAME ANNOUNCEMENT ===== */}
                    {announcement && (
                        <div className="w-full flex gap-3.5 p-5 bg-white/[0.03] border border-white/[0.08] rounded-2xl backdrop-blur-sm animate-[fadeInUp_0.5s_ease]">
                            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-xl shrink-0">
                                🤖
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="text-sm font-bold text-purple-400 mb-1">TGame</div>
                                <div className="text-gray-200 leading-relaxed text-[0.95rem]">{announcement}</div>
                            </div>
                        </div>
                    )}

                    {/* ===== UNIFIED GAME BLOCK: phase header + circle + controls ===== */}
                    {phase !== "end" && (
                        <div className={`relative w-full p-5 bg-white/[0.03] border rounded-2xl backdrop-blur-sm ${phase === "night" ? "border-indigo-500/20" :
                            phase === "vote" ? "border-purple-500/20" :
                                "border-amber-500/20"
                            }`}>
                            {/* ? Role info button */}
                            {roleInfo && (
                                <button
                                    onClick={() => setShowRoleInfo(true)}
                                    className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full border border-white/20 bg-white/[0.06] text-gray-300 hover:bg-white/[0.12] hover:text-white transition-all flex items-center justify-center text-base font-bold cursor-pointer"
                                    title="Xem vai trò của bạn"
                                >
                                    ?
                                </button>
                            )}
                            {/* --- Phase Header --- */}
                            {phase === "night" && (
                                <div className="mb-4">
                                    <h3 className="text-xl font-bold text-white mb-2" style={{ fontFamily: "'Cinzel', serif" }}>
                                        🌙 Đêm {round}
                                    </h3>
                                    {roleInfo?.nightAction && myPlayer?.is_alive ? (
                                        <p className="text-gray-200 text-sm">
                                            {roleInfo.icon} <strong>{roleInfo.name}</strong> — Nhấn vào lá bài trong vòng tròn để chọn mục tiêu
                                        </p>
                                    ) : myPlayer?.is_alive ? (
                                        <p className="text-gray-400 text-sm italic">😴 Bạn không có hành động đêm. Hãy chờ...</p>
                                    ) : (
                                        <p className="text-gray-500 text-sm italic">💀 Bạn đã bị loại. Quan sát trận đấu.</p>
                                    )}
                                </div>
                            )}
                            {phase === "day" && (
                                <div className="mb-4">
                                    <h3 className="text-xl font-bold text-white mb-2" style={{ fontFamily: "'Cinzel', serif" }}>
                                        ☀️ Thảo luận
                                    </h3>
                                    <p className="text-gray-400 text-sm">Hãy thảo luận và tìm ra ai là Ma Sói!</p>
                                </div>
                            )}
                            {phase === "vote" && (
                                <div className="mb-4">
                                    <h3 className="text-xl font-bold text-white mb-2" style={{ fontFamily: "'Cinzel', serif" }}>
                                        🗳️ Bỏ phiếu
                                    </h3>
                                    {myPlayer?.is_alive ? (
                                        <p className="text-gray-400 text-sm">Nhấn vào lá bài trong vòng tròn để chọn người treo cổ</p>
                                    ) : (
                                        <p className="text-gray-500 text-sm italic">💀 Bạn đã bị loại. Quan sát trận đấu.</p>
                                    )}
                                </div>
                            )}

                            {/* --- Circle Card Layout --- */}
                            <div className="w-full">
                                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                                    👥 Người chơi ({alivePlayers.length} sống / {deadPlayers.length} chết)
                                </div>
                                <div className="players-circle-container">
                                    {myPlayer && (
                                        <div className="circle-center-card">
                                            <RoleCard
                                                player={myPlayer}
                                                isFaceUp={!showRole}
                                                isCurrentUser={true}
                                                size="lg"
                                            />
                                        </div>
                                    )}
                                    {otherPlayers.map((p, i) => {
                                        const isNightSelectable = phase === "night" && roleInfo?.nightAction && myPlayer?.is_alive && !actionSubmitted && p.is_alive && p.id !== myPlayer?.id;
                                        const isVoteSelectable = phase === "vote" && myPlayer?.is_alive && !voteSubmitted && p.is_alive;
                                        const isClickable = isNightSelectable || isVoteSelectable;
                                        const isSelectedCard = (phase === "night" && selectedTarget.includes(p.id)) || (phase === "vote" && voteTarget === p.id);
                                        return (
                                            <div
                                                key={p.id}
                                                className={`circle-player-card ${isClickable ? "circle-card-votable" : ""}`}
                                                style={circlePositions[i]}
                                                onClick={() => {
                                                    if (isNightSelectable) {
                                                        if (myRole === "piper") {
                                                            // Piper: toggle target, max 2
                                                            setSelectedTarget(prev => {
                                                                if (prev.includes(p.id)) return prev.filter(id => id !== p.id);
                                                                if (prev.length >= 2) return prev;
                                                                return [...prev, p.id];
                                                            });
                                                        } else {
                                                            setSelectedTarget([p.id]);
                                                        }
                                                    } else if (isVoteSelectable) {
                                                        setVoteTarget(p.id);
                                                    }
                                                }}
                                            >
                                                <RoleCard
                                                    player={p}
                                                    isFaceUp={false}
                                                    isCurrentUser={false}
                                                    viewerRole={myRole || undefined}
                                                    size="sm"
                                                    isSelected={isSelectedCard}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* --- Phase Controls (below circle) --- */}
                            {phase === "night" && (
                                <div className="mt-4 pt-4 border-t border-white/[0.06]">
                                    {/* Thief Night 1: choose one of 2 extra cards */}
                                    {myRole === "thief" && round === 1 && myPlayer?.is_alive && !actionSubmitted && (() => {
                                        const nightResults = gameState?.night_results as Record<string, unknown> | undefined;
                                        const extraCards = (nightResults?.thief_extra_cards || []) as string[];
                                        if (extraCards.length === 0) return (
                                            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400 text-sm text-center">
                                                ⚠️ Không có lá bài thừa để chọn.
                                            </div>
                                        );
                                        return (
                                            <div>
                                                <p className="text-indigo-300 text-sm mb-3">🎭 Chọn 1 trong 2 lá bài để trở thành vai trò đó:</p>
                                                <div className="flex gap-4 justify-center">
                                                    {extraCards.map((roleId, idx) => {
                                                        const role = ROLES[roleId];
                                                        if (!role) return null;
                                                        return (
                                                            <button
                                                                key={idx}
                                                                onClick={() => handleThiefChoice(roleId)}
                                                                className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all cursor-pointer hover:scale-105 hover:shadow-lg ${role.faction === "werewolf" ? "border-red-500/40 bg-red-500/10 hover:bg-red-500/20" :
                                                                    role.faction === "solo" ? "border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20" :
                                                                        "border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20"
                                                                    }`}
                                                            >
                                                                {role.cardImage && (
                                                                    <img src={role.cardImage} alt={role.name} className="w-20 h-20 object-cover rounded-lg" draggable={false} />
                                                                )}
                                                                <span className="text-white text-sm font-bold" style={{ fontFamily: "'Cinzel', serif" }}>{role.name}</span>
                                                                <span className={`text-xs px-2 py-0.5 rounded-full ${role.faction === "werewolf" ? "text-red-400 bg-red-500/10" :
                                                                    role.faction === "solo" ? "text-amber-400 bg-amber-500/10" :
                                                                        "text-emerald-400 bg-emerald-500/10"
                                                                    }`}>{role.faction === "werewolf" ? "🐺 Ma Sói" : role.faction === "solo" ? "🃏 Trung lập" : "🏘️ Dân Làng"}</span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })()}

                                    {/* Thief post-selection */}
                                    {myRole === "thief" && round === 1 && actionSubmitted && (
                                        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm text-center">
                                            ✅ Bạn đã chọn vai trò mới. Đang chờ...
                                        </div>
                                    )}

                                    {/* Non-thief or non-round-1: normal night action controls */}
                                    {(myRole !== "thief" || round !== 1) && roleInfo?.nightAction && myPlayer?.is_alive && (
                                        <div>
                                            {selectedTarget.length > 0 && (
                                                <p className="text-indigo-300 text-sm mb-3">
                                                    Đã chọn: <strong>{selectedTarget.map(id => players.find(pp => pp.id === id)?.name).filter(Boolean).join(", ")}</strong>
                                                    {myRole === "piper" && <span className="text-gray-500 ml-1">({selectedTarget.length}/2)</span>}
                                                </p>
                                            )}
                                            {!actionSubmitted ? (
                                                <button
                                                    onClick={handleNightAction}
                                                    disabled={myRole === "piper" ? selectedTarget.length !== 2 : selectedTarget.length === 0}
                                                    className="px-7 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all disabled:opacity-30 disabled:cursor-default cursor-pointer border-0"
                                                >
                                                    ✅ Xác nhận hành động
                                                </button>
                                            ) : (
                                                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm text-center">
                                                    ✅ Đã gửi hành động. Đang chờ...
                                                </div>
                                            )}

                                            {myRole === "seer" && seerCheckResult && (
                                                <div className={`mt-4 p-4 rounded-xl font-semibold text-sm animate-[fadeInUp_0.6s_ease] ${seerCheckResult.isWerewolf
                                                    ? "bg-red-500/10 border border-red-500/30 text-red-400"
                                                    : "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"
                                                    }`}>
                                                    🔮 {seerCheckResult.name} là {seerCheckResult.isWerewolf ? "🐺 Ma Sói!" : "✅ Không phải sói."}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {isHost && (
                                        <div className="mt-3">
                                            <button
                                                onClick={handleResolveNight}
                                                className="w-full py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold text-sm hover:shadow-[0_8px_24px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0"
                                            >
                                                ☀️ Kết thúc đêm → Công bố kết quả
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {phase === "day" && isHost && (
                                <div className="mt-4 pt-4 border-t border-white/[0.06]">
                                    <button
                                        onClick={handleAdvanceToVote}
                                        className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold text-base hover:shadow-[0_8px_24px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0"
                                    >
                                        🗳️ Chuyển sang bỏ phiếu
                                    </button>
                                </div>
                            )}

                            {phase === "vote" && myPlayer?.is_alive && (
                                <div className="mt-4 pt-4 border-t border-white/[0.06]">
                                    {voteTarget && (
                                        <p className="text-purple-300 text-sm mb-3">
                                            Đã chọn: <strong>{players.find(p => p.id === voteTarget)?.name}</strong>
                                        </p>
                                    )}
                                    {!voteSubmitted ? (
                                        <button
                                            onClick={handleVote}
                                            disabled={!voteTarget}
                                            className="px-7 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all disabled:opacity-30 disabled:cursor-default cursor-pointer border-0"
                                        >
                                            ✅ Xác nhận bỏ phiếu
                                        </button>
                                    ) : (
                                        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm text-center">
                                            ✅ Đã bỏ phiếu. Đang chờ kết quả...
                                        </div>
                                    )}

                                    {isHost && (
                                        <button
                                            onClick={handleResolveVotes}
                                            className="w-full mt-3 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold text-sm hover:shadow-[0_8px_24px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0"
                                        >
                                            📊 Kết thúc bỏ phiếu → Công bố kết quả
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ===== END PHASE ===== */}
                    {phase === "end" && (
                        <div className="w-full p-8 bg-white/[0.03] border border-emerald-500/20 rounded-2xl backdrop-blur-sm text-center">
                            <div className="text-6xl mb-4">🏆</div>
                            <h2 className="text-2xl font-bold text-white mb-6 leading-snug" style={{ fontFamily: "'Cinzel', serif" }}>
                                {announcement}
                            </h2>
                            <div className="mb-6">
                                <h4 className="text-gray-400 text-sm mb-4">Vai trò của tất cả người chơi:</h4>
                                <div className="night-action-cards">
                                    {players.map((p) => {
                                        // Use current role or fallback to stored assignment in night_results
                                        const nightResults = gameState?.night_results as Record<string, unknown> | undefined;
                                        const roleAssignments = (nightResults?.role_assignments || {}) as Record<string, string>;
                                        const roleId = p.role || roleAssignments[p.id];
                                        const playerWithRole = roleId ? { ...p, role: roleId } : p;

                                        return (
                                            <RoleCard
                                                key={p.id}
                                                player={playerWithRole}
                                                isFaceUp={true}
                                                isCurrentUser={p.name === playerName}
                                                viewerRole={myRole || undefined}
                                                size="md"
                                            />
                                        );
                                    })}
                                </div>
                            </div>
                            <button
                                onClick={async () => {
                                    if (isHost) {
                                        await supabase.from("rooms").update({ status: "waiting" }).eq("id", roomId);
                                        await supabase.from("game_states").delete().eq("room_id", roomId);
                                        await supabase.from("players").update({ is_ready: false, is_alive: true, role: null }).eq("room_id", roomId);
                                    }
                                    router.push(`/room/${roomId}`);
                                }}
                                className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold text-base hover:shadow-[0_8px_24px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0"
                            >
                                🏠 Về sảnh chờ
                            </button>
                        </div>
                    )}
                </main>

                {/* Sidebar — Room Code + Voice Chat + Host controls */}
                <aside className="w-full lg:w-80 shrink-0 flex flex-col gap-4">
                    {/* Room Code */}
                    <div className="p-5 bg-white/[0.03] border border-white/[0.08] rounded-2xl backdrop-blur-sm text-center">
                        <div className="text-[0.7rem] text-gray-500 uppercase tracking-[3px] mb-2" style={{ fontFamily: "'Cinzel', serif" }}>
                            Mã Phòng
                        </div>
                        <div className="text-3xl font-black tracking-[8px] text-white mb-3" style={{ fontFamily: "'Cinzel', serif" }}>
                            {roomId}
                        </div>
                        <button
                            onClick={copyRoomCode}
                            className="px-5 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-gray-400 hover:bg-white/[0.08] transition-all cursor-pointer text-sm"
                        >
                            {copied ? "✅ Đã copy!" : "📋 Copy mã phòng"}
                        </button>
                    </div>

                    {/* Voice Chat */}
                    {playerName && (
                        <VoiceChat channelName={`tgame-${roomId}`} playerName={playerName} />
                    )}

                    {/* Host: Cancel Game */}
                    {isHost && phase !== "end" && (
                        <button
                            onClick={handleCancelGame}
                            disabled={cancellingGame}
                            className="w-full py-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all cursor-pointer text-sm font-semibold disabled:opacity-40"
                        >
                            {cancellingGame ? "⏳ Đang huỷ..." : "🛑 Kết thúc trò chơi"}
                        </button>
                    )}
                </aside>

            </div >
        </div >
    );
}
