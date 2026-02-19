"use client";

import { useEffect, useState, useCallback } from "react";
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

    const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
    const [actionSubmitted, setActionSubmitted] = useState(false);
    const [voteTarget, setVoteTarget] = useState<string | null>(null);
    const [voteSubmitted, setVoteSubmitted] = useState(false);
    const [announcement, setAnnouncement] = useState("");
    const [timer, setTimer] = useState(0);
    const [copied, setCopied] = useState(false);
    const [cancellingGame, setCancellingGame] = useState(false);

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
                        setSelectedTarget(null);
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
        if (!myRole || !selectedTarget || actionSubmitted) return;
        let actionKey = "";
        if (myRole === "werewolf" || myRole === "alpha_wolf") actionKey = "wolfTarget";
        else if (myRole === "guard") actionKey = "guardTarget";
        else if (myRole === "seer") actionKey = "seerTarget";
        else if (myRole === "witch") actionKey = "witchKill";
        else return;
        await submitNightAction(roomId, actionKey, selectedTarget);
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

            {/* Two-column layout: Game content + Sidebar */}
            <div className="relative z-10 max-w-5xl mx-auto px-4 pb-12 flex flex-col lg:flex-row gap-5">

                {/* Main game area */}
                <main className="flex-1 flex flex-col items-center gap-5">

                    {/* ===== ROLE REVEAL MODAL ===== */}
                    {showRole && roleInfo && (
                        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center animate-[fadeIn_0.5s_ease]">
                            <div className="text-center max-w-sm px-5 animate-[fadeInUp_0.8s_ease]">
                                <div className="text-7xl mb-5">{roleInfo.icon}</div>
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

                    {/* ===== NIGHT PHASE ===== */}
                    {phase === "night" && (
                        <div className="w-full p-6 bg-white/[0.03] border border-indigo-500/20 rounded-2xl backdrop-blur-sm">
                            <h3 className="text-xl font-bold text-white mb-4" style={{ fontFamily: "'Cinzel', serif" }}>
                                🌙 Đêm {round}
                            </h3>

                            {roleInfo?.nightAction && myPlayer?.is_alive ? (
                                <div>
                                    <p className="text-gray-200 mb-3">
                                        {roleInfo.icon} <strong>{roleInfo.name}</strong> — Chọn mục tiêu:
                                    </p>
                                    <div className="flex flex-wrap gap-2 mb-4">
                                        {alivePlayers
                                            .filter((p) => p.id !== myPlayer?.id)
                                            .map((p) => (
                                                <button
                                                    key={p.id}
                                                    onClick={() => setSelectedTarget(p.id)}
                                                    disabled={actionSubmitted}
                                                    className={`px-4 py-2.5 rounded-xl border text-sm font-medium transition-all cursor-pointer disabled:opacity-40 disabled:cursor-default ${selectedTarget === p.id
                                                        ? "bg-purple-500/25 border-purple-500 text-purple-300 shadow-[0_0_16px_rgba(139,92,246,0.2)]"
                                                        : "bg-white/[0.04] border-white/10 text-gray-300 hover:bg-purple-500/10 hover:border-purple-500/30"
                                                        }`}
                                                >
                                                    {p.name}
                                                </button>
                                            ))}
                                    </div>
                                    {!actionSubmitted ? (
                                        <button
                                            onClick={handleNightAction}
                                            disabled={!selectedTarget}
                                            className="px-7 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all disabled:opacity-30 disabled:cursor-default cursor-pointer border-0"
                                        >
                                            ✅ Xác nhận hành động
                                        </button>
                                    ) : (
                                        <div className="mt-3 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm text-center">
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
                            ) : myPlayer?.is_alive ? (
                                <div className="py-5 text-center text-gray-400 italic">
                                    😴 Bạn không có hành động đêm. Hãy chờ...
                                </div>
                            ) : (
                                <div className="py-5 text-center text-gray-500 italic">
                                    💀 Bạn đã bị loại. Quan sát trận đấu.
                                </div>
                            )}

                            {/* Host Controls */}
                            {isHost && (
                                <div className="mt-5 pt-5 border-t border-white/[0.08]">
                                    <div className="text-sm text-gray-400 mb-3">
                                        <strong>Night Actions Received:</strong>
                                        <div className="flex flex-wrap gap-1.5 mt-2">
                                            {nightRoles.map((nr) => {
                                                const targets = (gameState?.current_targets || {}) as Record<string, unknown>;
                                                const actionKey =
                                                    nr.roleId === "werewolf" || nr.roleId === "alpha_wolf" ? "wolfTarget" :
                                                        nr.roleId === "guard" ? "guardTarget" :
                                                            nr.roleId === "seer" ? "seerTarget" :
                                                                nr.roleId === "witch" ? "witchKill" : "";
                                                const hasAction = actionKey && targets[actionKey];
                                                return (
                                                    <span key={nr.playerId} className={`px-3 py-1 rounded-full text-xs border ${hasAction
                                                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                                        : "bg-amber-500/10 text-amber-400 border-amber-500/30"
                                                        }`}>
                                                        {nr.icon} {nr.roleName}: {hasAction ? "✅" : "⏳"}
                                                    </span>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    <button
                                        onClick={handleResolveNight}
                                        className="w-full mt-3 py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold text-base hover:shadow-[0_8px_24px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0"
                                    >
                                        ☀️ Kết thúc đêm → Công bố kết quả
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ===== DAY PHASE ===== */}
                    {phase === "day" && (
                        <div className="w-full p-6 bg-white/[0.03] border border-amber-500/20 rounded-2xl backdrop-blur-sm">
                            <h3 className="text-xl font-bold text-white mb-2" style={{ fontFamily: "'Cinzel', serif" }}>
                                ☀️ Thảo luận
                            </h3>
                            <p className="text-gray-400 mb-4">Hãy thảo luận và tìm ra ai là Ma Sói!</p>
                            {isHost && (
                                <button
                                    onClick={handleAdvanceToVote}
                                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold text-base hover:shadow-[0_8px_24px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0"
                                >
                                    🗳️ Chuyển sang bỏ phiếu
                                </button>
                            )}
                        </div>
                    )}

                    {/* ===== VOTE PHASE ===== */}
                    {phase === "vote" && myPlayer?.is_alive && (
                        <div className="w-full p-6 bg-white/[0.03] border border-purple-500/20 rounded-2xl backdrop-blur-sm">
                            <h3 className="text-xl font-bold text-white mb-2" style={{ fontFamily: "'Cinzel', serif" }}>
                                🗳️ Bỏ phiếu
                            </h3>
                            <p className="text-gray-400 mb-4">Chọn người bạn muốn treo cổ:</p>
                            <div className="flex flex-wrap gap-2 mb-4">
                                {alivePlayers
                                    .filter((p) => p.id !== myPlayer?.id)
                                    .map((p) => (
                                        <button
                                            key={p.id}
                                            onClick={() => setVoteTarget(p.id)}
                                            disabled={voteSubmitted}
                                            className={`px-4 py-2.5 rounded-xl border text-sm font-medium transition-all cursor-pointer disabled:opacity-40 disabled:cursor-default ${voteTarget === p.id
                                                ? "bg-purple-500/25 border-purple-500 text-purple-300 shadow-[0_0_16px_rgba(139,92,246,0.2)]"
                                                : "bg-white/[0.04] border-white/10 text-gray-300 hover:bg-purple-500/10 hover:border-purple-500/30"
                                                }`}
                                        >
                                            {p.name}
                                        </button>
                                    ))}
                            </div>
                            {!voteSubmitted ? (
                                <button
                                    onClick={handleVote}
                                    disabled={!voteTarget}
                                    className="px-7 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all disabled:opacity-30 disabled:cursor-default cursor-pointer border-0"
                                >
                                    ✅ Xác nhận bỏ phiếu
                                </button>
                            ) : (
                                <div className="mt-3 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm text-center">
                                    ✅ Đã bỏ phiếu. Đang chờ kết quả...
                                </div>
                            )}

                            {isHost && (
                                <button
                                    onClick={handleResolveVotes}
                                    className="w-full mt-4 py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold text-base hover:shadow-[0_8px_24px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0"
                                >
                                    📊 Kết thúc bỏ phiếu → Công bố kết quả
                                </button>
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
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-left">
                                    {players.map((p) => {
                                        const r = p.role ? ROLES[p.role] : null;
                                        const fc = r ? factionColor(r.faction) : "green";
                                        return (
                                            <div key={p.id} className={`relative p-3 rounded-xl bg-white/[0.03] border border-white/[0.08] flex flex-wrap items-center gap-1.5 text-xs ${!p.is_alive ? "opacity-50" : ""}`}>
                                                <span className="text-base">{r?.icon || "❓"}</span>
                                                <span className="font-semibold text-white">{p.name}</span>
                                                <span className={`px-2 py-0.5 rounded-full text-[0.65rem] ${fc === "red" ? "bg-red-500/20 text-red-400 border border-red-500/40" :
                                                    fc === "amber" ? "bg-amber-500/20 text-amber-400 border border-amber-500/40" :
                                                        "bg-green-500/20 text-green-400 border border-green-500/40"
                                                    }`}>
                                                    {r?.name || "???"}
                                                </span>
                                                {!p.is_alive && <span className="absolute top-1 right-1.5 text-xs">💀</span>}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                            <button
                                onClick={async () => {
                                    if (isHost) {
                                        // Host resets the room for next game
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

                    {/* ===== PLAYERS GRID ===== */}
                    <div className="w-full">
                        <div className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-3" style={{ fontFamily: "'Cinzel', serif" }}>
                            👥 Người chơi ({alivePlayers.length} sống / {deadPlayers.length} chết)
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                            {alivePlayers.map((p) => (
                                <div key={p.id} className={`relative p-3 rounded-2xl text-center border transition-all ${p.name === playerName
                                    ? "bg-white/[0.05] border-purple-500/50 shadow-[0_0_16px_rgba(139,92,246,0.1)]"
                                    : "bg-white/[0.03] border-white/[0.08]"
                                    }`}>
                                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center mx-auto mb-1.5 text-lg font-bold text-white">
                                        {p.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="text-xs font-medium text-gray-200 truncate">
                                        {p.name}{p.name === playerName ? " (Bạn)" : ""}
                                    </div>
                                    {p.name === playerName && roleInfo && !showRole && (
                                        <div className="text-[0.65rem] text-gray-500 mt-0.5">{roleInfo.icon} {roleInfo.name}</div>
                                    )}
                                    <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                </div>
                            ))}
                        </div>

                        {deadPlayers.length > 0 && (
                            <div className="mt-3 p-3 bg-red-500/[0.04] border border-red-500/15 rounded-2xl flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-red-400">💀 Đã bị loại:</span>
                                {deadPlayers.map((p) => {
                                    const r = p.role ? ROLES[p.role] : null;
                                    return (
                                        <span key={p.id} className="px-3 py-1 rounded-full bg-red-500/10 text-red-300 text-xs line-through">
                                            {p.name} {phase === "end" && r ? `(${r.icon} ${r.name})` : ""}
                                        </span>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* View Role Button */}
                    {roleInfo && !showRole && (
                        <button
                            onClick={() => setShowRole(true)}
                            className="px-6 py-2.5 rounded-xl border border-white/10 bg-white/[0.04] text-gray-400 hover:bg-white/[0.08] transition-all cursor-pointer text-sm"
                        >
                            👁️ Xem lại vai trò
                        </button>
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

            </div>
        </div>
    );
}
