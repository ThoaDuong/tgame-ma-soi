/**
 * TGame: Ma Sói — Game Engine
 * Handles phase transitions, night action resolution, and game flow.
 * All state changes go through Supabase for realtime sync.
 */

import { supabase } from "./supabase";
import type { Player, GameState } from "./types";
import { ROLES } from "./roleConfig";

// ========================
// Night Action Resolution
// ========================

export interface NightActions {
    wolfTarget: string | null;       // Player ID targeted by wolves
    guardTarget: string | null;      // Player ID protected by guard
    seerTarget: string | null;       // Player ID checked by seer
    witchSave: boolean;              // Did witch use save potion?
    witchKill: string | null;        // Player ID killed by witch
    hunterTarget: string | null;     // Hunter's revenge target (on death)
    piperTargets: string[] | null;   // Player IDs charmed by Pied Piper
    thiefChoice: string | null;      // Role ID chosen by Thief
    cupidTargets: string[] | null;   // Player IDs chosen as couple by Cupid
}

export interface NightResult {
    killed: string[];                // Player IDs killed this night
    protected: string | null;        // Player ID that was protected
    seerResult: { targetId: string; isWerewolf: boolean } | null;
    piperCharmed: string[] | null;   // All charmed player IDs (accumulated)
    coupleFormed: string[] | null;   // Player IDs formed as couple (first night)
    hunterDied: string | null;       // Hunter player ID if hunter was killed
    elderLives: number;              // Elder's remaining lives
    message: string;                 // TGame announcement
}

export function resolveNight(
    actions: NightActions,
    players: Player[],
    couple: string[] | null,     // existing couple from previous nights
    elderLives?: number,         // elder's remaining lives (default 2)
    existingCharmed?: string[]   // charmed players accumulated from previous nights
): NightResult {
    const killed: string[] = [];
    let protectedId: string | null = null;
    let seerResult: NightResult["seerResult"] = null;
    let coupleFormed: string[] | null = null;

    // 1. Cupid — form couple (first night, stored separately)
    if (actions.cupidTargets && actions.cupidTargets.length === 2) {
        coupleFormed = actions.cupidTargets;
    }

    // The active couple is either newly formed or carried from previous nights
    const activeCouple = coupleFormed || couple || null;

    // 2. Guard protection
    if (actions.guardTarget) {
        protectedId = actions.guardTarget;
    }

    // 3. Wolf attack
    if (actions.wolfTarget) {
        // Check if guard protected the target
        if (actions.wolfTarget !== protectedId) {
            // Check if witch saves
            if (!actions.witchSave) {
                killed.push(actions.wolfTarget);
            }
        }
    }

    // 4. Witch kill (separate from wolf attack)
    if (actions.witchKill && !killed.includes(actions.witchKill)) {
        killed.push(actions.witchKill);
    }

    // 5. Seer check
    if (actions.seerTarget) {
        const targetPlayer = players.find((p) => p.id === actions.seerTarget);
        if (targetPlayer?.role) {
            const role = ROLES[targetPlayer.role];
            seerResult = {
                targetId: actions.seerTarget,
                isWerewolf: role?.faction === "werewolf",
            };
        }
    }

    // 6. Pied Piper charm — accumulate with existing charmed
    const prevCharmed = existingCharmed || [];
    let allCharmed = [...prevCharmed];
    if (actions.piperTargets && actions.piperTargets.length > 0) {
        for (const id of actions.piperTargets) {
            if (!allCharmed.includes(id)) allCharmed.push(id);
        }
    }
    // Remove dead players from charmed list
    allCharmed = allCharmed.filter(id => {
        const p = players.find(pl => pl.id === id);
        return p?.is_alive && !killed.includes(id);
    });

    // 7. Couple linked death — if one lover is killed, the other dies too
    if (activeCouple && activeCouple.length === 2) {
        const [lover1, lover2] = activeCouple;
        if (killed.includes(lover1) && !killed.includes(lover2)) {
            // Check lover2 is still alive
            const lover2Player = players.find(p => p.id === lover2);
            if (lover2Player?.is_alive) killed.push(lover2);
        } else if (killed.includes(lover2) && !killed.includes(lover1)) {
            const lover1Player = players.find(p => p.id === lover1);
            if (lover1Player?.is_alive) killed.push(lover1);
        }
    }

    // 8. Elder — survives first kill
    const elderPlayer = players.find(p => p.role === 'elder' && p.is_alive);
    let newElderLives = elderLives ?? 2;
    if (elderPlayer && killed.includes(elderPlayer.id)) {
        newElderLives = Math.max(0, newElderLives - 1);
        if (newElderLives > 0) {
            // Elder survives! Remove from killed list
            const idx = killed.indexOf(elderPlayer.id);
            if (idx !== -1) killed.splice(idx, 1);
        }
    }

    // 9. Detect if Hunter is among the killed
    const hunterDied = killed.find(id => {
        const p = players.find(pl => pl.id === id);
        return p?.role === 'hunter';
    }) || null;

    // Build message
    const killedNames = killed
        .map((id) => players.find((p) => p.id === id)?.name)
        .filter(Boolean);

    let message: string;
    if (killedNames.length === 0) {
        message = "☀️ Trời sáng rồi! Đêm qua không ai bị hại.";
    } else if (killedNames.length === 1) {
        message = `☀️ Trời sáng rồi! Đêm qua, **${killedNames[0]}** đã bị giết.`;
    } else {
        message = `☀️ Trời sáng rồi! Đêm qua, **${killedNames.join("** và **")}** đã bị giết.`;
    }

    if (hunterDied) {
        const hunterName = players.find(p => p.id === hunterDied)?.name;
        message += ` 🏹 **${hunterName}** là Thợ Săn! Trước khi chết, Thợ Săn được rút súng bắn 1 người!`;
    }

    return { killed, protected: protectedId, seerResult, piperCharmed: allCharmed.length > 0 ? allCharmed : null, coupleFormed, hunterDied, elderLives: newElderLives, message };
}

// ========================
// Vote Resolution
// ========================

export interface VoteResult {
    target: string | null;           // Player ID with most votes
    targetName: string | null;
    count: number;
    isTie: boolean;
    message: string;
}

export function resolveVotes(
    votes: Record<string, string>,   // voterId -> targetId
    players: Player[],
    couple: string[] | null          // for linked death on vote
): VoteResult {
    const voteCounts: Record<string, number> = {};

    // Count votes
    for (const targetId of Object.values(votes)) {
        voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
    }

    // Find max
    let maxCount = 0;
    let maxTargets: string[] = [];

    for (const [targetId, count] of Object.entries(voteCounts)) {
        if (count > maxCount) {
            maxCount = count;
            maxTargets = [targetId];
        } else if (count === maxCount) {
            maxTargets.push(targetId);
        }
    }

    const isTie = maxTargets.length > 1;

    if (isTie || maxTargets.length === 0) {
        return {
            target: null,
            targetName: null,
            count: maxCount,
            isTie,
            message: "⚖️ Kết quả bỏ phiếu: Hòa! Không ai bị treo cổ hôm nay.",
        };
    }

    const targetPlayer = players.find((p) => p.id === maxTargets[0]);
    const targetName = targetPlayer?.name || "???";
    const targetRole = targetPlayer?.role ? ROLES[targetPlayer.role] : null;

    return {
        target: maxTargets[0],
        targetName,
        count: maxCount,
        isTie: false,
        message: `🪢 Kết quả bỏ phiếu: **${targetName}** bị treo cổ với ${maxCount} phiếu! Họ là **${targetRole?.name || "???"}** (${targetRole?.faction === "werewolf" ? "Phe Sói 🐺" : targetRole?.faction === "solo" ? "Phe Solo 🎭" : "Phe Dân 🏘️"}).`,
    };
}

// ========================
// Win Condition Check
// ========================

export type WinnerFaction = "villager" | "werewolf" | "solo" | null;

export function checkWin(
    players: Player[],
    charmedPlayers?: string[]
): {
    winner: WinnerFaction;
    message: string;
} {
    const alive = players.filter((p) => p.is_alive);

    // Piper solo win: all alive non-piper players are charmed
    const piperAlive = alive.find(p => p.role === 'piper');
    if (piperAlive && charmedPlayers && charmedPlayers.length > 0) {
        const nonPiperAlive = alive.filter(p => p.role !== 'piper');
        const allCharmed = nonPiperAlive.every(p => charmedPlayers.includes(p.id));
        if (allCharmed && nonPiperAlive.length > 0) {
            return {
                winner: "solo",
                message: "🎶 **Phe Solo chiến thắng!** Kẻ Thổi Sáo đã thôi miên tất cả người chơi!",
            };
        }
    }

    const wolves = alive.filter((p) => {
        if (!p.role) return false;
        const role = ROLES[p.role];
        return role?.faction === "werewolf";
    });
    const villagers = alive.filter((p) => {
        if (!p.role) return false;
        const role = ROLES[p.role];
        return role?.faction !== "werewolf";
    });

    // Wolves win when they >= villagers
    if (wolves.length >= villagers.length) {
        return {
            winner: "werewolf",
            message:
                "🐺 **Phe Ma Sói chiến thắng!** Sói đã áp đảo dân làng.",
        };
    }

    // Villagers win when all wolves dead
    if (wolves.length === 0) {
        return {
            winner: "villager",
            message:
                "🏘️ **Phe Dân Làng chiến thắng!** Tất cả Ma Sói đã bị tiêu diệt.",
        };
    }

    return { winner: null, message: "" };
}

// ========================
// Phase Transitions (Supabase)
// ========================

export async function advanceToDay(
    roomId: string,
    nightResult: NightResult
): Promise<void> {
    // Kill players
    for (const playerId of nightResult.killed) {
        await supabase
            .from("players")
            .update({ is_alive: false })
            .eq("id", playerId);
    }

    // Preserve persisted data from existing night_results
    const { data: gs } = await supabase
        .from("game_states")
        .select("night_results")
        .eq("room_id", roomId)
        .single();
    const existing = (gs?.night_results as Record<string, unknown>) || {};

    // Build update payload preserving all persistent fields
    const nightResultsPayload: Record<string, unknown> = {
        killed: nightResult.killed,
        protected: nightResult.protected,
        lastGuardTarget: nightResult.protected,
        message: nightResult.message,
    };

    // Preserve role_assignments and thief_extra_cards
    if (existing.role_assignments) nightResultsPayload.role_assignments = existing.role_assignments;
    if (existing.thief_extra_cards) nightResultsPayload.thief_extra_cards = existing.thief_extra_cards;

    // Persist couple (newly formed or carried over)
    if (nightResult.coupleFormed) {
        nightResultsPayload.couple = nightResult.coupleFormed;
    } else if (existing.couple) {
        nightResultsPayload.couple = existing.couple;
    }

    // Persist witch potion state
    if (existing.witchHasHeal !== undefined) nightResultsPayload.witchHasHeal = existing.witchHasHeal;
    if (existing.witchHasPoison !== undefined) nightResultsPayload.witchHasPoison = existing.witchHasPoison;

    // If witch used heal this night, mark it as consumed
    if (nightResult.protected !== null || existing.witchHasHeal !== undefined) {
        // We check current_targets for whether witch actually used potions
    }

    // Persist hunter death flag for UI
    if (nightResult.hunterDied) nightResultsPayload.hunterDied = nightResult.hunterDied;

    // Persist elder lives
    nightResultsPayload.elderLives = nightResult.elderLives;

    // Persist accumulated charmed players
    if (nightResult.piperCharmed && nightResult.piperCharmed.length > 0) {
        nightResultsPayload.charmedPlayers = nightResult.piperCharmed;
    } else if (existing.charmedPlayers) {
        nightResultsPayload.charmedPlayers = existing.charmedPlayers;
    }

    // Update game state
    await supabase
        .from("game_states")
        .update({
            phase: "day",
            night_results: nightResultsPayload,
            current_targets: {},
            updated_at: new Date().toISOString(),
        })
        .eq("room_id", roomId);
}

/**
 * Hunter's revenge: when the hunter dies, they shoot one player.
 * This kills the target and handles couple-linked death.
 */
export async function submitHunterRevenge(
    roomId: string,
    targetPlayerId: string
): Promise<void> {
    // Get current state
    const { data: gs } = await supabase
        .from("game_states")
        .select("night_results")
        .eq("room_id", roomId)
        .single();
    const nightResults = (gs?.night_results as Record<string, unknown>) || {};
    const couple = (nightResults.couple as string[] | undefined) || null;

    // Kill the target
    await supabase
        .from("players")
        .update({ is_alive: false })
        .eq("id", targetPlayerId);

    // Get target name for announcement
    const { data: targetPlayer } = await supabase
        .from("players")
        .select("name")
        .eq("id", targetPlayerId)
        .single();

    const additionalKilled: string[] = [];

    // Couple-linked death: if hunter shoots a lover, the other dies too
    if (couple && couple.length === 2) {
        const [lover1, lover2] = couple;
        let coupledVictim: string | null = null;
        if (targetPlayerId === lover1) coupledVictim = lover2;
        else if (targetPlayerId === lover2) coupledVictim = lover1;
        if (coupledVictim) {
            const { data: coupledPlayer } = await supabase
                .from("players")
                .select("is_alive, name")
                .eq("id", coupledVictim)
                .single();
            if (coupledPlayer?.is_alive) {
                await supabase
                    .from("players")
                    .update({ is_alive: false })
                    .eq("id", coupledVictim);
                additionalKilled.push(coupledVictim);
            }
        }
    }

    // Update announcement message
    let msg = nightResults.message as string || '';
    msg += ` 🏹 Thợ Săn bắn chết **${targetPlayer?.name}**!`;
    if (additionalKilled.length > 0) {
        const { data: coupledP } = await supabase
            .from("players")
            .select("name")
            .eq("id", additionalKilled[0])
            .single();
        if (coupledP?.name) {
            msg += ` 💔 **${coupledP.name}** cũng chết theo vì mất đi người yêu!`;
        }
    }

    // Clear hunterDied flag and update message
    await supabase
        .from("game_states")
        .update({
            night_results: { ...nightResults, hunterDied: null, message: msg },
            updated_at: new Date().toISOString(),
        })
        .eq("room_id", roomId);
}

export async function advanceToVote(roomId: string): Promise<void> {
    await supabase
        .from("game_states")
        .update({
            phase: "vote",
            current_targets: {},
            updated_at: new Date().toISOString(),
        })
        .eq("room_id", roomId);
}

export async function advanceToNight(
    roomId: string,
    currentRound: number
): Promise<void> {
    // Preserve persistent data from existing night_results
    const { data: gs } = await supabase
        .from("game_states")
        .select("night_results")
        .eq("room_id", roomId)
        .single();
    const existing = (gs?.night_results as Record<string, unknown>) || {};

    const nightResultsPayload: Record<string, unknown> = {};

    // Carry over all persistent fields
    if (existing.role_assignments) nightResultsPayload.role_assignments = existing.role_assignments;
    if (existing.thief_extra_cards) nightResultsPayload.thief_extra_cards = existing.thief_extra_cards;
    if (existing.lastGuardTarget) nightResultsPayload.lastGuardTarget = existing.lastGuardTarget;
    if (existing.couple) nightResultsPayload.couple = existing.couple;
    if (existing.witchHasHeal !== undefined) nightResultsPayload.witchHasHeal = existing.witchHasHeal;
    if (existing.witchHasPoison !== undefined) nightResultsPayload.witchHasPoison = existing.witchHasPoison;
    if (existing.elderLives !== undefined) nightResultsPayload.elderLives = existing.elderLives;
    if (existing.charmedPlayers) nightResultsPayload.charmedPlayers = existing.charmedPlayers;

    await supabase
        .from("game_states")
        .update({
            phase: "night",
            round: currentRound + 1,
            current_targets: {},
            night_results: nightResultsPayload,
            updated_at: new Date().toISOString(),
        })
        .eq("room_id", roomId);
}

export async function endGame(
    roomId: string,
    winner: string
): Promise<void> {
    // Preserve existing night_results (role_assignments, etc.)
    const { data: gs } = await supabase
        .from("game_states")
        .select("night_results")
        .eq("room_id", roomId)
        .single();
    const existing = (gs?.night_results as Record<string, unknown>) || {};

    // Update game state
    await supabase
        .from("game_states")
        .update({
            phase: "end",
            night_results: { ...existing, winner },
            updated_at: new Date().toISOString(),
        })
        .eq("room_id", roomId);

    // Update room status
    await supabase
        .from("rooms")
        .update({ status: "finished" })
        .eq("id", roomId);
}

// ========================
// Night Action Submission
// ========================

export async function submitNightAction(
    roomId: string,
    actionKey: string,
    value: string | string[] | boolean | null
): Promise<void> {
    // Get current targets
    const { data: gs } = await supabase
        .from("game_states")
        .select("current_targets, night_results")
        .eq("room_id", roomId)
        .single();

    const currentTargets = (gs?.current_targets as Record<string, unknown>) || {};
    currentTargets[actionKey] = value;

    // If witch uses heal or poison, update the persistent potion state
    const nightResults = (gs?.night_results as Record<string, unknown>) || {};
    let updatedNightResults: Record<string, unknown> | undefined;

    if (actionKey === "witchSave" && value === true) {
        updatedNightResults = { ...nightResults, witchHasHeal: false };
    } else if (actionKey === "witchKill" && value !== null) {
        updatedNightResults = { ...nightResults, witchHasPoison: false };
    }

    const updatePayload: Record<string, unknown> = {
        current_targets: currentTargets,
        updated_at: new Date().toISOString(),
    };
    if (updatedNightResults) {
        updatePayload.night_results = updatedNightResults;
    }

    await supabase
        .from("game_states")
        .update(updatePayload)
        .eq("room_id", roomId);
}

/**
 * Submit a wolf's individual vote for the night kill target.
 * Each wolf's vote is stored as wolfVote_{wolfPlayerId} in current_targets.
 */
export async function submitWolfVote(
    roomId: string,
    wolfPlayerId: string,
    targetId: string
): Promise<void> {
    const { data: gs } = await supabase
        .from("game_states")
        .select("current_targets")
        .eq("room_id", roomId)
        .single();

    const currentTargets = (gs?.current_targets as Record<string, unknown>) || {};
    currentTargets[`wolfVote_${wolfPlayerId}`] = targetId;

    await supabase
        .from("game_states")
        .update({
            current_targets: currentTargets,
            updated_at: new Date().toISOString(),
        })
        .eq("room_id", roomId);
}

export interface WolfVoteResult {
    target: string | null;           // Resolved target (null if no votes or tie)
    isTie: boolean;                  // True if there's a tie
    tiedTargets: string[];           // Target IDs that are tied
    votes: Record<string, string>;   // wolfPlayerId -> targetId
    voteCounts: Record<string, number>; // targetId -> vote count
}

/**
 * Resolve wolf votes from current_targets.
 * Returns structured result with tie info so the host can force a re-vote.
 */
export function resolveWolfVotes(
    currentTargets: Record<string, unknown>
): WolfVoteResult {
    const votes: Record<string, string> = {};
    const voteCounts: Record<string, number> = {};

    for (const [key, value] of Object.entries(currentTargets)) {
        if (key.startsWith("wolfVote_") && typeof value === "string") {
            const wolfId = key.replace("wolfVote_", "");
            votes[wolfId] = value;
            voteCounts[value] = (voteCounts[value] || 0) + 1;
        }
    }

    if (Object.keys(votes).length === 0) {
        return { target: null, isTie: false, tiedTargets: [], votes, voteCounts };
    }

    // Find max vote count
    let maxCount = 0;
    let maxTargets: string[] = [];
    for (const [targetId, count] of Object.entries(voteCounts)) {
        if (count > maxCount) {
            maxCount = count;
            maxTargets = [targetId];
        } else if (count === maxCount) {
            maxTargets.push(targetId);
        }
    }

    const isTie = maxTargets.length > 1;
    return {
        target: isTie ? null : maxTargets[0],
        isTie,
        tiedTargets: isTie ? maxTargets : [],
        votes,
        voteCounts,
    };
}

/**
 * Clear all wolf votes from current_targets (for re-voting on tie).
 */
export async function clearWolfVotes(roomId: string): Promise<void> {
    const { data: gs } = await supabase
        .from("game_states")
        .select("current_targets")
        .eq("room_id", roomId)
        .single();

    const currentTargets = (gs?.current_targets as Record<string, unknown>) || {};
    const cleaned: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(currentTargets)) {
        if (!key.startsWith("wolfVote_")) {
            cleaned[key] = value;
        }
    }

    await supabase
        .from("game_states")
        .update({
            current_targets: cleaned,
            updated_at: new Date().toISOString(),
        })
        .eq("room_id", roomId);
}

// ========================
// Vote Submission
// ========================

export async function submitVote(
    roomId: string,
    voterId: string,
    targetId: string
): Promise<void> {
    const { data: gs } = await supabase
        .from("game_states")
        .select("current_targets")
        .eq("room_id", roomId)
        .single();

    const votes = (gs?.current_targets as Record<string, unknown>) || {};
    votes[voterId] = targetId;

    await supabase
        .from("game_states")
        .update({
            current_targets: votes,
            updated_at: new Date().toISOString(),
        })
        .eq("room_id", roomId);
}

// ========================
// Get roles that need night actions
// ========================

export function getNightRoles(players: Player[], currentRound: number): {
    roleId: string;
    playerId: string;
    playerName: string;
    roleName: string;
    icon: string;
    priority: number;
}[] {
    return players
        .filter((p) => {
            if (!p.is_alive || !p.role) return false;
            const role = ROLES[p.role];
            if (!role?.nightAction) return false;

            // Thief & Cupid only act on Night 1
            if ((p.role === "thief" || p.role === "cupid") && currentRound > 1) {
                return false;
            }

            return true;
        })
        .map((p) => {
            const role = ROLES[p.role!];
            return {
                roleId: p.role!,
                playerId: p.id,
                playerName: p.name,
                roleName: role.name,
                icon: role.icon,
                priority: role.nightPriority,
            };
        })
        .sort((a, b) => a.priority - b.priority);
}
