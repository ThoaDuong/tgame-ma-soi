"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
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
    submitWolfVote,
    resolveWolfVotes,
    clearWolfVotes,
    submitVote,
    submitHunterRevenge,
    getNightRoles,
} from "@/lib/gameEngine";
import type { NightActions, NightResult } from "@/lib/gameEngine";
import RoleCard from "@/components/RoleCard";
import Header from "@/components/Header";
import RoleInfoPopup from "@/components/game/RoleInfoPopup";
import RoleRevealModal from "@/components/game/RoleRevealModal";
import Announcement from "@/components/game/Announcement";
import HunterRevenge from "@/components/game/HunterRevenge";
import EndPhase from "@/components/game/EndPhase";
import GameSidebar from "@/components/game/GameSidebar";

export default function GamePage() {
    const params = useParams();
    const router = useRouter();
    const roomId = params.id as string;

    // ===== STATE =====
    const [players, setPlayers] = useState<Player[]>([]);
    const [gameState, setGameState] = useState<GameState | null>(null);
    const [playerName, setPlayerName] = useState("");
    const [isHost, setIsHost] = useState(false);
    const [myRole, setMyRole] = useState<string | null>(null);
    const [showRole, setShowRole] = useState(true);
    const [selectedTarget, setSelectedTarget] = useState<string[]>([]);
    const [actionSubmitted, setActionSubmitted] = useState(false);
    const [witchSaveSubmitted, setWitchSaveSubmitted] = useState(false);
    const [witchKillSubmitted, setWitchKillSubmitted] = useState(false);
    const [voteTarget, setVoteTarget] = useState<string | null>(null);
    const [voteSubmitted, setVoteSubmitted] = useState(false);
    const [announcement, setAnnouncement] = useState("");
    const [timer, setTimer] = useState(0);
    const [copied, setCopied] = useState(false);
    const [cancellingGame, setCancellingGame] = useState(false);
    const [hunterRevengeTarget, setHunterRevengeTarget] = useState<string | null>(null);
    const [showRoleInfo, setShowRoleInfo] = useState(false);

    const phase = gameState?.phase || "loading";
    const round = gameState?.round || 1;

    // ===== LOAD DATA =====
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

    // ===== REALTIME SUBSCRIPTIONS =====
    useEffect(() => {
        let prevPhase = gameState?.phase;
        let prevRound = gameState?.round;
        const channel = supabase
            .channel(`game-${roomId}`)
            .on("postgres_changes", { event: "*", schema: "public", table: "game_states", filter: `room_id=eq.${roomId}` },
                (payload) => {
                    const newState = payload.new as GameState;
                    if (newState) {
                        setGameState(newState);
                        if (newState.phase !== prevPhase || newState.round !== prevRound) {
                            setActionSubmitted(false);
                            setWitchSaveSubmitted(false);
                            setWitchKillSubmitted(false);
                            setVoteSubmitted(false);
                            setSelectedTarget([]);
                            setVoteTarget(null);
                            prevPhase = newState.phase;
                            prevRound = newState.round;
                        }
                        const results = newState.night_results as Record<string, unknown>;
                        if (results?.message) setAnnouncement(results.message as string);
                        if (results?.winner) {
                            const w = results.winner as string;
                            setAnnouncement(
                                w === "werewolf" ? "🐺 Phe Ma Sói chiến thắng! Sói đã áp đảo dân làng."
                                    : w === "solo" ? "🎶 Phe Solo chiến thắng!"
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
                    if (payload.new && (payload.new as { status: string }).status === "waiting") {
                        router.push(`/room/${roomId}`);
                    }
                })
            .subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [roomId]);

    // ===== TIMERS =====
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

    // ===== HOST ACTIONS =====
    const handleResolveNight = async () => {
        if (!isHost || !gameState) return;
        const targets = (gameState.current_targets || {}) as Record<string, string | boolean | null>;
        const nightResults = (gameState.night_results || {}) as Record<string, unknown>;

        if (round === 1 && nightResults.witchHasHeal === undefined) {
            const hasWitch = players.some(p => p.role === 'witch' && p.is_alive);
            if (hasWitch) {
                nightResults.witchHasHeal = true;
                nightResults.witchHasPoison = true;
                await supabase.from('game_states').update({
                    night_results: { ...nightResults, witchHasHeal: true, witchHasPoison: true },
                }).eq('room_id', roomId);
            }
        }

        const existingCouple = (nightResults.couple as string[] | undefined) || null;
        const elderLives = (nightResults.elderLives as number | undefined) ?? 2;
        const existingCharmed = (nightResults.charmedPlayers as string[] | undefined) || [];

        const wolfVoteResult = resolveWolfVotes(targets as Record<string, unknown>);
        if (wolfVoteResult.isTie) {
            alert(`⚠️ Sói hòa phiếu! Các mục tiêu: ${wolfVoteResult.tiedTargets.map(id => players.find(p => p.id === id)?.name).join(', ')}. Sói cần vote lại.`);
            await clearWolfVotes(roomId);
            return;
        }

        const actions: NightActions = {
            wolfTarget: wolfVoteResult.target,
            guardTarget: (targets.guardTarget as string) || null,
            seerTarget: (targets.seerTarget as string) || null,
            witchSave: (targets.witchSave as boolean) || false,
            witchKill: (targets.witchKill as string) || null,
            hunterTarget: null,
            piperTargets: (targets.piperTargets as unknown as string[]) || null,
            thiefChoice: (targets.thiefChoice as string) || null,
            cupidTargets: (targets.cupidTargets as unknown as string[]) || null,
        };
        const result: NightResult = resolveNight(actions, players, existingCouple, elderLives, existingCharmed);
        await advanceToDay(roomId, result);
        const updatedPlayers = players.map((p) =>
            result.killed.includes(p.id) ? { ...p, is_alive: false } : p
        );
        const charmedForCheck = result.piperCharmed || existingCharmed;
        if (!result.hunterDied) {
            const win = checkWin(updatedPlayers, charmedForCheck);
            if (win.winner) setTimeout(() => endGame(roomId, win.winner!), 2000);
        }
    };

    const handleAdvanceToVote = async () => { if (!isHost) return; await advanceToVote(roomId); };

    const handleResolveVotes = async () => {
        if (!isHost || !gameState) return;
        const votes = (gameState.current_targets || {}) as Record<string, string>;
        const nightResults = (gameState.night_results || {}) as Record<string, unknown>;
        const existingCouple = (nightResults.couple as string[] | undefined) || null;
        const charmedPlayers = (nightResults.charmedPlayers as string[] | undefined) || [];
        const result = resolveVotes(votes, players, existingCouple);

        let elderLives = (nightResults.elderLives as number | undefined) ?? 2;
        const elderTarget = result.target ? players.find(p => p.id === result.target && p.role === 'elder') : null;
        if (elderTarget && elderLives > 1) {
            elderLives -= 1;
            await supabase.from('game_states').update({
                night_results: { ...nightResults, elderLives, message: result.message },
                current_targets: {},
                updated_at: new Date().toISOString(),
            }).eq('room_id', roomId);
            setAnnouncement(`🛡️ **${elderTarget.name}** là Già Làng và sống sót! (còn ${elderLives} mạng)`);
            setTimeout(() => advanceToNight(roomId, round), 3000);
            return;
        }

        const allKilled: string[] = [];
        if (result.target) {
            allKilled.push(result.target);
            if (existingCouple && existingCouple.length === 2) {
                const [lover1, lover2] = existingCouple;
                if (result.target === lover1 && !allKilled.includes(lover2)) allKilled.push(lover2);
                else if (result.target === lover2 && !allKilled.includes(lover1)) allKilled.push(lover1);
            }
        }

        for (const pid of allKilled) {
            await supabase.from("players").update({ is_alive: false }).eq("id", pid);
        }

        let msg = result.message;
        if (allKilled.length > 1) {
            const loverName = players.find(p => p.id === allKilled[1])?.name;
            if (loverName) msg += ` 💔 **${loverName}** cũng chết theo vì mất đi người yêu!`;
        }

        const hunterVoteVictim = allKilled.find(id => {
            const p = players.find(pl => pl.id === id);
            return p?.role === 'hunter';
        });
        if (hunterVoteVictim) {
            const hunterName = players.find(p => p.id === hunterVoteVictim)?.name;
            msg += ` 🏹 **${hunterName}** là Thợ Săn! Trước khi chết, Thợ Săn được rút súng bắn 1 người!`;
            await supabase.from('game_states').update({
                night_results: { ...nightResults, hunterDied: hunterVoteVictim, message: msg },
                updated_at: new Date().toISOString(),
            }).eq('room_id', roomId);
        }

        setAnnouncement(msg);
        const updatedPlayers = players.map((p) =>
            allKilled.includes(p.id) ? { ...p, is_alive: false } : p
        );
        if (!hunterVoteVictim) {
            const win = checkWin(updatedPlayers, charmedPlayers);
            if (win.winner) setTimeout(() => endGame(roomId, win.winner!), 2000);
            else setTimeout(() => advanceToNight(roomId, round), 3000);
        }
    };

    const handleHunterRevenge = async (targetId: string) => {
        await submitHunterRevenge(roomId, targetId);
        setHunterRevengeTarget(null);
        const { data: freshPlayers } = await supabase
            .from("players").select("*").eq("room_id", roomId).order("joined_at", { ascending: true });
        if (freshPlayers) setPlayers(freshPlayers);
        const { data: gs } = await supabase.from("game_states").select("night_results").eq("room_id", roomId).single();
        const charmed = ((gs?.night_results as Record<string, unknown>)?.charmedPlayers as string[] | undefined) || [];
        const win = checkWin(freshPlayers || players, charmed);
        if (win.winner) {
            setTimeout(() => endGame(roomId, win.winner!), 2000);
        } else if (phase === "vote" || phase === "day") {
            setTimeout(() => advanceToNight(roomId, round), 2000);
        }
    };

    const handleCancelGame = async () => {
        if (!isHost || cancellingGame) return;
        if (!confirm("Bạn có chắc muốn kết thúc game và đưa mọi người về sảnh chờ?")) return;
        setCancellingGame(true);
        try {
            await supabase.from("players").update({ is_alive: true, role: null, is_ready: false }).eq("room_id", roomId);
            await supabase.from("game_states").delete().eq("room_id", roomId);
            await supabase.from("rooms").update({ status: "waiting" }).eq("id", roomId);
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

    // ===== PLAYER ACTIONS =====
    const handleNightAction = async () => {
        if (!myRole || !myPlayer || selectedTarget.length === 0 || actionSubmitted) return;
        if (myRole === "werewolf" || myRole === "alpha_wolf") {
            await submitWolfVote(roomId, myPlayer.id, selectedTarget[0]);
            setActionSubmitted(true);
            return;
        }
        let actionKey = "";
        if (myRole === "guard") actionKey = "guardTarget";
        else if (myRole === "seer") actionKey = "seerTarget";
        else if (myRole === "cupid") actionKey = "cupidTargets";
        else if (myRole === "piper") actionKey = "piperTargets";
        else return;

        const value = (myRole === "piper" || myRole === "cupid") ? selectedTarget : selectedTarget[0];
        await submitNightAction(roomId, actionKey, value);
        setActionSubmitted(true);
    };

    const handleWitchSave = async () => {
        if (witchSaveSubmitted) return;
        await submitNightAction(roomId, "witchSave", true);
        setWitchSaveSubmitted(true);
    };

    const handleWitchKill = async () => {
        if (witchKillSubmitted || selectedTarget.length === 0) return;
        await submitNightAction(roomId, "witchKill", selectedTarget[0]);
        setWitchKillSubmitted(true);
        setActionSubmitted(true);
    };

    const handleWitchSkip = async () => { setActionSubmitted(true); };

    const handleThiefChoice = async (chosenRoleId: string) => {
        if (!myPlayer || actionSubmitted) return;
        await submitNightAction(roomId, "thiefChoice", chosenRoleId);
        await supabase.from("players").update({ role: chosenRoleId }).eq("id", myPlayer.id);
        setMyRole(chosenRoleId);
        const newRoleInfo = ROLES[chosenRoleId];
        if (newRoleInfo?.nightAction) {
            setActionSubmitted(false);
            setSelectedTarget([]);
        } else {
            setActionSubmitted(true);
        }
    };

    const handleVote = async () => {
        if (!voteTarget || voteSubmitted || !myPlayer) return;
        await submitVote(roomId, myPlayer.id, voteTarget);
        setVoteSubmitted(true);
    };

    // ===== DERIVED DATA =====
    const myPlayer = players.find((p) => p.name === playerName);
    const roleInfo = myRole ? ROLES[myRole] : null;
    const alivePlayers = players.filter((p) => p.is_alive);
    const deadPlayers = players.filter((p) => !p.is_alive);
    const factionLabel = roleInfo?.faction === "werewolf" ? "🐺 Phe Ma Sói" : roleInfo?.faction === "solo" ? "🃏 Phe Trung lập" : "🏘️ Phe Dân Làng";
    const nightRoles = getNightRoles(players, round);
    const formatTimer = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;

    const lastGuardTarget = (() => {
        if (myRole !== "guard" || !gameState) return null;
        const nr = gameState.night_results as Record<string, unknown> | undefined;
        return (nr?.lastGuardTarget as string) || null;
    })();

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

    const otherPlayers = useMemo(() => players.filter(p => p.name !== playerName), [players, playerName]);
    const circlePositions = useMemo(() => {
        const count = otherPlayers.length;
        const radius = 42;
        return otherPlayers.map((_, i) => {
            const angle = (2 * Math.PI * i) / count - Math.PI / 2;
            const x = 50 + radius * Math.cos(angle);
            const y = 50 + radius * Math.sin(angle);
            return { left: `${x}%`, top: `${y}%`, transform: "translate(-50%, -50%)" };
        });
    }, [otherPlayers]);

    const nr = gameState?.night_results as Record<string, unknown> | undefined;
    const hunterDiedId = nr?.hunterDied as string | null;

    // ===== RENDER =====
    return (
        <div className="min-h-screen relative overflow-x-hidden bg-[#0a0a12]">
            {/* Animated BG */}
            <div className="fixed inset-0 z-0 overflow-hidden">
                <div className={`absolute w-[600px] h-[600px] rounded-full blur-[120px] -top-[200px] -left-[200px] animate-pulse ${phase === "night" ? "bg-indigo-900/20" : "bg-purple-800/30"}`} />
                <div className={`absolute w-[500px] h-[500px] rounded-full blur-[120px] -bottom-[150px] -right-[150px] animate-pulse ${phase === "night" ? "bg-blue-900/15" : "bg-violet-800/25"}`} />
            </div>

            {/* Nav */}
            <Header variant="game" phase={phase} round={round} timer={timer} formatTimer={formatTimer} />

            {/* Role Info Popup */}
            {showRoleInfo && roleInfo && (
                <RoleInfoPopup roleInfo={roleInfo} factionLabel={factionLabel} onClose={() => setShowRoleInfo(false)} />
            )}

            {/* Two-column layout */}
            <div className="relative z-10 max-w-5xl mx-auto px-4 pt-[90px] pb-12 flex flex-col lg:flex-row gap-5">
                <main className="flex-1 flex flex-col items-center gap-5">

                    {/* Role Reveal Modal */}
                    {showRole && roleInfo && myPlayer && (
                        <RoleRevealModal player={myPlayer} roleInfo={roleInfo} onDismiss={() => setShowRole(false)} />
                    )}

                    {/* Announcement */}
                    {announcement && <Announcement message={announcement} />}

                    {/* Hunter Revenge */}
                    {hunterDiedId && (
                        <HunterRevenge
                            hunterDiedId={hunterDiedId}
                            players={players}
                            playerName={playerName}
                            isHost={isHost}
                            hunterRevengeTarget={hunterRevengeTarget}
                            onSelectTarget={setHunterRevengeTarget}
                            onConfirmRevenge={handleHunterRevenge}
                        />
                    )}

                    {/* ===== GAME BLOCK: phase header + circle + controls ===== */}
                    {phase !== "end" && (
                        <div className={`relative w-full p-5 bg-white/[0.03] border rounded-2xl backdrop-blur-sm ${phase === "night" ? "border-indigo-500/20" :
                            phase === "vote" ? "border-purple-500/20" : "border-amber-500/20"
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

                            {/* Phase Header */}
                            {phase === "night" && (
                                <div className="mb-4">
                                    <h3 className="text-xl font-bold text-white mb-2" style={{ fontFamily: "'Fuzzy Bubbles', cursive" }}>
                                        🌙 Đêm {round}
                                    </h3>
                                    {roleInfo?.nightAction && myPlayer?.is_alive && !(myRole === 'thief' && round > 1) && !(myRole === 'cupid' && round > 1) ? (
                                        <p className="text-gray-200 text-sm">
                                            {roleInfo.icon} <strong>{roleInfo.name}</strong> —{' '}
                                            {myRole === 'witch' ? 'Xem bên dưới để quyết định dùng thuốc' :
                                                myRole === 'cupid' ? 'Chọn 2 người để ghép đôi' :
                                                    'Nhấn vào lá bài trong vòng tròn để chọn mục tiêu'}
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
                                    <h3 className="text-xl font-bold text-white mb-2" style={{ fontFamily: "'Fuzzy Bubbles', cursive" }}>☀️ Thảo luận</h3>
                                    <p className="text-gray-400 text-sm">Hãy thảo luận và tìm ra ai là Ma Sói!</p>
                                </div>
                            )}
                            {phase === "vote" && (
                                <div className="mb-4">
                                    <h3 className="text-xl font-bold text-white mb-2" style={{ fontFamily: "'Fuzzy Bubbles', cursive" }}>🗳️ Bỏ phiếu</h3>
                                    {myPlayer?.is_alive ? (
                                        <p className="text-gray-400 text-sm">Nhấn vào lá bài trong vòng tròn để chọn người treo cổ</p>
                                    ) : (
                                        <p className="text-gray-500 text-sm italic">💀 Bạn đã bị loại. Quan sát trận đấu.</p>
                                    )}
                                </div>
                            )}

                            {/* Circle Card Layout */}
                            <div className="w-full">
                                <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                                    👥 Người chơi ({alivePlayers.length} sống / {deadPlayers.length} chết)
                                </div>
                                <div className="players-circle-container">
                                    {myPlayer && (
                                        <div
                                            className={`circle-center-card ${(phase === "night" && myRole === "guard" && roleInfo?.nightAction && myPlayer.is_alive && !actionSubmitted && myPlayer.id !== lastGuardTarget) || (phase === "night" && myRole === "cupid" && round === 1 && myPlayer.is_alive && !actionSubmitted) ? "circle-card-votable" : ""}`}
                                            onClick={() => {
                                                if (phase === "night" && myRole === "guard" && roleInfo?.nightAction && myPlayer.is_alive && !actionSubmitted && myPlayer.id !== lastGuardTarget) {
                                                    setSelectedTarget([myPlayer.id]);
                                                } else if (phase === "night" && myRole === "cupid" && round === 1 && myPlayer.is_alive && !actionSubmitted) {
                                                    setSelectedTarget(prev => {
                                                        if (prev.includes(myPlayer.id)) return prev.filter(id => id !== myPlayer.id);
                                                        if (prev.length >= 2) return prev;
                                                        return [...prev, myPlayer.id];
                                                    });
                                                }
                                            }}
                                        >
                                            <RoleCard player={myPlayer} isFaceUp={!showRole} isCurrentUser={true} size="lg" isSelected={phase === "night" && selectedTarget.includes(myPlayer.id)} />
                                        </div>
                                    )}
                                    {otherPlayers.map((p, i) => {
                                        const isGuardBlocked = myRole === "guard" && p.id === lastGuardTarget;
                                        const isFirstNightOnlyRole = (myRole === 'thief' || myRole === 'cupid') && round > 1;
                                        const isCupidSelectable = myRole === 'cupid' && round === 1 && !actionSubmitted && p.is_alive;
                                        const isWitchSelectable = myRole === 'witch' && !witchKillSubmitted && !actionSubmitted && p.is_alive;
                                        const isNightSelectable = phase === "night" && roleInfo?.nightAction && myPlayer?.is_alive && p.is_alive && !actionSubmitted && (
                                            (myRole !== 'thief' && myRole !== 'cupid' && myRole !== 'witch' && !isFirstNightOnlyRole && (myRole === "guard" || p.id !== myPlayer?.id) && !isGuardBlocked)
                                            || isCupidSelectable
                                            || isWitchSelectable
                                        );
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
                                                        if (myRole === "piper" || myRole === "cupid") {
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
                                                <RoleCard player={p} isFaceUp={false} isCurrentUser={false} viewerRole={myRole || undefined} size="sm" isSelected={isSelectedCard} />
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Night Controls */}
                            {phase === "night" && (
                                <div className="mt-4 pt-4 border-t border-white/[0.06]">
                                    {/* Thief */}
                                    {myRole === "thief" && round === 1 && myPlayer?.is_alive && !actionSubmitted && (() => {
                                        const nightResults = gameState?.night_results as Record<string, unknown> | undefined;
                                        const extraCards = (nightResults?.thief_extra_cards || []) as string[];
                                        if (extraCards.length === 0) return (
                                            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400 text-sm text-center">⚠️ Không có lá bài thừa để chọn.</div>
                                        );
                                        return (
                                            <div>
                                                <p className="text-indigo-300 text-sm mb-3">🎭 Chọn 1 trong 2 lá bài để trở thành vai trò đó:</p>
                                                <div className="flex gap-4 justify-center">
                                                    {extraCards.map((roleId, idx) => {
                                                        const role = ROLES[roleId];
                                                        if (!role) return null;
                                                        return (
                                                            <button key={idx} onClick={() => handleThiefChoice(roleId)}
                                                                className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all cursor-pointer hover:scale-105 hover:shadow-lg ${role.faction === "werewolf" ? "border-red-500/40 bg-red-500/10 hover:bg-red-500/20" :
                                                                    role.faction === "solo" ? "border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20" :
                                                                        "border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20"}`}>
                                                                {role.cardImage && <img src={role.cardImage} alt={role.name} className="w-20 h-20 object-cover rounded-lg" draggable={false} />}
                                                                <span className="text-white text-sm font-bold" style={{ fontFamily: "'Fuzzy Bubbles', cursive" }}>{role.name}</span>
                                                                <span className={`text-xs px-2 py-0.5 rounded-full ${role.faction === "werewolf" ? "text-red-400 bg-red-500/10" : role.faction === "solo" ? "text-amber-400 bg-amber-500/10" : "text-emerald-400 bg-emerald-500/10"}`}>
                                                                    {role.faction === "werewolf" ? "🐺 Ma Sói" : role.faction === "solo" ? "🃏 Trung lập" : "🏘️ Dân Làng"}
                                                                </span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        );
                                    })()}
                                    {myRole === "thief" && round === 1 && actionSubmitted && (
                                        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm text-center">✅ Bạn đã chọn vai trò mới. Đang chờ...</div>
                                    )}

                                    {/* Cupid */}
                                    {myRole === "cupid" && round === 1 && myPlayer?.is_alive && !actionSubmitted && (
                                        <div>
                                            <p className="text-pink-300 text-sm mb-3">💘 Chọn 2 người để ghép đôi (nhấn vào lá bài bên trên):</p>
                                            {selectedTarget.length > 0 && (
                                                <p className="text-indigo-300 text-sm mb-3">
                                                    Đã chọn: <strong>{selectedTarget.map(id => players.find(pp => pp.id === id)?.name).filter(Boolean).join(", ")}</strong>
                                                    <span className="text-gray-500 ml-1">({selectedTarget.length}/2)</span>
                                                </p>
                                            )}
                                            <button onClick={handleNightAction} disabled={selectedTarget.length !== 2}
                                                className="px-7 py-3 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(236,72,153,0.3)] hover:-translate-y-0.5 transition-all disabled:opacity-30 disabled:cursor-default cursor-pointer border-0">
                                                💘 Ghép đôi
                                            </button>
                                        </div>
                                    )}
                                    {myRole === "cupid" && round === 1 && actionSubmitted && (
                                        <div className="p-3 bg-pink-500/10 border border-pink-500/30 rounded-xl text-pink-400 text-sm text-center">💘 Đã ghép đôi. Đang chờ...</div>
                                    )}

                                    {/* Witch */}
                                    {myRole === "witch" && myPlayer?.is_alive && !actionSubmitted && (() => {
                                        const nightResults = gameState?.night_results as Record<string, unknown> | undefined;
                                        const targets = (gameState?.current_targets || {}) as Record<string, unknown>;
                                        const wolfVoteResult = resolveWolfVotes(targets);
                                        const aliveWolves = players.filter(p => p.is_alive && p.role && ROLES[p.role]?.faction === 'werewolf');
                                        const totalWolves = aliveWolves.length;
                                        const wolfVotedCount = Object.keys(wolfVoteResult.votes).length;
                                        const wolvesReady = wolfVotedCount >= totalWolves && !wolfVoteResult.isTie;
                                        const wolfVictimId = wolvesReady ? wolfVoteResult.target : null;
                                        const wolfVictimName = wolfVictimId ? players.find(p => p.id === wolfVictimId)?.name : null;
                                        const hasHeal = nightResults?.witchHasHeal !== false;
                                        const hasPoison = nightResults?.witchHasPoison !== false;
                                        return (
                                            <div className="space-y-4">
                                                {!wolvesReady ? (
                                                    <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-sm text-center"><span className="text-amber-400">🐺 Bầy sói đang chọn nạn nhân...</span></div>
                                                ) : (
                                                    <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm">
                                                        <span className="text-red-400">🐺 Nạn nhân bị Sói cắn đêm nay: </span><strong className="text-white">{wolfVictimName}</strong>
                                                    </div>
                                                )}
                                                {wolvesReady && hasHeal && wolfVictimId && !witchSaveSubmitted && (
                                                    <button onClick={handleWitchSave} className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(16,185,129,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0">
                                                        💚 Dùng bình cứu (cứu {wolfVictimName})
                                                    </button>
                                                )}
                                                {wolvesReady && !hasHeal && <div className="p-2 rounded-lg bg-gray-500/10 text-gray-500 text-xs text-center">Bình cứu đã hết</div>}
                                                {witchSaveSubmitted && <div className="p-2 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm text-center">💚 Đã dùng bình cứu!</div>}
                                                {hasPoison && !witchKillSubmitted && (
                                                    <div>
                                                        <p className="text-purple-300 text-xs mb-2">☠️ Chọn mục tiêu để dùng bình độc (nhấn lá bài bên trên):</p>
                                                        {selectedTarget.length > 0 && (
                                                            <p className="text-purple-300 text-sm mb-2">Mục tiêu: <strong>{players.find(p => p.id === selectedTarget[0])?.name}</strong></p>
                                                        )}
                                                        <button onClick={handleWitchKill} disabled={selectedTarget.length === 0}
                                                            className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-700 to-red-700 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all disabled:opacity-30 disabled:cursor-default cursor-pointer border-0">
                                                            ☠️ Dùng bình độc
                                                        </button>
                                                    </div>
                                                )}
                                                {!hasPoison && <div className="p-2 rounded-lg bg-gray-500/10 text-gray-500 text-xs text-center">Bình độc đã hết</div>}
                                                {witchKillSubmitted && <div className="p-2 bg-purple-500/10 border border-purple-500/30 rounded-xl text-purple-400 text-sm text-center">☠️ Đã dùng bình độc!</div>}
                                                {!witchSaveSubmitted && !witchKillSubmitted && (
                                                    <button onClick={handleWitchSkip} className="w-full py-2 rounded-xl border border-white/10 bg-white/[0.04] text-gray-400 hover:bg-white/[0.08] transition-all cursor-pointer text-sm">⏭️ Không dùng thuốc đêm nay</button>
                                                )}
                                                {witchSaveSubmitted && !witchKillSubmitted && (
                                                    <button onClick={handleWitchSkip} className="w-full py-2 rounded-xl border border-white/10 bg-white/[0.04] text-gray-400 hover:bg-white/[0.08] transition-all cursor-pointer text-sm">⏭️ Xong (không dùng bình độc)</button>
                                                )}
                                            </div>
                                        );
                                    })()}
                                    {myRole === "witch" && actionSubmitted && (
                                        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm text-center">🧪 Đã xong. Đang chờ...</div>
                                    )}

                                    {/* Wolf Pack */}
                                    {(myRole === "werewolf" || myRole === "alpha_wolf") && myPlayer?.is_alive && (() => {
                                        const targets = (gameState?.current_targets || {}) as Record<string, unknown>;
                                        const wolfResult = resolveWolfVotes(targets);
                                        const aliveWolves = players.filter(p => p.is_alive && p.role && ROLES[p.role]?.faction === 'werewolf');
                                        const totalWolves = aliveWolves.length;
                                        const votedCount = Object.keys(wolfResult.votes).length;
                                        return (
                                            <div>
                                                <p className="text-red-300 text-sm mb-3">🐺 Bầy sói ({votedCount}/{totalWolves} đã vote):</p>
                                                <div className="space-y-1 mb-3">
                                                    {aliveWolves.map(wolf => {
                                                        const wolfVotedTarget = wolfResult.votes[wolf.id];
                                                        const targetName = wolfVotedTarget ? players.find(p => p.id === wolfVotedTarget)?.name : null;
                                                        return (
                                                            <div key={wolf.id} className="flex items-center gap-2 text-sm">
                                                                <span className="text-gray-400">{wolf.name === playerName ? `${wolf.name} (Bạn)` : wolf.name}:</span>
                                                                {targetName ? <span className="text-red-400 font-semibold">🎯 {targetName}</span> : <span className="text-gray-600 italic">chưa vote</span>}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                                {selectedTarget.length > 0 && !actionSubmitted && (
                                                    <p className="text-red-300 text-sm mb-2">Bạn chọn: <strong>{players.find(p => p.id === selectedTarget[0])?.name}</strong></p>
                                                )}
                                                {!actionSubmitted ? (
                                                    <button onClick={handleNightAction} disabled={selectedTarget.length === 0}
                                                        className="px-7 py-3 rounded-xl bg-gradient-to-r from-red-700 to-red-900 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(239,68,68,0.3)] hover:-translate-y-0.5 transition-all disabled:opacity-30 disabled:cursor-default cursor-pointer border-0">
                                                        🐺 Vote cắn
                                                    </button>
                                                ) : (
                                                    <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm text-center">🐺 Đã vote. Đang chờ bầy sói...</div>
                                                )}
                                                {wolfResult.isTie && votedCount === totalWolves && (
                                                    <div className="mt-2 p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-400 text-sm text-center">⚠️ Hòa phiếu! Bầy sói cần vote lại.</div>
                                                )}
                                            </div>
                                        );
                                    })()}

                                    {/* Standard night roles (Guard, Seer, Piper) */}
                                    {myRole !== "thief" && myRole !== "cupid" && myRole !== "witch" && myRole !== "werewolf" && myRole !== "alpha_wolf" && roleInfo?.nightAction && myPlayer?.is_alive && !((myRole === 'thief' || myRole === 'cupid') && round > 1) && (
                                        <div>
                                            {selectedTarget.length > 0 && (
                                                <p className="text-indigo-300 text-sm mb-3">
                                                    Đã chọn: <strong>{selectedTarget.map(id => players.find(pp => pp.id === id)?.name).filter(Boolean).join(", ")}</strong>
                                                    {myRole === "piper" && <span className="text-gray-500 ml-1">({selectedTarget.length}/2)</span>}
                                                </p>
                                            )}
                                            {!actionSubmitted ? (
                                                <button onClick={handleNightAction} disabled={myRole === "piper" ? selectedTarget.length !== 2 : selectedTarget.length === 0}
                                                    className="px-7 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all disabled:opacity-30 disabled:cursor-default cursor-pointer border-0">
                                                    ✅ Xác nhận hành động
                                                </button>
                                            ) : (
                                                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm text-center">✅ Đã gửi hành động. Đang chờ...</div>
                                            )}
                                            {myRole === "seer" && seerCheckResult && (
                                                <div className={`mt-4 p-4 rounded-xl font-semibold text-sm animate-[fadeInUp_0.6s_ease] ${seerCheckResult.isWerewolf ? "bg-red-500/10 border border-red-500/30 text-red-400" : "bg-emerald-500/10 border border-emerald-500/30 text-emerald-400"}`}>
                                                    🔮 {seerCheckResult.name} là {seerCheckResult.isWerewolf ? "🐺 Ma Sói!" : "✅ Không phải sói."}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Host: resolve night */}
                                    {isHost && (
                                        <div className="mt-3">
                                            <button onClick={handleResolveNight}
                                                className="w-full py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold text-sm hover:shadow-[0_8px_24px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0">
                                                ☀️ Kết thúc đêm → Công bố kết quả
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Day → Vote */}
                            {phase === "day" && isHost && (
                                <div className="mt-4 pt-4 border-t border-white/[0.06]">
                                    <button onClick={handleAdvanceToVote}
                                        className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold text-base hover:shadow-[0_8px_24px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0">
                                        🗳️ Chuyển sang bỏ phiếu
                                    </button>
                                </div>
                            )}

                            {/* Vote Controls */}
                            {phase === "vote" && myPlayer?.is_alive && (
                                <div className="mt-4 pt-4 border-t border-white/[0.06]">
                                    {voteTarget && (
                                        <p className="text-purple-300 text-sm mb-3">Đã chọn: <strong>{players.find(p => p.id === voteTarget)?.name}</strong></p>
                                    )}
                                    {!voteSubmitted ? (
                                        <button onClick={handleVote} disabled={!voteTarget}
                                            className="px-7 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all disabled:opacity-30 disabled:cursor-default cursor-pointer border-0">
                                            ✅ Xác nhận bỏ phiếu
                                        </button>
                                    ) : (
                                        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm text-center">✅ Đã bỏ phiếu. Đang chờ kết quả...</div>
                                    )}
                                    {isHost && (
                                        <button onClick={handleResolveVotes}
                                            className="w-full mt-3 py-3 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold text-sm hover:shadow-[0_8px_24px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0">
                                            📊 Kết thúc bỏ phiếu → Công bố kết quả
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* End Phase */}
                    {phase === "end" && gameState && (
                        <EndPhase gameState={gameState} players={players} playerName={playerName} myRole={myRole} isHost={isHost} roomId={roomId} announcement={announcement} />
                    )}
                </main>

                {/* Sidebar */}
                <GameSidebar
                    roomId={roomId}
                    playerName={playerName}
                    copied={copied}
                    onCopyRoomCode={copyRoomCode}
                    isHost={isHost}
                    phase={phase}
                    cancellingGame={cancellingGame}
                    onCancelGame={handleCancelGame}
                />
            </div>
        </div>
    );
}
