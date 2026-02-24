import type { Player } from "@/lib/types";
import { ROLES } from "@/lib/roleConfig";
import RoleCard from "@/components/RoleCard";
import type { GameState } from "@/lib/types";
import VictorySound from "./VictorySound";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";

interface EndPhaseProps {
    gameState: GameState;
    players: Player[];
    playerName: string;
    myRole: string | null;
    isHost: boolean;
    roomId: string;
    announcement: string;
}

export default function EndPhase({ gameState, players, playerName, myRole, isHost, roomId, announcement }: EndPhaseProps) {
    const router = useRouter();
    const nr = gameState?.night_results as Record<string, unknown> | undefined;
    const winner = nr?.winner as string | undefined;
    const factionColor = winner === 'werewolf' ? 'from-red-600 to-red-900' : winner === 'solo' ? 'from-amber-500 to-orange-600' : 'from-emerald-500 to-teal-600';
    const borderColor = winner === 'werewolf' ? 'border-red-500/30' : winner === 'solo' ? 'border-amber-500/30' : 'border-emerald-500/30';
    const factionEmoji = winner === 'werewolf' ? '🐺' : winner === 'solo' ? '🎭' : '🏘️';
    const factionLabel = winner === 'werewolf' ? 'Phe Ma Sói' : winner === 'solo' ? 'Phe Solo' : 'Phe Dân Làng';

    return (
        <div className={`relative w-full p-8 bg-white/[0.03] border ${borderColor} rounded-2xl backdrop-blur-sm text-center overflow-hidden`}>
            {/* Fireworks particles */}
            <div className="fireworks-container">
                {Array.from({ length: 30 }).map((_, i) => (
                    <div
                        key={i}
                        className="firework-particle"
                        style={{
                            left: `${Math.random() * 100}%`,
                            top: `${Math.random() * 100}%`,
                            animationDelay: `${Math.random() * 3}s`,
                            animationDuration: `${1.5 + Math.random() * 2}s`,
                            backgroundColor: ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#a78bfa', '#fb923c', '#f472b6'][i % 7],
                            width: `${4 + Math.random() * 6}px`,
                            height: `${4 + Math.random() * 6}px`,
                        }}
                    />
                ))}
            </div>

            <div className="relative z-10">
                <div className="text-6xl mb-2 animate-bounce">🏆</div>
                <div className={`inline-block px-5 py-2 rounded-full bg-gradient-to-r ${factionColor} text-white font-bold text-lg mb-4`} style={{ fontFamily: "'Fuzzy Bubbles', cursive" }}>
                    {factionEmoji} {factionLabel} Chiến Thắng!
                </div>
                <h2 className="text-xl font-bold text-white mb-6 leading-snug">
                    {announcement}
                </h2>
                <div className="mb-6">
                    <h4 className="text-gray-400 text-sm mb-4">Vai trò của tất cả người chơi:</h4>
                    <div className="night-action-cards">
                        {players.map((p) => {
                            const roleAssignments = (nr?.role_assignments || {}) as Record<string, string>;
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

            {/* Victory sound */}
            <VictorySound />
        </div>
    );
}
