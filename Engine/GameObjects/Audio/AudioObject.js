import * as THREE from "three";
import GameObject from "../GameObject.js";

export default class AudioObject extends GameObject {
    constructor(name, listener, options = {}) {
        super();

        const {
            positional = false,
            channel = "sfx",
            volume = 1,
            loop = false,
            playbackRate = 1,
            refDistance = 2,
            maxDistance = 30,
            rolloffFactor = 1
        } = options;

        this.name = name;
        this.isPositional = positional;
        this.root = positional ? new THREE.PositionalAudio(listener) : new THREE.Audio(listener);
        this.root.userData.gameObject = this;

        this.manager = null;

        this.channel = channel;
        this.volume = volume;
        this.loop = loop;
        this.playbackRate = playbackRate;

        this.refDistance = refDistance;
        this.maxDistance = maxDistance;
        this.rolloffFactor = rolloffFactor;

        this.root.setLoop(loop);
        this.root.setPlaybackRate(playbackRate);

        if (positional) {
            this.setDistanceParams(refDistance, maxDistance, rolloffFactor);
        }

        this.updateVolume();
    }

    setBuffer(audioBuffer) {
        this.root.setBuffer(audioBuffer);
        return this;
    }

    setVolume(volume) {
        this.volume = Math.max(volume, 0);
        this.updateVolume();
        return this;
    }

    updateVolume() {
        const channelVolume = this.manager ? this.manager.getChannelVolume(this.channel) : 1;
        this.root.gain.gain.cancelScheduledValues(this.root.context.currentTime);
        this.root.setVolume(this.volume * channelVolume);
        return this;
    }

    setLoop(loop) {
        this.loop = loop;
        this.root.setLoop(loop);
        return this;
    }

    setPlaybackRate(rate) {
        this.playbackRate = rate;
        this.root.setPlaybackRate(rate);
        return this;
    }

    setDistanceParams(refDistance, maxDistance, rolloffFactor) {
        if (!this.isPositional) {
            return this;
        }

        this.refDistance = refDistance;
        this.maxDistance = maxDistance;
        this.rolloffFactor = rolloffFactor;

        this.root.setRefDistance(refDistance);
        this.root.setMaxDistance(maxDistance);
        this.root.setRolloffFactor(rolloffFactor);
        return this;
    }

    isPlaying() {
        return this.root.isPlaying;
    }

    play(restart = true) {
        if (this.destroyed) {
            return this;
        }

        if (!this.root.buffer) {
            console.warn(`WARNING: AudioObject "${this.name}" has no buffer.`);
            return this;
        }

        if (this.manager && !this.manager.unlocked) {
            this.manager.pendingPlay.add(this);
            return this;
        }

        if (this.root.isPlaying && !restart) {
            return this;
        }

        if (restart) {
            this.root.stop();
        }

        this.root.play();
        return this;
    }

    pause() {
        if (this.root.isPlaying) {
            this.root.pause();
        }
        return this;
    }

    stop() {
        this.manager?.pendingPlay.delete(this);

        if (this.root.buffer) {
            this.root.stop();
        }
        return this;
    }

    fadeVolume(targetVolume, duration = 1) {
        const channelVolume = this.manager ? this.manager.getChannelVolume(this.channel) : 1;
        const gain = this.root.gain.gain;
        const now = this.root.context.currentTime;

        gain.cancelScheduledValues(now);
        gain.setValueAtTime(gain.value, now);
        gain.linearRampToValueAtTime(targetVolume * channelVolume, now + duration);

        this.volume = targetVolume;
        return this;
    }

    destroy() {
        if (this.destroyed) {
            return;
        }

        this.stop();
        super.destroy();

        this.manager?.removeAudio(this);
        this.root.removeFromParent();
        this.root.gain.disconnect();
    }
}
