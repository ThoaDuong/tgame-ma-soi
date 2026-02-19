// ========================
// Database Types
// ========================

export type RoomStatus = "waiting" | "playing" | "finished";
export type GamePhase = "loading" | "night" | "day" | "vote" | "end";
export type Alignment = "villager" | "werewolf" | "solo" | "couple";

export interface Room {
    id: string;
    host_name: string;
    status: RoomStatus;
    min_players: number;
    max_players: number;
    created_at: string;
}

export interface Player {
    id: string;
    room_id: string;
    name: string;
    role: string | null;
    is_alive: boolean;
    is_host: boolean;
    is_ready: boolean;
    joined_at: string;
}

export interface GameState {
    id: string;
    room_id: string;
    phase: GamePhase;
    round: number;
    current_targets: Record<string, string | boolean | null>;
    night_results: Record<string, unknown>;
    updated_at: string;
}

export interface GameAction {
    id: string;
    room_id: string;
    round: number;
    phase: string;
    actor_id: string;
    action_type: string;
    target_id: string | null;
    created_at: string;
}

export interface GameHistory {
    id: string;
    room_id: string;
    winner: string;
    rounds: number;
    player_count: number;
    duration_seconds: number;
    finished_at: string;
}

export interface PlayerStat {
    id: string;
    game_id: string;
    player_name: string;
    role: string;
    survived: boolean;
    team_won: boolean;
    finished_at: string;
}

// ========================
// Role Types
// ========================

export type RoleFaction = "villager" | "werewolf" | "solo";

export interface RoleDefinition {
    id: string;
    name: string;
    icon: string;
    faction: RoleFaction;
    description: string;
    nightAction: boolean;
    nightPriority: number; // Lower = called first at night
}

// ========================
// Realtime / Client Types
// ========================

export interface PresencePlayer {
    name: string;
    is_host: boolean;
    player_id: string;
    online_at: string;
}

export interface GameEvent {
    type:
    | "game_start"
    | "phase_change"
    | "night_action"
    | "day_result"
    | "vote"
    | "vote_result"
    | "death"
    | "game_end"
    | "tgame_message";
    payload: Record<string, unknown>;
    timestamp: string;
}
