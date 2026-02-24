import { ROLES } from "@/lib/roleConfig";

interface RoleInfoPopupProps {
    roleInfo: (typeof ROLES)[string];
    factionLabel: string;
    onClose: () => void;
}

export default function RoleInfoPopup({ roleInfo, factionLabel, onClose }: RoleInfoPopupProps) {
    return (
        <div
            className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center animate-[fadeIn_0.3s_ease] p-4"
            onClick={onClose}
        >
            <div
                className="relative w-full max-w-sm bg-[#1a1a3e] border border-white/10 rounded-2xl p-6 shadow-2xl animate-[fadeInUp_0.3s_ease]"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    onClick={onClose}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/[0.06] border border-white/10 text-gray-400 hover:text-white hover:bg-white/[0.12] transition-all flex items-center justify-center cursor-pointer text-sm"
                >
                    ✕
                </button>
                <div className="text-center mb-4">
                    <div className="text-3xl mb-2">{roleInfo.icon}</div>
                    <h3 className="text-xl font-bold text-white" style={{ fontFamily: "'Fuzzy Bubbles', cursive" }}>{roleInfo.name}</h3>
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
    );
}
