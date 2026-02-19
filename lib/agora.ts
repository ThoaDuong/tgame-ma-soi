"use client";

import AgoraRTC, {
    IAgoraRTCClient,
    IMicrophoneAudioTrack,
    IAgoraRTCRemoteUser,
} from "agora-rtc-sdk-ng";

const APP_ID = process.env.NEXT_PUBLIC_AGORA_APP_ID!;

let client: IAgoraRTCClient | null = null;
let localAudioTrack: IMicrophoneAudioTrack | null = null;

export function getAgoraClient(): IAgoraRTCClient {
    if (!client) {
        client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
    }
    return client;
}

/**
 * Request microphone permission before joining.
 * Returns true if permission granted, false otherwise.
 */
export async function requestMicPermission(): Promise<boolean> {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Stop the stream immediately — we just needed the permission
        stream.getTracks().forEach((track) => track.stop());
        return true;
    } catch (err) {
        console.error("Microphone permission denied:", err);
        return false;
    }
}

export async function joinVoiceChannel(
    channelName: string,
    uid?: string,
    token?: string | null
): Promise<{
    client: IAgoraRTCClient;
    localTrack: IMicrophoneAudioTrack;
}> {
    const agoraClient = getAgoraClient();

    // Request mic permission first
    const hasPermission = await requestMicPermission();
    if (!hasPermission) {
        throw new Error("MICROPHONE_PERMISSION_DENIED");
    }

    // Join channel — use token if provided, otherwise null (testing mode)
    await agoraClient.join(APP_ID, channelName, token ?? null, uid || undefined);

    // Create and publish local audio track
    localAudioTrack = await AgoraRTC.createMicrophoneAudioTrack();
    await agoraClient.publish([localAudioTrack]);

    return { client: agoraClient, localTrack: localAudioTrack };
}

export async function leaveVoiceChannel(): Promise<void> {
    if (localAudioTrack) {
        localAudioTrack.stop();
        localAudioTrack.close();
        localAudioTrack = null;
    }

    if (client) {
        await client.leave();
    }
}

/** Toggle local microphone mute */
export function toggleMute(muted: boolean): void {
    if (localAudioTrack) {
        localAudioTrack.setEnabled(!muted);
    }
}

/** Toggle remote audio playback (speaker) */
export function toggleSpeaker(speakerOff: boolean): void {
    if (!client) return;
    client.remoteUsers.forEach((user) => {
        if (user.audioTrack) {
            if (speakerOff) {
                user.audioTrack.stop();
            } else {
                user.audioTrack.play();
            }
        }
    });
}

export function onRemoteUserJoined(
    callback: (user: IAgoraRTCRemoteUser) => void
): void {
    const c = getAgoraClient();
    c.on("user-published", async (user, mediaType) => {
        await c.subscribe(user, mediaType);
        if (mediaType === "audio") {
            user.audioTrack?.play();
        }
        callback(user);
    });
}

export function onRemoteUserLeft(
    callback: (user: IAgoraRTCRemoteUser) => void
): void {
    const c = getAgoraClient();
    c.on("user-left", (user) => {
        callback(user);
    });
}

export function getRemoteUsers(): IAgoraRTCRemoteUser[] {
    if (!client) return [];
    return client.remoteUsers;
}

export function getConnectionState(): string {
    if (!client) return "DISCONNECTED";
    return client.connectionState;
}
