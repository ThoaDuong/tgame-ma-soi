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
}

export interface NightResult {
    killed: string[];                // Player IDs killed this night
    protected: string | null;        // Player ID that was protected
    seerResult: { targetId: string; isWerewolf: boolean } | null;
    piperCharmed: string[] | null;   // Player IDs charmed this night
    message: string;                 // TGame announcement
}

export function resolveNight(
    actions: NightActions,
    players: Player[]
): NightResult {
    const killed: string[] = [];
    let protectedId: string | null = null;
    let seerResult: NightResult["seerResult"] = null;

    // 1. Guard protection
    if (actions.guardTarget) {
        protectedId = actions.guardTarget;
    }

    // 2. Wolf attack
    if (actions.wolfTarget) {
        // Check if guard protected the target
        if (actions.wolfTarget !== protectedId) {
            // Check if witch saves
            if (!actions.witchSave) {
                killed.push(actions.wolfTarget);
            }
        }
    }

    // 3. Witch kill (separate from wolf attack)
    if (actions.witchKill && !killed.includes(actions.witchKill)) {
        killed.push(actions.witchKill);
    }

    // 4. Seer check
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

    // 5. Pied Piper charm
    let piperCharmed: string[] | null = null;
    if (actions.piperTargets && actions.piperTargets.length > 0) {
        piperCharmed = actions.piperTargets;
    }

    // 6. Thief role swap (handled via submitNightAction directly)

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

    return { killed, protected: protectedId, seerResult, piperCharmed, message };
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
    players: Player[]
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

export type WinnerFaction = "villager" | "werewolf" | null;

export function checkWin(players: Player[]): {
    winner: WinnerFaction;
    message: string;
} {
    const alive = players.filter((p) => p.is_alive);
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

    // Update game state
    await supabase
        .from("game_states")
        .update({
            phase: "day",
            night_results: {
                killed: nightResult.killed,
                protected: nightResult.protected,
                message: nightResult.message,
            },
            current_targets: {},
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
    await supabase
        .from("game_states")
        .update({
            phase: "night",
            round: currentRound + 1,
            current_targets: {},
            night_results: {},
            updated_at: new Date().toISOString(),
        })
        .eq("room_id", roomId);
}

export async function endGame(
    roomId: string,
    winner: string
): Promise<void> {
    // Update game state
    await supabase
        .from("game_states")
        .update({
            phase: "end",
            night_results: { winner },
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
        .select("current_targets")
        .eq("room_id", roomId)
        .single();

    const currentTargets = (gs?.current_targets as Record<string, unknown>) || {};
    currentTargets[actionKey] = value;

    await supabase
        .from("game_states")
        .update({
            current_targets: currentTargets,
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

export function getNightRoles(players: Player[]): {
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
            return role?.nightAction;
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
