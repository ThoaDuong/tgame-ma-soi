"use client";

import { useState, useEffect, useCallback, useRef } from "react";

interface VoiceChatProps {
    channelName: string;
    playerName: string;
    compact?: boolean; // compact mode for game page
}

interface SpeakingUser {
    uid: string | number;
    speaking: boolean;
}

export default function VoiceChat({ channelName, playerName, compact = false }: VoiceChatProps) {
    const [joined, setJoined] = useState(false);
    const [muted, setMuted] = useState(false);
    const [speakerOff, setSpeakerOff] = useState(false);
    const [connecting, setConnecting] = useState(false);
    const [remoteUsers, setRemoteUsers] = useState<SpeakingUser[]>([]);
    const [error, setError] = useState("");
    const cleanupRef = useRef(false);

    const handleJoin = useCallback(async () => {
        if (connecting || joined) return;
        setConnecting(true);
        setError("");

        try {
            const agora = await import("@/lib/agora");

            // Request microphone permission first
            const hasPermission = await agora.requestMicPermission();
            if (!hasPermission) {
                setError("🔒 Cần cấp quyền truy cập microphone. Vui lòng cho phép trong trình duyệt.");
                setConnecting(false);
                return;
            }

            // Set up event handlers
            agora.onRemoteUserJoined((user) => {
                setRemoteUsers((prev) => {
                    if (prev.find((u) => u.uid === user.uid)) return prev;
                    return [...prev, { uid: user.uid, speaking: false }];
                });
            });

            agora.onRemoteUserLeft((user) => {
                setRemoteUsers((prev) => prev.filter((u) => u.uid !== user.uid));
            });

            await agora.joinVoiceChannel(channelName, playerName);
            setJoined(true);

            const existing = agora.getRemoteUsers();
            setRemoteUsers(existing.map((u) => ({ uid: u.uid, speaking: false })));
        } catch (err: unknown) {
            console.error("Voice chat error:", err);
            const errMsg = err instanceof Error ? err.message : String(err);
            if (errMsg.includes("MICROPHONE_PERMISSION_DENIED")) {
                setError("🔒 Cần cấp quyền truy cập microphone.");
            } else if (errMsg.includes("CAN_NOT_GET_GATEWAY_SERVER")) {
                setError("⚠️ Agora: Vui lòng bật 'Testing Mode' trong Agora Console hoặc cấu hình token.");
            } else {
                setError("❌ Không thể kết nối voice chat. Kiểm tra cấu hình Agora.");
            }
        } finally {
            setConnecting(false);
        }
    }, [channelName, playerName, connecting, joined]);

    const handleLeave = useCallback(async () => {
        try {
            const agora = await import("@/lib/agora");
            await agora.leaveVoiceChannel();
        } catch { /* ignore */ }
        setJoined(false);
        setMuted(false);
        setSpeakerOff(false);
        setRemoteUsers([]);
    }, []);

    const handleToggleMute = useCallback(async () => {
        const agora = await import("@/lib/agora");
        agora.toggleMute(!muted);
        setMuted(!muted);
    }, [muted]);

    const handleToggleSpeaker = useCallback(async () => {
        const agora = await import("@/lib/agora");
        agora.toggleSpeaker(!speakerOff);
        setSpeakerOff(!speakerOff);
    }, [speakerOff]);

    // Cleanup on unmount
    useEffect(() => {
        cleanupRef.current = false;
        return () => {
            cleanupRef.current = true;
            import("@/lib/agora").then((agora) => {
                agora.leaveVoiceChannel().catch(() => { });
            });
        };
    }, []);

    // ==================
    // COMPACT MODE (game page — floating bottom-right controls)
    // ==================
    if (compact) {
        return (
            <div className="fixed bottom-6 right-6 z-40 flex items-center gap-2">
                {!joined ? (
                    <button
                        onClick={handleJoin}
                        disabled={connecting}
                        className="w-12 h-12 rounded-full bg-white/[0.08] border border-white/15 backdrop-blur-md flex items-center justify-center text-xl hover:bg-white/15 transition-all cursor-pointer disabled:opacity-40"
                        title="Tham gia Voice Chat"
                    >
                        {connecting ? "⏳" : "🎙️"}
                    </button>
                ) : (
                    <>
                        {/* Mic toggle */}
                        <button
                            onClick={handleToggleMute}
                            className={`w-12 h-12 rounded-full border backdrop-blur-md flex items-center justify-center text-xl transition-all cursor-pointer ${muted
                                    ? "bg-red-500/15 border-red-500/40 text-red-400"
                                    : "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                                }`}
                            title={muted ? "Bật mic" : "Tắt mic"}
                        >
                            {muted ? (
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="1" y1="1" x2="23" y2="23" />
                                    <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
                                    <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2c0 .64-.09 1.26-.25 1.85" />
                                    <line x1="12" y1="19" x2="12" y2="23" />
                                    <line x1="8" y1="23" x2="16" y2="23" />
                                </svg>
                            ) : (
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                    <line x1="12" y1="19" x2="12" y2="23" />
                                    <line x1="8" y1="23" x2="16" y2="23" />
                                </svg>
                            )}
                        </button>

                        {/* Speaker toggle */}
                        <button
                            onClick={handleToggleSpeaker}
                            className={`w-12 h-12 rounded-full border backdrop-blur-md flex items-center justify-center text-xl transition-all cursor-pointer ${speakerOff
                                    ? "bg-red-500/15 border-red-500/40 text-red-400"
                                    : "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                                }`}
                            title={speakerOff ? "Bật loa" : "Tắt loa"}
                        >
                            {speakerOff ? (
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                    <line x1="23" y1="9" x2="17" y2="15" />
                                    <line x1="17" y1="9" x2="23" y2="15" />
                                </svg>
                            ) : (
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                                </svg>
                            )}
                        </button>

                        {/* Leave */}
                        <button
                            onClick={handleLeave}
                            className="w-12 h-12 rounded-full bg-red-500/15 border border-red-500/40 backdrop-blur-md flex items-center justify-center text-red-400 text-xl hover:bg-red-500/25 transition-all cursor-pointer"
                            title="Rời Voice Chat"
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91" />
                                <line x1="23" y1="1" x2="17" y2="7" />
                                <line x1="17" y1="1" x2="23" y2="7" />
                            </svg>
                        </button>
                    </>
                )}

                {/* Error badge */}
                {error && (
                    <div className="absolute bottom-14 right-0 w-72 p-3 bg-red-900/80 border border-red-500/40 rounded-xl text-red-300 text-xs backdrop-blur-md">
                        {error}
                    </div>
                )}
            </div>
        );
    }

    // ==================
    // FULL MODE (lobby page)
    // ==================
    return (
        <div className="p-5 bg-white/[0.03] border border-white/[0.08] rounded-2xl backdrop-blur-sm">
            <div className="flex items-center justify-between mb-3" style={{ fontFamily: "'Cinzel', serif" }}>
                <span className="text-sm font-semibold text-gray-300">🎙️ Voice Chat</span>
                {joined && (
                    <span className="text-[0.7rem] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        Đã kết nối
                    </span>
                )}
            </div>

            {error && (
                <div className="p-2.5 mb-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs leading-relaxed">
                    {error}
                </div>
            )}

            {!joined ? (
                <button
                    onClick={handleJoin}
                    disabled={connecting}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold text-sm hover:shadow-[0_6px_20px_rgba(139,92,246,0.3)] hover:-translate-y-0.5 transition-all disabled:opacity-40 cursor-pointer border-0"
                >
                    {connecting ? "⏳ Đang kết nối..." : "🎙️ Tham Gia Voice Chat"}
                </button>
            ) : (
                <div className="flex flex-col gap-3">
                    {/* Controls row */}
                    <div className="flex gap-2">
                        {/* Mic toggle */}
                        <button
                            onClick={handleToggleMute}
                            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-medium transition-all cursor-pointer ${muted
                                    ? "bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20"
                                    : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                                }`}
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                {muted ? (
                                    <>
                                        <line x1="1" y1="1" x2="23" y2="23" />
                                        <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
                                        <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2c0 .64-.09 1.26-.25 1.85" />
                                    </>
                                ) : (
                                    <>
                                        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                                        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                        <line x1="12" y1="19" x2="12" y2="23" />
                                        <line x1="8" y1="23" x2="16" y2="23" />
                                    </>
                                )}
                            </svg>
                            {muted ? "Mic tắt" : "Mic bật"}
                        </button>

                        {/* Speaker toggle */}
                        <button
                            onClick={handleToggleSpeaker}
                            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-medium transition-all cursor-pointer ${speakerOff
                                    ? "bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20"
                                    : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                                }`}
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                {speakerOff ? (
                                    <>
                                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                        <line x1="23" y1="9" x2="17" y2="15" />
                                        <line x1="17" y1="9" x2="23" y2="15" />
                                    </>
                                ) : (
                                    <>
                                        <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                                        <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                                    </>
                                )}
                            </svg>
                            {speakerOff ? "Loa tắt" : "Loa bật"}
                        </button>
                    </div>

                    {/* Connected Users */}
                    <div className="p-3 bg-white/[0.03] rounded-xl border border-white/[0.06]">
                        <div className="text-[0.7rem] text-gray-500 uppercase tracking-widest mb-2">
                            Trong kênh ({remoteUsers.length + 1})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            <span className={`px-2.5 py-1 rounded-full text-xs border ${muted ? "bg-red-500/10 text-red-400 border-red-500/30" : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                                }`}>
                                {muted ? "🔇" : "🎤"} {playerName} (Bạn)
                            </span>
                            {remoteUsers.map((user) => (
                                <span key={String(user.uid)} className="px-2.5 py-1 rounded-full text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                    🎤 {String(user.uid)}
                                </span>
                            ))}
                        </div>
                    </div>

                    {/* Leave */}
                    <button
                        onClick={handleLeave}
                        className="py-2 rounded-xl border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all cursor-pointer text-sm"
                    >
                        📴 Rời Voice Chat
                    </button>
                </div>
            )}
        </div>
    );
}
