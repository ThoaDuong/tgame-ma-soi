interface AnnouncementProps {
    message: string;
}

export default function Announcement({ message }: AnnouncementProps) {
    if (!message) return null;
    return (
        <div className="w-full flex gap-3.5 p-5 bg-white/[0.03] border border-white/[0.08] rounded-2xl backdrop-blur-sm animate-[fadeInUp_0.5s_ease]">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-xl shrink-0">
                🤖
            </div>
            <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-purple-400 mb-1">TGame</div>
                <div className="text-gray-200 leading-relaxed text-[0.95rem]">{message}</div>
            </div>
        </div>
    );
}
