"use client";

import { useState, useEffect, useCallback } from "react";
import { ROLES, SPECIAL_ROLES } from "@/lib/roleConfig";
import type { RoleConfig } from "@/lib/types";
import { validateRoleConfig } from "@/lib/gameLogic";

interface GameSettingsProps {
    playerCount: number;
    onConfigChange: (config: RoleConfig) => void;
}

export default function GameSettings({ playerCount, onConfigChange }: GameSettingsProps) {
    const [werewolfCount, setWerewolfCount] = useState(1);
    const [enabledRoles, setEnabledRoles] = useState<string[]>([]);
    const [isOpen, setIsOpen] = useState(false);

    // Max werewolves: must be < non-wolves, and total assigned <= playerCount
    const totalSpecial = enabledRoles.length;
    const maxWerewolves = Math.min(
        Math.floor((playerCount - 1) / 2), // wolves < non-wolves
        playerCount - totalSpecial // can't exceed total players
    );

    // Villager count (auto-fill)
    const villagerCount = Math.max(0, playerCount - werewolfCount - totalSpecial);

    // Validation
    const config: RoleConfig = { werewolfCount, enabledRoles };
    const validationError = validateRoleConfig(playerCount, config);

    const notifyConfig = useCallback(() => {
        onConfigChange({ werewolfCount, enabledRoles });
    }, [werewolfCount, enabledRoles, onConfigChange]);

    useEffect(() => {
        notifyConfig();
    }, [notifyConfig]);

    // Auto-correct werewolf count when players leave
    useEffect(() => {
        if (werewolfCount > maxWerewolves && maxWerewolves >= 1) {
            setWerewolfCount(maxWerewolves);
        }
    }, [playerCount, maxWerewolves, werewolfCount]);

    // Auto-remove roles if total exceeds playerCount
    useEffect(() => {
        if (werewolfCount + enabledRoles.length > playerCount) {
            const maxSpecial = playerCount - werewolfCount;
            if (maxSpecial < enabledRoles.length) {
                setEnabledRoles(prev => prev.slice(0, Math.max(0, maxSpecial)));
            }
        }
    }, [playerCount, werewolfCount, enabledRoles.length]);

    const toggleRole = (roleId: string) => {
        setEnabledRoles(prev => {
            if (prev.includes(roleId)) {
                return prev.filter(r => r !== roleId);
            }
            // Check if adding would exceed player count
            if (werewolfCount + prev.length + 1 > playerCount) {
                return prev; // Can't add more
            }
            return [...prev, roleId];
        });
    };

    const canAddMore = werewolfCount + enabledRoles.length < playerCount;

    return (
        <div className="game-settings-container">
            <button
                className="game-settings-toggle"
                onClick={() => setIsOpen(!isOpen)}
            >
                <span>⚙️ Cài Đặt Vai Trò</span>
                <span style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.3s" }}>
                    ▼
                </span>
            </button>

            {isOpen && (
                <div className="game-settings-panel">
                    {/* Werewolf Count */}
                    <div className="settings-section">
                        <div className="settings-role-header">
                            <div className="settings-role-card werewolf">
                                <span className="settings-role-icon">{ROLES.werewolf.icon}</span>
                            </div>
                            <div className="settings-role-info">
                                <span className="settings-role-name">{ROLES.werewolf.name}</span>
                                <span className="settings-role-faction faction-werewolf">Phe Sói</span>
                            </div>
                            <div className="settings-counter">
                                <button
                                    className="counter-btn"
                                    onClick={() => setWerewolfCount(Math.max(1, werewolfCount - 1))}
                                    disabled={werewolfCount <= 1}
                                >
                                    −
                                </button>
                                <span className="counter-value">{werewolfCount}</span>
                                <button
                                    className="counter-btn"
                                    onClick={() => setWerewolfCount(Math.min(maxWerewolves, werewolfCount + 1))}
                                    disabled={werewolfCount >= maxWerewolves || !canAddMore}
                                >
                                    +
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Villager Count (read-only) */}
                    <div className="settings-section">
                        <div className="settings-role-header">
                            <div className="settings-role-card villager">
                                <span className="settings-role-icon">{ROLES.villager.icon}</span>
                            </div>
                            <div className="settings-role-info">
                                <span className="settings-role-name">{ROLES.villager.name}</span>
                                <span className="settings-role-faction faction-villager">Tự động</span>
                            </div>
                            <div className="settings-counter">
                                <span className="counter-value auto">{villagerCount}</span>
                            </div>
                        </div>
                    </div>

                    {/* Divider */}
                    <div className="settings-divider">
                        <span>Chức năng đặc biệt</span>
                    </div>

                    {/* Special Roles */}
                    <div className="settings-roles-grid">
                        {SPECIAL_ROLES.map(role => {
                            const isEnabled = enabledRoles.includes(role.id);
                            const canToggle = isEnabled || canAddMore;
                            return (
                                <button
                                    key={role.id}
                                    className={`settings-role-toggle ${isEnabled ? "enabled" : ""} ${!canToggle ? "disabled" : ""}`}
                                    onClick={() => canToggle && toggleRole(role.id)}
                                    title={role.description}
                                >
                                    <div className={`settings-role-card-small ${role.faction}`}>
                                        <span>{role.icon}</span>
                                    </div>
                                    <span className="settings-role-toggle-name">{role.name}</span>
                                    <span className={`settings-role-check ${isEnabled ? "on" : ""}`}>
                                        {isEnabled ? "✓" : ""}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Summary */}
                    <div className="settings-summary">
                        <div className="settings-summary-row">
                            <span>🐺 Sói</span>
                            <span className="summary-count red">{werewolfCount}</span>
                        </div>
                        <div className="settings-summary-row">
                            <span>⭐ Đặc biệt</span>
                            <span className="summary-count amber">{totalSpecial}</span>
                        </div>
                        <div className="settings-summary-row">
                            <span>👤 Dân</span>
                            <span className="summary-count green">{villagerCount}</span>
                        </div>
                        <div className="settings-summary-divider" />
                        <div className="settings-summary-row total">
                            <span>Tổng</span>
                            <span className="summary-count">{werewolfCount + totalSpecial + villagerCount} / {playerCount}</span>
                        </div>
                    </div>

                    {/* Validation */}
                    {validationError && (
                        <div className="settings-validation-error">
                            ⚠️ {validationError}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
