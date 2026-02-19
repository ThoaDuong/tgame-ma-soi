import { RoleDefinition } from "./types";

// ========================
// Role Definitions
// ========================

export const ROLES: Record<string, RoleDefinition> = {
    // Phe Dân Làng
    villager: {
        id: "villager",
        name: "Dân Làng",
        icon: "👤",
        cardImage: "/cards/vilager.png",
        faction: "villager",
        description: "Không có khả năng đặc biệt. Quan sát, suy luận và bỏ phiếu.",
        nightAction: false,
        nightPriority: 99,
    },
    seer: {
        id: "seer",
        name: "Tiên Tri",
        icon: "🔮",
        cardImage: "/cards/seer.png",
        faction: "villager",
        description: "Mỗi đêm soi một người để biết phe của họ.",
        nightAction: true,
        nightPriority: 5,
    },
    guard: {
        id: "guard",
        name: "Bảo Vệ",
        icon: "🛡️",
        cardImage: "/cards/bodyguard.png",
        faction: "villager",
        description:
            "Mỗi đêm chọn một người để bảo vệ. Không bảo vệ cùng người 2 đêm liên tiếp.",
        nightAction: true,
        nightPriority: 2,
    },
    hunter: {
        id: "hunter",
        name: "Thợ Săn",
        icon: "🏹",
        cardImage: "/cards/hunter.png",
        faction: "villager",
        description: "Khi chết, bắn chết một người khác.",
        nightAction: false,
        nightPriority: 99,
    },
    witch: {
        id: "witch",
        name: "Phù Thủy",
        icon: "🧪",
        cardImage: "/cards/witch.png",
        faction: "villager",
        description:
            "Có 1 bình cứu và 1 bình giết. Mỗi bình dùng 1 lần trong game.",
        nightAction: true,
        nightPriority: 3,
    },
    cupid: {
        id: "cupid",
        name: "Cupid",
        icon: "💘",
        cardImage: "/cards/cubid.png",
        faction: "villager",
        description:
            "Đêm đầu tiên ghép 2 người thành cặp đôi. Một người chết, người kia cũng chết.",
        nightAction: true,
        nightPriority: 0, // First night only, highest priority
    },
    elder: {
        id: "elder",
        name: "Già Làng",
        icon: "👴",
        cardImage: "/cards/elder.png",
        faction: "villager",
        description: "Cần bị giết 2 lần mới chết.",
        nightAction: false,
        nightPriority: 99,
    },

    // Phe Ma Sói
    werewolf: {
        id: "werewolf",
        name: "Ma Sói",
        icon: "🐺",
        cardImage: "/cards/werewolf.png",
        faction: "werewolf",
        description:
            "Ban đêm cùng đồng bọn chọn 1 người để cắn. Ban ngày giả dạng dân.",
        nightAction: true,
        nightPriority: 1,
    },

    // Phe Solo
    piper: {
        id: "piper",
        name: "Thổi Sáo",
        icon: "🎵",
        cardImage: "/cards/piedpiper.png",
        faction: "solo",
        description:
            "Mỗi đêm thôi miên 2 người. Thắng khi tất cả còn sống đều bị thôi miên.",
        nightAction: true,
        nightPriority: 6,
    },
    thief: {
        id: "thief",
        name: "Ăn Trộm",
        icon: "🎭",
        cardImage: "/cards/thief.png",
        faction: "solo",
        description:
            "Đêm đầu tiên chọn 1 trong 2 lá bài thừa để làm vai trò của mình.",
        nightAction: true,
        nightPriority: 0,
    },
};

// All special roles (not villager, not werewolf) for settings UI
export const SPECIAL_ROLES = Object.values(ROLES).filter(
    (r) => r.id !== "villager" && r.id !== "werewolf"
);

// Card back image path
export const CARD_BACK_IMAGE = "/cards/back.png";

// ========================
// Role Setup by Player Count
// ========================

export interface RoleSetup {
    playerCount: string;
    roles: { roleId: string; count: number }[];
}

export const ROLE_SETUPS: RoleSetup[] = [
    {
        playerCount: "6-7",
        roles: [
            { roleId: "seer", count: 1 },
            { roleId: "guard", count: 1 },
            { roleId: "werewolf", count: 2 },
            { roleId: "villager", count: 0 }, // fill remaining
        ],
    },
    {
        playerCount: "8-9",
        roles: [
            { roleId: "seer", count: 1 },
            { roleId: "guard", count: 1 },
            { roleId: "werewolf", count: 2 },
            { roleId: "villager", count: 0 },
        ],
    },
    {
        playerCount: "10-11",
        roles: [
            { roleId: "seer", count: 1 },
            { roleId: "guard", count: 1 },
            { roleId: "hunter", count: 1 },
            { roleId: "werewolf", count: 3 },
            { roleId: "villager", count: 0 },
        ],
    },
    {
        playerCount: "12-13",
        roles: [
            { roleId: "seer", count: 1 },
            { roleId: "guard", count: 1 },
            { roleId: "hunter", count: 1 },
            { roleId: "cupid", count: 1 },
            { roleId: "werewolf", count: 3 },
            { roleId: "villager", count: 0 },
        ],
    },
    {
        playerCount: "14",
        roles: [
            { roleId: "seer", count: 1 },
            { roleId: "guard", count: 1 },
            { roleId: "hunter", count: 1 },
            { roleId: "cupid", count: 1 },
            { roleId: "witch", count: 1 },
            { roleId: "werewolf", count: 3 },
            { roleId: "villager", count: 0 },
        ],
    },
    {
        playerCount: "15",
        roles: [
            { roleId: "seer", count: 1 },
            { roleId: "guard", count: 1 },
            { roleId: "hunter", count: 1 },
            { roleId: "cupid", count: 1 },
            { roleId: "witch", count: 1 },
            { roleId: "werewolf", count: 4 },
            { roleId: "villager", count: 0 },
        ],
    },
    {
        playerCount: "16",
        roles: [
            { roleId: "seer", count: 1 },
            { roleId: "guard", count: 1 },
            { roleId: "hunter", count: 1 },
            { roleId: "cupid", count: 1 },
            { roleId: "witch", count: 1 },
            { roleId: "elder", count: 1 },
            { roleId: "werewolf", count: 4 },
            { roleId: "villager", count: 0 },
        ],
    },
    {
        playerCount: "17-18",
        roles: [
            { roleId: "seer", count: 1 },
            { roleId: "guard", count: 1 },
            { roleId: "hunter", count: 1 },
            { roleId: "cupid", count: 1 },
            { roleId: "witch", count: 1 },
            { roleId: "elder", count: 1 },
            { roleId: "piper", count: 1 },
            { roleId: "werewolf", count: 4 },
            { roleId: "villager", count: 0 },
        ],
    },
];

/**
 * Get the best role setup for a given player count
 */
export function getRoleSetup(playerCount: number): RoleSetup | null {
    if (playerCount < 6) return null;

    for (const setup of ROLE_SETUPS) {
        const [min, max] = setup.playerCount.split("-").map(Number);
        if (max) {
            if (playerCount >= min && playerCount <= max) return setup;
        } else {
            if (playerCount === min) return setup;
        }
    }

    // For 17+ use the last setup
    return ROLE_SETUPS[ROLE_SETUPS.length - 1];
}
