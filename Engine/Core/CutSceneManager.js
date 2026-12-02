import { gsap } from "gsap";

export default class CutsceneManager {
    constructor(game) {
        this.game = game;
        this.activeCutscene = null;
        this.activeTweens = new Set();
        this.isPlaying = false;
        this.skippable = true;
        this.lockedInput = false;
    }

    play(buildFn, options = {}) {
        const { lockInput = true, skippable = true, onComplete = null } = options;

        if (this.isPlaying) {
            this.stop();
        }

        const tl = gsap.timeline({
            paused: true,
            onComplete: () => {
                if (this.activeCutscene !== tl) {
                    return;
                }
                this.reset();
                onComplete?.();
            }
        });

        this.activeCutscene = tl;
        this.isPlaying = true;
        this.skippable = skippable;

        if (lockInput) {
            this.game.Input.pushContext("cutscene");
            this.lockedInput = true;
        }

        buildFn(tl, this.game);
        tl.play();

        return tl;
    }

    skip() {
        if (!this.isPlaying || !this.skippable || !this.activeCutscene) {
            return;
        }

        this.activeCutscene.progress(1);
    }

    stop() {
        if (!this.activeCutscene) {
            return;
        }

        this.activeCutscene.kill();
        this.reset();
    }

    pause() {
        this.activeCutscene?.pause();
    }

    resume() {
        this.activeCutscene?.resume();
    }

    track(tweenOrTimeline) {
        this.activeTweens.add(tweenOrTimeline);

        const onComplete = tweenOrTimeline.eventCallback("onComplete");
        const params = tweenOrTimeline.vars.onCompleteParams || [];

        tweenOrTimeline.eventCallback("onComplete", () => {
            this.activeTweens.delete(tweenOrTimeline);
            onComplete?.apply(tweenOrTimeline, params);
        });

        return tweenOrTimeline;
    }

    killAll() {
        this.stop();

        for (let tween of this.activeTweens) {
            tween.kill();
        }
        this.activeTweens.clear();
    }

    reset() {
        if (this.lockedInput) {
            const input = this.game.Input;

            if (input.getActiveContext() === "cutscene") {
                input.popContext();
            } else {
                const idx = input.contexts.lastIndexOf("cutscene");
                if (idx > 0) {
                    input.contexts.splice(idx, 1);
                }
            }
        }

        this.activeCutscene = null;
        this.isPlaying = false;
        this.skippable = true;
        this.lockedInput = false;
    }
}