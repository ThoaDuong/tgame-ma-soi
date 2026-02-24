import type { Player } from "@/lib/types";
import { ROLES } from "@/lib/roleConfig";
import RoleCard from "@/components/RoleCard";

interface RoleRevealModalProps {
    player: Player;
    roleInfo: (typeof ROLES)[string];
    onDismiss: () => void;
}

export default function RoleRevealModal({ player, roleInfo, onDismiss }: RoleRevealModalProps) {
    return (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center animate-[fadeIn_0.5s_ease]">
            <div className="text-center max-w-sm px-5 animate-[fadeInUp_0.8s_ease]">
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
                    <RoleCard
                        player={player}
                        isFaceUp={true}
                        isCurrentUser={true}
                        size="lg"
                        showName={false}
                    />
                </div>
                <h2 className="text-3xl font-bold mb-3" style={{
                    fontFamily: "'Fuzzy Bubbles', cursive",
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
                    onClick={onDismiss}
                    className="mt-3 px-7 py-2.5 rounded-xl border border-white/10 bg-white/5 text-white hover:bg-white/10 transition-all cursor-pointer"
                >
                    Đã hiểu ✓
                </button>
            </div>
        </div>
    );
}
