import dynamic from "next/dynamic";

const VoiceChat = dynamic(() => import("@/components/VoiceChat"), { ssr: false });

interface GameSidebarProps {
    roomId: string;
    playerName: string;
    copied: boolean;
    onCopyRoomCode: () => void;
    isHost: boolean;
    phase: string;
    cancellingGame: boolean;
    onCancelGame: () => void;
}

export default function GameSidebar({
    roomId,
    playerName,
    copied,
    onCopyRoomCode,
    isHost,
    phase,
    cancellingGame,
    onCancelGame,
}: GameSidebarProps) {
    return (
        <aside className="w-full lg:w-80 shrink-0 flex flex-col gap-4">
            {/* Room Code */}
            <div className="p-5 bg-white/[0.03] border border-white/[0.08] rounded-2xl backdrop-blur-sm text-center">
                <div className="text-[0.7rem] text-gray-500 uppercase tracking-[3px] mb-2" style={{ fontFamily: "'Fuzzy Bubbles', cursive" }}>
                    Mã Phòng
                </div>
                <div className="text-3xl font-black tracking-[8px] text-white mb-3" style={{ fontFamily: "'Fuzzy Bubbles', cursive" }}>
                    {roomId}
                </div>
                <button
                    onClick={onCopyRoomCode}
                    className="px-5 py-2 rounded-xl border border-white/10 bg-white/[0.04] text-gray-400 hover:bg-white/[0.08] transition-all cursor-pointer text-sm"
                >
                    {copied ? "✅ Đã copy!" : "📋 Copy mã phòng"}
                </button>
            </div>

            {/* Voice Chat */}
            {playerName && (
                <VoiceChat channelName={`tgame-${roomId}`} playerName={playerName} />
            )}

            {/* Host: Cancel Game */}
            {isHost && phase !== "end" && (
                <button
                    onClick={onCancelGame}
                    disabled={cancellingGame}
                    className="w-full py-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all cursor-pointer text-sm font-semibold disabled:opacity-40"
                >
                    {cancellingGame ? "⏳ Đang huỷ..." : "🛑 Kết thúc trò chơi"}
                </button>
            )}
        </aside>
    );
}
