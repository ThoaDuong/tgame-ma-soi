import type { Player } from "@/lib/types";

interface HunterRevengeProps {
    hunterDiedId: string;
    players: Player[];
    playerName: string;
    isHost: boolean;
    hunterRevengeTarget: string | null;
    onSelectTarget: (id: string) => void;
    onConfirmRevenge: (id: string) => void;
}

export default function HunterRevenge({
    hunterDiedId,
    players,
    playerName,
    isHost,
    hunterRevengeTarget,
    onSelectTarget,
    onConfirmRevenge,
}: HunterRevengeProps) {
    const hunterPlayer = players.find(p => p.id === hunterDiedId);
    const isHunter = hunterPlayer?.name === playerName;
    const aliveTargets = players.filter(p => p.is_alive && p.id !== hunterDiedId);

    return (
        <div className="w-full p-5 bg-amber-500/[0.06] border border-amber-500/30 rounded-2xl backdrop-blur-sm animate-[fadeInUp_0.5s_ease]">
            <h3 className="text-lg font-bold text-amber-400 mb-2" style={{ fontFamily: "'Fuzzy Bubbles', cursive" }}>
                🏹 Thợ Săn rút súng!
            </h3>
            <p className="text-gray-300 text-sm mb-3">
                <strong className="text-amber-300">{hunterPlayer?.name}</strong> là Thợ Săn và đã bị loại. Trước khi chết, Thợ Săn được bắn 1 người!
            </p>
            {(isHunter || isHost) ? (
                <div>
                    <p className="text-amber-300 text-xs mb-3">
                        {isHunter ? "Chọn 1 người để bắn:" : `(Host) Chọn mục tiêu cho Thợ Săn ${hunterPlayer?.name}:`}
                    </p>
                    <div className="flex flex-wrap gap-2 mb-3">
                        {aliveTargets.map(p => (
                            <button
                                key={p.id}
                                onClick={() => onSelectTarget(p.id)}
                                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer border ${hunterRevengeTarget === p.id
                                    ? "bg-red-500/20 border-red-500/50 text-red-400"
                                    : "bg-white/[0.04] border-white/10 text-gray-300 hover:bg-white/[0.08]"
                                    }`}
                            >
                                {p.name}
                            </button>
                        ))}
                    </div>
                    {hunterRevengeTarget && (
                        <button
                            onClick={() => onConfirmRevenge(hunterRevengeTarget)}
                            className="px-7 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-red-600 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(245,158,11,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer border-0"
                        >
                            🏹 Bắn {players.find(p => p.id === hunterRevengeTarget)?.name}
                        </button>
                    )}
                </div>
            ) : (
                <p className="text-amber-400/70 text-sm italic">⏳ Đang chờ Thợ Săn chọn mục tiêu...</p>
            )}
        </div>
    );
}
