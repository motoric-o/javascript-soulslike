/** AIGEN
 * prompt: dialogues for the level-up and upgrade NPCs, spoken before their menu opens
 * - introduction: every line, the first time in a game. greetings: one line each later time, in turn
 * - id is saved with the seen cutscenes, so the introduction isn't repeated after Continue
 * prompt 2: each line has its recorded voice (a SOUND_BANK name) and that recording's length
 * prompt 3: a farewell, said when the player leaves the menu
 */
export const SPIRIT_DIALOGUE = Object.freeze({
    id: "talk_spirit",
    introduction: [
        { text: "Footsteps... The forest had almost forgotten the sound.", voice: "spiritIntro1", seconds: 5 },
        { text: "I am only what someone still remembers of me. My name left long before I will.", voice: "spiritIntro2", seconds: 6.1 },
        { text: "The Memories you carry are heavy. Let me weave them into you, and you will stand a little longer.", voice: "spiritIntro3", seconds: 6.4 },
    ],
    greetings: [
        { text: "The Memories cling to you. Shall I weave them in?", voice: "spiritGreeting1", seconds: 3.8 },
        { text: "You are still walking. Then let me lighten what you carry.", voice: "spiritGreeting2", seconds: 4 },
        { text: "All strength belonged to someone, once. Do not forget them.", voice: "spiritGreeting3", seconds: 4.3 },
    ],
    farewell: { text: "Go, then... I will remember you.", voice: "spiritFarewell", seconds: 3.4 },
});

export const BLACKSMITH_DIALOGUE = Object.freeze({
    id: "talk_blacksmith",
    introduction: [
        { text: "Hm. Not many faces come by this camp anymore.", voice: "blacksmithIntro1", seconds: 4.7 },
        { text: "I kept the forge warm. Old habit. Nobody was left to tell me to stop.", voice: "blacksmithIntro2", seconds: 6 },
        { text: "Bring me Smith Shards, and Memories for my trouble. I'll see what that steel can still become.", voice: "blacksmithIntro3", seconds: 6.6 },
    ],
    greetings: [
        { text: "Back in one piece. Let's see the blade.", voice: "blacksmithGreeting1", seconds: 3.4 },
        { text: "Steel remembers every blow. Hand it here.", voice: "blacksmithGreeting2", seconds: 4.2 },
        { text: "The forge is warm. What do you need?", voice: "blacksmithGreeting3", seconds: 2.6 },
    ],
    farewell: { text: "Keep that edge out of the dirt. And come back.", voice: "blacksmithFarewell", seconds: 3.6 },
});
