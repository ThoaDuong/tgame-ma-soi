export type Faction = "villager" | "werewolf" | "solo" | "couple" | "special";

export interface Role {
    name: string;
    icon: string;
    subtitle: string;
    alignment: "good" | "evil" | "neutral";
    desc: string;
    faction: Faction;
}

export const villagerRoles: Role[] = [
    { name: "Dân Làng", icon: "👤", subtitle: "Dân thường", alignment: "good", desc: "Nhân vật cơ bản nhất, không có khả năng đặc biệt ngoài việc quan sát, suy luận và thảo luận ban ngày để tìm ra Sói. Đây là lực lượng đông đảo nhất trong game.", faction: "villager" },
    { name: "Tiên Tri", icon: "🔮", subtitle: "Dân mạnh", alignment: "good", desc: "Mỗi đêm được quyền soi một người để biết họ thuộc phe Sói hay không. Đây là nhân vật quan trọng nhất của phe dân, giúp định hướng nghi ngờ và bảo vệ dân thường.", faction: "villager" },
    { name: "Bảo Vệ", icon: "🛡️", subtitle: "Dân thường", alignment: "good", desc: "Mỗi đêm được chọn một người để bảo vệ. Nếu người đó bị Sói cắn thì sẽ thoát chết. Tuy nhiên, Bảo vệ không thể bảo vệ cùng một người trong hai đêm liên tiếp.", faction: "villager" },
    { name: "Thợ Săn", icon: "🏹", subtitle: "Dân thường", alignment: "good", desc: "Nếu bị Sói giết hoặc bị treo cổ, Thợ săn có quyền chọn bắn chết một người đi cùng mình. Đây là vai trò tạo sự cân bằng, khiến Sói dè chừng khi tấn công.", faction: "villager" },
    { name: "Phù Thủy", icon: "🧪", subtitle: "Solo / Cân bằng", alignment: "neutral", desc: "Có 2 bình thuốc: 1 cứu người bị Sói cắn, 1 giết một người bất kỳ. Có thể dùng cả hai trong cùng một đêm hoặc để dành. Mỗi bình chỉ dùng được một lần trong game.", faction: "villager" },
    { name: "Thầy Tu", icon: "⛪", subtitle: "Dân thường", alignment: "good", desc: "Mỗi đêm có thể ban phước và bảo vệ 1 người, không cho Sói tấn công hoặc năng lực khác tác động. Một số bản chơi cho phép Thầy tu tự bảo vệ.", faction: "villager" },
    { name: "Già Làng", icon: "👴", subtitle: "Solo / Trụ cột", alignment: "neutral", desc: "Sở hữu khả năng đặc biệt: cần bị giết 2 lần mới chết (trừ khi bị Sói cắn + trúng thuốc độc của Phù thủy trong cùng một đêm). Già làng giúp tăng độ bền cho phe dân.", faction: "villager" },
    { name: "Cô Bé", icon: "👧", subtitle: "Dân đặc biệt", alignment: "good", desc: "Từ đêm thứ hai, có thể hé mắt nhìn khi Sói thức dậy. Nếu bị Sói phát hiện, Cô bé sẽ chết thay thế nạn nhân ban đầu.", faction: "villager" },
    { name: "Trưởng Làng", icon: "🎖️", subtitle: "Dân mạnh", alignment: "good", desc: "Lá phiếu của Trưởng làng được tính là 2 phiếu trong phiên tòa ban ngày. Vai trò giúp phe dân có lợi thế khi biểu quyết.", faction: "villager" },
    { name: "Thầy Đồng", icon: "👻", subtitle: "Dân mạnh", alignment: "neutral", desc: "Có thể giao tiếp với người chết và đôi khi hồi sinh một dân làng. Tuy nhiên, nếu hồi sinh trúng Sói thì sẽ gây bất lợi cho phe dân. Vai trò mang tính rủi ro cao.", faction: "villager" },
    { name: "Kẻ Báo Thù", icon: "⚔️", subtitle: "Dân mạnh (nâng cao)", alignment: "neutral", desc: "Nếu bị giết, có thể kéo theo một người khác cùng chết. Mang tính chất hi sinh, giúp phe dân có cơ hội hạ được Sói ngay cả khi mình bị loại.", faction: "villager" },
    { name: "Chàng Ngốc", icon: "🤡", subtitle: "Không phân loại", alignment: "neutral", desc: "Khi bị treo cổ sẽ không chết, nhưng mất quyền biểu quyết. Vẫn có thể tham gia thảo luận. Vai trò này dễ gây nhiễu, khiến phe dân nhầm lẫn.", faction: "villager" },
];

export const werewolfRoles: Role[] = [
    { name: "Ma Sói Thường", icon: "🐺", subtitle: "Sói cơ bản", alignment: "evil", desc: "Ban đêm cùng đồng bọn chọn một người để giết. Ban ngày giả dạng dân làng và tìm cách thuyết phục, đánh lạc hướng Tiên tri và phe dân. Đây là lực lượng chính của phe Sói.", faction: "werewolf" },
    { name: "Sói Đầu Đàn", icon: "🐾", subtitle: "Sói đặc biệt", alignment: "evil", desc: "Có quyền quyết định cuối cùng khi phe Sói phân vân về mục tiêu tấn công. Sói đầu đàn thường được quản trò gọi dậy trước để các Sói khác nhận biết.", faction: "werewolf" },
    { name: "Sói Con", icon: "🐶", subtitle: "Sói đặc biệt", alignment: "evil", desc: "Khi bị giết, đêm tiếp theo Sói sẽ được cắn 2 người thay vì 1. Đây là vai trò tạo sự kịch tính, khiến phe dân phải dè chừng khi xử tử nhầm.", faction: "werewolf" },
    { name: "Sói Nguyền", icon: "🌑", subtitle: "Sói biến thể", alignment: "evil", desc: "Ban đầu mang danh nghĩa dân làng, nhưng nếu bị Sói cắn sẽ lập tức trở thành Ma Sói và gia nhập phe Sói. Là vai trò hai mặt, dễ gây rối loạn niềm tin trong phe dân.", faction: "werewolf" },
    { name: "Sói Phù Thủy", icon: "🧙", subtitle: "Sói nâng cao", alignment: "evil", desc: "Ngoài khả năng cắn cùng Sói, có thể sử dụng ma thuật để gây nhiễu, ví dụ như làm người khác mất khả năng trong một đêm.", faction: "werewolf" },
    { name: "Sói Ẩn Mình", icon: "🌫️", subtitle: "Sói đặc biệt", alignment: "evil", desc: "Có khả năng tránh bị soi bởi Tiên tri trong một số lượt. Đây là nhân vật 'tàng hình' giúp phe Sói tồn tại lâu hơn.", faction: "werewolf" },
    { name: "Sói Hóa Sói", icon: "🔄", subtitle: "Sói nâng cao", alignment: "evil", desc: "Có thể 'hóa sói' một dân làng khác để biến họ thành đồng minh. Vai trò này cực mạnh nếu xuất hiện trong nhóm đông.", faction: "werewolf" },
    { name: "Sói Câm Lặng", icon: "🤐", subtitle: "Sói đặc biệt", alignment: "evil", desc: "Vẫn đi săn cùng Sói bình thường, nhưng ban ngày không được nói hoặc chỉ nói hạn chế. Thường dùng để tăng tính thử thách và làm trò chơi kịch tính hơn.", faction: "werewolf" },
];

export const soloRoles: Role[] = [
    { name: "Cupid (Thần Tình Yêu)", icon: "💘", subtitle: "Solo tạo liên minh", alignment: "neutral", desc: "Ngay đêm đầu tiên, Cupid chọn 2 người chơi trở thành 'cặp đôi yêu nhau'. Nếu một trong hai người chết thì người còn lại cũng sẽ chết theo. Nếu cặp đôi thuộc hai phe khác nhau, họ sẽ trở thành một phe riêng.", faction: "solo" },
    { name: "Kẻ Thổi Sáo", icon: "🎵", subtitle: "Solo khống chế", alignment: "neutral", desc: "Mỗi đêm được chọn 2 người để 'ru ngủ'. Khi tất cả người chơi còn sống đều bị ru ngủ, Kẻ thổi sáo lập tức thắng. Đây là vai trò khó chơi nhưng cực kỳ thú vị.", faction: "solo" },
    { name: "Kẻ Ăn Trộm", icon: "🎭", subtitle: "Solo thay vai", alignment: "neutral", desc: "Ban đầu nhận 2 lá bài úp của những người không tham gia. Trước khi game bắt đầu, Kẻ ăn trộm phải chọn 1 trong 2 lá để 'hóa thân' thành vai trò đó. Rất may rủi.", faction: "solo" },
    { name: "Người Sói Trắng", icon: "🐺", subtitle: "Solo phản bội", alignment: "evil", desc: "Mỗi đêm cùng dậy với Sói, nhưng cách đêm lại được quyền giết thêm một Sói khác. Người Sói trắng chiến thắng khi là người sống sót cuối cùng.", faction: "solo" },
    { name: "Kẻ Báo Mộng", icon: "💤", subtitle: "Solo huyền bí", alignment: "neutral", desc: "Mỗi đêm có thể gieo một 'giấc mơ' vào người chơi, khiến họ hành động nhầm lẫn vào ngày hôm sau. Ít phổ biến nhưng mang tính giải trí cao.", faction: "solo" },
    { name: "Người Sói Hóa Hình", icon: "🎪", subtitle: "Solo đặc biệt", alignment: "neutral", desc: "Có thể giả dạng một người chết bất kỳ để đánh lạc hướng phe dân. Nếu chơi bản nâng cao, có thể 'cướp thân phận' và thay thế hoàn toàn người đã chết.", faction: "solo" },
];

export const coupleInfo = {
    title: "Phe Cặp Đôi (Lovers)",
    desc: "Phe Cặp đôi không phải là một vai trò cụ thể, mà là trạng thái đặc biệt được tạo ra từ lá bài Cupid trong đêm đầu tiên. Khi Cupid chỉ định, hai người sẽ trở thành người yêu và gắn bó số phận với nhau.",
    types: [
        { name: "Cùng Phe", icon: "💑", desc: "Hai người cùng phe chia sẻ số phận. Nếu một người chết, người kia cũng chết ngay lập tức. Thắng khi phe gốc của họ thắng." },
        { name: "Khác Phe", icon: "💔", desc: "Cặp đôi tách ra thành phe riêng. Phải tìm cách sinh tồn đến cuối cùng. Thắng khi cả hai là 2 người sống sót cuối cùng — kịch bản 'Romeo & Juliet' của Ma Sói!" },
    ],
};

export const playerSetups = [
    { count: "8–9", roles: "1 Tiên Tri, 1 Bảo Vệ, 2 Sói, 4–5 Dân Làng" },
    { count: "10–11", roles: "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 3 Sói, 4–5 Dân Làng" },
    { count: "12–13", roles: "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 3 Sói, 5–6 Dân Làng" },
    { count: "14", roles: "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 1 Phù Thủy, 3 Sói, 5 Dân Làng, 1 Phản Bội" },
    { count: "15", roles: "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 1 Phù Thủy, 4 Sói, 6 Dân Làng" },
    { count: "16", roles: "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 1 Phù Thủy, 1 Già Làng, 4 Sói, 6 Dân Làng" },
    { count: "17", roles: "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 1 Phù Thủy, 1 Già Làng, 1 Thổi Sáo, 4 Sói, 6 Dân Làng" },
    { count: "18", roles: "1 Tiên Tri, 1 Bảo Vệ, 1 Thợ Săn, 1 Cupid, 1 Phù Thủy, 1 Già Làng, 1 Thổi Sáo, 1 Ăn Trộm, 4 Sói, 6 Dân Làng" },
];

export const callingOrder = [
    { name: "Ma Sói", desc: "Gọi sói thức dậy và cùng cắn một người. Nếu có Sói con hoặc Sói đầu đàn thì gọi trước, sau đó mới gọi tất cả sói." },
    { name: "Bảo Vệ", desc: "Nếu bảo vệ chọn đúng người bị sói cắn thì coi như trong đêm không ai chết." },
    { name: "Phù Thủy", desc: "Quản trò thông báo cho phù thủy biết người bị cắn. Phù thủy quyết định cứu hoặc giết." },
    { name: "Sói Nguyền", desc: "Kẻ bị nguyền (nếu đã bị cắn) sẽ trở thành Sói và gia nhập phe Sói." },
    { name: "Tiên Tri", desc: "Soi một người để biết danh tính thật. Quản trò ra hiệu cho Tiên tri biết kết quả." },
    { name: "Các chức năng khác", desc: "Thần Tình yêu (Cupid), Thổi Sáo, và các vai trò đặc biệt khác nếu có trong game." },
];

export const factionTabs: { key: Faction; label: string; icon: string }[] = [
    { key: "villager", label: "Phe Dân Làng", icon: "📖" },
    { key: "werewolf", label: "Phe Ma Sói", icon: "🐺" },
    { key: "solo", label: "Phe Solo", icon: "🎭" },
    { key: "couple", label: "Phe Cặp Đôi", icon: "👫" },
];

export const getRolesByFaction = (faction: Faction): Role[] => {
    switch (faction) {
        case "villager": return villagerRoles;
        case "werewolf": return werewolfRoles;
        case "solo": return soloRoles;
        default: return [];
    }
};
