"use client";

interface HeaderProps {
    variant?: "default" | "game";
    // Game variant props
    phase?: string;
    round?: number;
    timer?: number;
    formatTimer?: (s: number) => string;
}

export default function Header({ variant = "default", phase, round, timer, formatTimer }: HeaderProps) {
    if (variant === "game") {
        const phaseColor = phase === "night" ? "indigo" : phase === "day" ? "amber" : phase === "vote" ? "purple" : "emerald";
        return (
            <header className="nav-header">
                <div className="nav-content">
                    <a href="/" className="nav-logo">
                        <span className="wolf-icon">🐺</span>
                        TGame: Ma Sói
                    </a>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <span className={`px-4 py-1.5 rounded-full text-sm font-semibold border ${phaseColor === "indigo" ? "bg-indigo-500/15 text-indigo-300 border-indigo-500/40" :
                            phaseColor === "amber" ? "bg-amber-500/15 text-amber-300 border-amber-500/40" :
                                phaseColor === "purple" ? "bg-purple-500/15 text-purple-300 border-purple-500/40" :
                                    "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                            }`} style={{ fontFamily: "'Fuzzy Bubbles', cursive" }}>
                            {phase === "night" ? "🌙 Đêm" : phase === "day" ? "☀️ Ngày" : phase === "vote" ? "🗳️ Bỏ phiếu" : phase === "end" ? "🏁 Kết thúc" : "⏳"} — Lượt {round}
                        </span>
                        {timer !== undefined && timer > 0 && formatTimer && (
                            <span className={`px-3 py-1.5 rounded-full text-sm font-bold tabular-nums border ${timer <= 10 ? "bg-red-500/15 text-red-400 border-red-500/40 animate-pulse" : "bg-white/5 text-gray-300 border-white/10"}`}>
                                ⏱ {formatTimer(timer)}
                            </span>
                        )}
                        <a href="/rule" target="_blank" rel="noopener noreferrer" className="landing-rule-link">
                            📖 Luật Chơi
                        </a>
                    </div>
                </div>
            </header>
        );
    }

    // Default header for all pages (home, rule, lobby)
    return (
        <header className="nav-header">
            <div className="nav-content">
                <a href="/" className="nav-logo">
                    <span className="wolf-icon">🐺</span>
                    TGame: Ma Sói
                </a>
                <a href="/rule" target="_blank" rel="noopener noreferrer" className="landing-rule-link">
                    📖 Luật Chơi
                </a>
            </div>
        </header>
    );
}
