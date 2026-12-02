import * as THREE from "three";
import AudioObject from "../GameObjects/Audio/AudioObject.js";

export default class AudioManager {
    constructor() {
        this.listener = new THREE.AudioListener();
        this.loader = new THREE.AudioLoader();

        this.audioStack = new Map();
        this.bufferCache = new Map();

        this.masterVolume = 1;
        this.channelVolumes = { bgm: 1, sfx: 1, voice: 1 };
        this.muted = false;

        this.unlocked = this.listener.context.state === "running";
        this.pendingPlay = new Set();

        this.shortcuts = null;
        this.shortcutHandler = null;

        this.unlockHandler = () => this.unlock();
        window.addEventListener("pointerdown", this.unlockHandler);
        window.addEventListener("keydown", this.unlockHandler);
    }

    async unlock() {
        if (this.unlocked) {
            return;
        }

        await this.listener.context.resume();
        this.unlocked = true;

        window.removeEventListener("pointerdown", this.unlockHandler);
        window.removeEventListener("keydown", this.unlockHandler);

        for (let audio of this.pendingPlay) {
            audio.play();
        }
        this.pendingPlay.clear();
    }

    attachToCamera(camera) {
        const target = camera.root ?? camera;
        target.add(this.listener);
        return this;
    }

    loadBuffer(url) {
        if (!this.bufferCache.has(url)) {
            const promise = this.loader.loadAsync(url).catch((err) => {
                this.bufferCache.delete(url);
                throw err;
            });
            this.bufferCache.set(url, promise);
        }

        return this.bufferCache.get(url);
    }

    addAudio(audio) {
        if (!(audio instanceof AudioObject)) {
            console.error("ERROR: Audio must be an AudioObject instance!");
            return this;
        }

        const existing = this.audioStack.get(audio.name);
        if (existing && existing !== audio) {
            existing.stop();
        }

        this.audioStack.set(audio.name, audio);
        audio.manager = this;
        audio.updateVolume();
        return this;
    }

    removeAudio(nameOrAudio) {
        const audio = this.resolve(nameOrAudio);
        if (!audio || this.audioStack.get(audio.name) !== audio) {
            return this;
        }

        this.audioStack.delete(audio.name);
        this.pendingPlay.delete(audio);
        audio.manager = null;
        return this;
    }

    getAudio(name) {
        return this.audioStack.get(name) || null;
    }

    play(nameOrAudio, restart = true) {
        this.resolve(nameOrAudio)?.play(restart);
        return this;
    }

    stop(nameOrAudio) {
        this.resolve(nameOrAudio)?.stop();
        return this;
    }

    stopAll(channel = null) {
        for (let audio of this.audioStack.values()) {
            if (channel == null || audio.channel === channel) {
                audio.stop();
            }
        }
        return this;
    }

    pauseAll() {
        this.listener.context.suspend();
        return this;
    }

    resumeAll() {
        if (this.unlocked) {
            this.listener.context.resume();
        }
        return this;
    }

    isPaused() {
        return this.unlocked && this.listener.context.state === "suspended";
    }

    stopSceneAudio(scene) {
        for (let audio of this.audioStack.values()) {
            let current = audio.root.parent;
            while (current) {
                if (current === scene.root) {
                    audio.stop();
                    break;
                }
                current = current.parent;
            }
        }
        return this;
    }

    setMasterVolume(volume) {
        this.masterVolume = Math.min(Math.max(Math.round(volume * 100) / 100, 0), 1);
        this.updateMasterVolume();
        return this;
    }

    setChannelVolume(channel, volume) {
        this.channelVolumes[channel] = Math.min(Math.max(volume, 0), 1);

        for (let audio of this.audioStack.values()) {
            if (audio.channel === channel) {
                audio.updateVolume();
            }
        }
        return this;
    }

    getChannelVolume(channel) {
        return this.channelVolumes[channel] ?? 1;
    }

    setMuted(muted) {
        this.muted = muted;
        this.updateMasterVolume();
        return this;
    }

    toggleMute() {
        return this.setMuted(!this.muted);
    }

    updateMasterVolume() {
        this.listener.setMasterVolume(this.muted ? 0 : this.masterVolume);
    }

    bindShortcuts(keys = {}) {
        this.unbindShortcuts();

        this.shortcuts = { mute: "m", volumeDown: "-", volumeUp: "=", pause: null, step: 0.1, ...keys };

        this.shortcutHandler = (event) => {
            const key = event.key.toLowerCase();

            if (key === this.shortcuts.mute) {
                this.toggleMute();
            } else if (key === this.shortcuts.volumeDown) {
                this.setMasterVolume(this.masterVolume - this.shortcuts.step);
            } else if (key === this.shortcuts.volumeUp) {
                this.setMasterVolume(this.masterVolume + this.shortcuts.step);
            } else if (key === this.shortcuts.pause) {
                this.isPaused() ? this.resumeAll() : this.pauseAll();
            }
        };

        window.addEventListener("keydown", this.shortcutHandler);
        return this;
    }

    unbindShortcuts() {
        if (this.shortcutHandler) {
            window.removeEventListener("keydown", this.shortcutHandler);
            this.shortcutHandler = null;
        }
        return this;
    }

    resolve(nameOrAudio) {
        if (nameOrAudio instanceof AudioObject) {
            return nameOrAudio;
        }
        return this.audioStack.get(nameOrAudio) || null;
    }
}
