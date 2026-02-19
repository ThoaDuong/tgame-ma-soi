import { Player, RoleConfig } from "./types";
import { ROLES, getRoleSetup } from "./roleConfig";

/**
 * Generate a random 6-character room code
 */
export function generateRoomCode(): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Exclude confusing chars
    let code = "";
    for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
}

/**
 * Shuffle array using Fisher-Yates algorithm
 */
function shuffle<T>(array: T[]): T[] {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

/**
 * Assign roles to players based on player count
 * Returns a map of player_id -> role_id
 */
export function assignRoles(
    players: Player[]
): Map<string, string> | null {
    const count = players.length;
    const setup = getRoleSetup(count);

    if (!setup) return null;

    // Build role list
    const roleList: string[] = [];

    for (const { roleId, count: roleCount } of setup.roles) {
        if (roleId === "villager") continue; // Fill remaining later
        for (let i = 0; i < roleCount; i++) {
            roleList.push(roleId);
        }
    }

    // Fill remaining with villagers
    const remaining = count - roleList.length;
    for (let i = 0; i < remaining; i++) {
        roleList.push("villager");
    }

    // Shuffle and assign
    const shuffled = shuffle(roleList);
    const assignments = new Map<string, string>();

    players.forEach((player, index) => {
        assignments.set(player.id, shuffled[index]);
    });

    return assignments;
}

/**
 * Assign roles from custom host configuration
 */
export function assignRolesFromConfig(
    players: Player[],
    config: RoleConfig
): { assignments: Map<string, string>; thiefExtraCards: string[] } {
    const count = players.length;
    const roleList: string[] = [];

    // Add werewolves
    for (let i = 0; i < config.werewolfCount; i++) {
        roleList.push("werewolf");
    }

    // Add enabled special roles
    const hasThief = config.enabledRoles.includes("thief");
    for (const roleId of config.enabledRoles) {
        if (roleId !== "villager" && roleId !== "werewolf") {
            roleList.push(roleId);
        }
    }

    // Fill remaining with villagers
    const remaining = count - roleList.length;
    for (let i = 0; i < remaining; i++) {
        roleList.push("villager");
    }

    // Generate 2 extra cards for thief from mixed pool (all role types)
    let thiefExtraCards: string[] = [];
    if (hasThief) {
        const extraPool = [
            "villager", "villager",
            "seer", "guard", "hunter", "witch",
            "werewolf",
        ];
        const shuffledPool = shuffle(extraPool);
        thiefExtraCards = shuffledPool.slice(0, 2);
    }

    // Shuffle and assign
    const shuffled = shuffle(roleList);
    const assignments = new Map<string, string>();
    players.forEach((player, index) => {
        assignments.set(player.id, shuffled[index]);
    });

    return { assignments, thiefExtraCards };
}

/**
 * Validate role configuration before starting game
 * Returns null if valid, or error message if invalid
 */
export function validateRoleConfig(
    playerCount: number,
    config: RoleConfig
): string | null {
    const { werewolfCount, enabledRoles } = config;

    if (werewolfCount < 1) {
        return "Cần ít nhất 1 Ma Sói!";
    }

    const totalSpecialRoles = enabledRoles.length;
    const totalAssigned = werewolfCount + totalSpecialRoles;

    if (totalAssigned > playerCount) {
        return `Tổng vai trò (${totalAssigned}) vượt quá số người chơi (${playerCount})! Hãy giảm bớt vai trò.`;
    }

    // Balance check: wolves must be strictly less than non-wolves
    const nonWolves = playerCount - werewolfCount;
    if (werewolfCount >= nonWolves) {
        return `Ma Sói (${werewolfCount}) phải ít hơn Dân (${nonWolves}) để game cân bằng!`;
    }

    return null; // Valid
}

/**
 * Check if villager team wins (all werewolves dead)
 */
export function checkVillagerWin(players: Player[]): boolean {
    const aliveWolves = players.filter(
        (p) => p.is_alive && p.role && ROLES[p.role]?.faction === "werewolf"
    );
    return aliveWolves.length === 0;
}

/**
 * Check if werewolf team wins (wolves >= villagers alive)
 */
export function checkWerewolfWin(players: Player[]): boolean {
    const alive = players.filter((p) => p.is_alive);
    const wolves = alive.filter(
        (p) => p.role && ROLES[p.role]?.faction === "werewolf"
    );
    const others = alive.filter(
        (p) => !p.role || ROLES[p.role]?.faction !== "werewolf"
    );
    return wolves.length >= others.length;
}

/**
 * Check win conditions - returns winning faction or null
 */
export function checkWinCondition(
    players: Player[]
): string | null {
    if (checkVillagerWin(players)) return "villager";
    if (checkWerewolfWin(players)) return "werewolf";
    return null;
}

/**
 * Get role display info
 */
export function getRoleInfo(roleId: string) {
    return ROLES[roleId] || ROLES["villager"];
}

/**
 * Count votes and return the player ID with most votes, or null for tie
 */
export function countVotes(
    votes: Map<string, string>
): { target: string | null; count: number; isTie: boolean } {
    const voteCounts = new Map<string, number>();

    for (const targetId of votes.values()) {
        voteCounts.set(targetId, (voteCounts.get(targetId) || 0) + 1);
    }

    if (voteCounts.size === 0) {
        return { target: null, count: 0, isTie: false };
    }

    let maxCount = 0;
    let maxTarget: string | null = null;
    let isTie = false;

    for (const [targetId, count] of voteCounts) {
        if (count > maxCount) {
            maxCount = count;
            maxTarget = targetId;
            isTie = false;
        } else if (count === maxCount) {
            isTie = true;
        }
    }

    return { target: isTie ? null : maxTarget, count: maxCount, isTie };
}
