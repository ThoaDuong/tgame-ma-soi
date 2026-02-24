"use client";

import { ROLES, CARD_BACK_IMAGE } from "@/lib/roleConfig";
import type { Player } from "@/lib/types";

interface RoleCardProps {
    player: Player;
    isFaceUp: boolean;
    isCurrentUser: boolean;
    viewerRole?: string; // The viewer's role — used for wolf-sees-wolf
    size?: "sm" | "md" | "lg";
    onClick?: () => void;
    isSelected?: boolean;
    showName?: boolean;
}

export default function RoleCard({
    player,
    isFaceUp,
    isCurrentUser,
    viewerRole,
    size = "sm",
    onClick,
    isSelected = false,
    showName = true,
}: RoleCardProps) {
    const role = player.role ? ROLES[player.role] : null;
    const isDead = !player.is_alive;

    // Wolf-sees-wolf: if viewer is werewolf and this player is also werewolf, show face-up
    const isWolfSeeingWolf =
        viewerRole === "werewolf" &&
        player.role === "werewolf" &&
        !isCurrentUser;

    const shouldShowFaceUp = isFaceUp || isWolfSeeingWolf;

    const sizeClasses = {
        sm: "role-card-sm",
        md: "role-card-md",
        lg: "role-card-lg",
    };

    const factionClass = role
        ? role.faction === "werewolf"
            ? "card-faction-werewolf"
            : role.faction === "solo"
                ? "card-faction-solo"
                : "card-faction-villager"
        : "card-faction-villager";

    const cardImage = role?.cardImage || CARD_BACK_IMAGE;

    return (
        <div
            className={`role-card-wrapper ${sizeClasses[size]} ${isCurrentUser ? "role-card-current" : ""} ${isDead ? "role-card-dead" : ""} ${isSelected ? "role-card-selected" : ""} ${onClick ? "role-card-clickable" : ""}`}
            onClick={onClick}
        >
            <div className={`role-card-inner ${shouldShowFaceUp ? "role-card-flipped" : ""}`}>
                {/* Card Back */}
                <div className="role-card-back">
                    <img
                        src={CARD_BACK_IMAGE}
                        alt="Card back"
                        className="card-back-img"
                        draggable={false}
                    />
                </div>

                {/* Card Front */}
                <div className={`role-card-front ${factionClass}`}>
                    <img
                        src={cardImage}
                        alt={role?.name || "Unknown"}
                        className="card-front-img"
                        draggable={false}
                    />
                </div>
            </div>

            {/* Dead overlay */}
            {isDead && (
                <div className="role-card-dead-overlay">
                    <div className="dead-circle">
                        <div className="dead-slash" />
                    </div>
                </div>
            )}

            {/* Wolf indicator for wolf viewer */}
            {isWolfSeeingWolf && !isDead && (
                <div className="wolf-indicator">🐺</div>
            )}

            {/* Role name — shown when face-up */}
            {shouldShowFaceUp && role && showName && (
                <div className={`role-card-role-name ${role.faction === "werewolf" ? "text-red-400" :
                    role.faction === "solo" ? "text-amber-400" :
                        "text-emerald-400"
                    }`} style={{ fontFamily: "'Fuzzy Bubbles', cursive" }}>
                    {role.name}
                </div>
            )}

            {/* Player name */}
            {showName && (
                <div className={`role-card-player-name ${isDead ? "dead-name" : ""}`}>
                    {player.name}
                    {isCurrentUser && <span className="you-badge"> (Bạn)</span>}
                </div>
            )}
        </div>
    );
}
