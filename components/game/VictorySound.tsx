"use client";

import { useEffect } from "react";

export default function VictorySound() {
    useEffect(() => {
        try {
            const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
            const notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50];
            const durations = [0.15, 0.15, 0.15, 0.3, 0.15, 0.5];
            let time = ctx.currentTime + 0.1;
            notes.forEach((freq, i) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = i < 3 ? "triangle" : "sine";
                osc.frequency.value = freq;
                gain.gain.setValueAtTime(0.15, time);
                gain.gain.exponentialRampToValueAtTime(0.001, time + durations[i]);
                osc.connect(gain).connect(ctx.destination);
                osc.start(time);
                osc.stop(time + durations[i]);
                time += durations[i] * 0.85;
            });
        } catch { /* ignore audio errors */ }
    }, []);
    return null;
}
