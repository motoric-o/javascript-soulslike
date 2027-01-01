/** AIGEN
 * prompt: the credits shown from the title screen, taken from asset_credits_licenses.md
 * - sections are shown top to bottom; each has a heading and entries
 * - an entry is { title, by, note } (title and note are optional), or a plain string for a name
 * - Fill in the team names in TEAM before release
 * - From FerdinandBrian's PR 31; also read by the end credits (Game/ui/menu/EndCredits.js)
 */

// AIMOD: prompt 1: the title in two lines, like on the main menu
// prompt 2: the game is called Orin: Fading Memories, not Distant Memories
export const CREDITS_TITLE = "Orin";
export const CREDITS_SUBTITLE = "Fading Memories";

export const TEAM = [
    // AIMOD: prompt: the team's GitHub names, with the real name and NIM below them, like the works of the other credits
    {
        heading: "Development Team",
        entries: [
            { by: "FerdinandBrian", title: "Ferdinand Brian Gondosupadmo - 2472021" },
            { by: "motoric-o", title: "Rico Dharmawan - 2472041" },
            { by: "GavMS", title: "Gavin Malik Setiawan - 2472042" },
            { by: "Hans-Maulana", title: "Hans Maulana Budiputra - 2472052" },
        ],
    },
    { heading: "Made For", entries: ["UAS Grafika Komputer", "Teknik Informatika, Universitas Kristen Maranatha"] },
    // AIGEN: prompt: say that the game is heavily inspired by the Dark Souls trilogy
    { heading: "Heavily Inspired By", entries: [{ by: "Dark Souls Trilogy", title: "FromSoftware" }] },
];

export const CREDITS = [
    {
        heading: "Sound Effects",
        entries: [
            { by: "EminYILDIRIM", title: "Unsung Vale Combat & Cinematic SFX Pack, Combat Whoosh 2021, Sword Hit Heavy, Break Impact, Cinematic Hit Impact 2023", note: "freesound.org/people/EminYILDIRIM · CC-BY 4.0" },
            { by: "Squirrel_404 feat. Artninja", title: "Large sword swing", note: "freesound.org #737748 · CC-BY 4.0" },
            { by: "Artninja", title: "Sword_whoosh_sound", note: "freesound.org #700220 · CC-BY 4.0" },
            { by: "GregorQuendel", title: "Rocks - Crumbling / Falling", note: "freesound.org #555048 · CC-BY 4.0" },
            { by: "Michel Baradari", title: "2 High Quality Explosions", note: "opengameart.org · CC-BY 3.0" },
            { by: "Blender Foundation", title: "Big Explosion (Yo Frankie!), Water Step Splashes (Yo Frankie!)", note: "opengameart.org · CC-BY 3.0" },
            { by: "Philippe Groarke", title: "React Roguelike Combat SFX", note: "github.com/TimAstier/react-roguelike · CC-BY 3.0" },
            { by: "Minetest Game Contributors", title: "Default Footsteps", note: "github.com/luanti-org/minetest_game · CC-BY 3.0" },
            { by: "Dragon-Studio", title: "Ancient Mechanical Gears", note: "pixabay.com · Pixabay Content License" }, // AIGEN: the lift
            { by: "HerbertBoland", title: "Tool & Glass Break Foley", note: "github.com/luanti-org/minetest_game · CC-BY 3.0" },
        ],
    },
    {
        heading: "Music",
        entries: [
            { by: "Matthew Pablo", title: "The Dark Amulet", note: "opengameart.org · CC-BY 3.0" },
            { by: "lasercheese", title: "Space Orchestral", note: "opengameart.org · CC-BY 3.0" },
            { by: "Alexandr Zhelanov", title: "Don't Close Your Eyes (North Wind)", note: "opengameart.org · CC-BY 3.0" },
            // AIMOD: prompt: credit the three newest tracks: the King's fight, the First Remnant's fight and the true ending
            { by: "AlkaKrab", title: "The Unseen Monarch", note: "youtube.com · Royalty-Free" },
            { by: "AtlasAudio", title: "Melancholic", note: "pixabay.com · Pixabay Content License" },
            { by: "leberch", title: "Sad Emotional", note: "pixabay.com · Pixabay Content License" },
        ],
    },
    {
        heading: "3D Models & Environments",
        entries: [
            // AIGEN: prompt: credit the 3D models and textures of the new map's forest
            { by: "mgv", title: "Ruins on The Law, Scotland", note: "sketchfab.com/3d-models/53227ffa850443d5ad7cbba531b4ab81 · CC-BY 4.0 · modified" },
            { by: "artfletch", title: "Burgh Island Huer's Hut", note: "sketchfab.com/3d-models/5ec6507b3c5041cc89ea26dc7e654426 · CC-BY 4.0 · modified" },
            { by: "wagnerlima07", title: "Old House wooden", note: "sketchfab.com/3d-models/9e85d8f480a542d79ca42444e93e13fa · CC-BY 4.0 · modified" },
            { by: "incg5764", title: "Strong Medieval Anvil", note: "sketchfab.com/3d-models/ee9c56f809ce4c6fb4c02b42673dc9e1 · CC-BY 4.0 · modified" },
            { by: "MikeFarrant", title: "Asset Pack - Blacksmith Equipment", note: "sketchfab.com/3d-models/0f358eaab21d4e70836ad855de34c423 · CC-BY 4.0 · modified" },
            { by: "Poly Haven", title: "Trees, plants, rocks, logs, and the textures of ground, stone, wood, metal and cloth", note: "polyhaven.com · CC0" },
            { by: "BytesCrafter", title: "Medieval Ruin Entrance", note: "sketchfab.com · CC-BY 4.0" },
            { by: "iedalton", title: "Medieval Crossbow", note: "sketchfab.com/3d-models/medieval-crossbow-cc36ed347db340d59bd2ec7b06ae0d63 · CC-BY 4.0" }, // AIGEN
            { by: "mcsteegs", title: "Lowpoly Boxes and Barrels Pack", note: "sketchfab.com · Sketchfab Standard" },
            { by: "Kasugay", title: "PSX - Cabin of Woods", note: "sketchfab.com · Sketchfab Standard" },
            { by: "TheCatsizerLab", title: "Tri Spells: Stone Construction and Arena", note: "Royalty-Free" },
            { by: "Lowbit Lab", title: "PSX Kingdom", note: "lowbitlab.itch.io · Royalty-Free" },
            { by: "MFSCH", title: "PSX Medieval Environment Kit", note: "mfsch.itch.io · Royalty-Free" },
            { by: "Quaternius", title: "Fantasy Props MegaKit, Medieval Village MegaKit", note: "quaternius.com · CC0" },
            { by: "Avramania", title: "Dungeon & Ruins", note: "avramania.com · CC0" },
            { by: "Gabriel Radić", title: "Cheese Box 01", note: "polyhaven.com · CC0" },
            // AIGEN: prompt 1: credit the textures of the new map's Lower Kingdom
            // prompt 2: add the Poly Haven textures used by Kingdom Town (Cobblestone 05, Castle Brick 07, Roof 07, Worn Cracked Plaster, Hessian 230)
            { by: "Charlotte Baglioni", title: "Stone Wall 05", note: "polyhaven.com/a/stone_wall_05 · CC0" },
            { by: "Rob Tuytel", title: "Large Grey Tiles, Large Sandstone Blocks, Rusty Metal 02, Cobblestone 05, Castle Brick 07, Roof 07", note: "polyhaven.com · CC0" },
            { by: "Amal Kumar", title: "Dark Wooden Planks, Worn Cracked Plaster", note: "polyhaven.com · CC0" },
            { by: "colormass, Rico Cilliers", title: "Hessian 230", note: "polyhaven.com/a/hessian_230 · CC0" },
            // AIGEN: prompt: the skyboxes of the world and the true ending
            { by: "Greg Zaal, Jarod Guest", title: "Kloppenheim 07 (Pure Sky)", note: "polyhaven.com · CC0" },
            { by: "Greg Zaal, Jarod Guest", title: "Kloofendal 48d Partly Cloudy (Pure Sky)", note: "polyhaven.com · CC0" },
        ],
    },
    {
        heading: "Additional Sounds (CC0)",
        entries: [
            { by: "Kenney", title: "50 RPG Sound Effects", note: "opengameart.org · CC0" }, // AIMOD: names the pack: guard, grip, empty flask and tutorial sounds
            "qubodup",
            "dave.des",
            "kmontesdev",
            "florianreichelt",
            "HaelDB",
            "EmoPreben",
            "NenadSimic",
            "Xinematix",
            "syntheffects",
            "kessir",
            "adambar",
            "lukabea",
            "yd",
            "Mumu",
            "Ecrivain",
            "artisticdude",
            "rubberduck",
            "Aharabada",
            "Darsycho",
            "StarNinjas",
            "Independent.nu",
            "Ogrebane",
            "JaggedStone",
            "AntumDeluge",
            "PagDev",
            "isaiah658",
            "and the artists of OpenGameArt.org",
        ],
    },
    {
        heading: "Built With",
        entries: ["three.js", "Rapier", "three-pathfinding", "GSAP", "postprocessing", "Vite"],
    },
    // AIGEN: prompt: an AI disclosure: some assets are AI generated, and so is the code
    {
        heading: "AI Disclosure",
        entries: ["Some assets and code in this game were generated with AI"],
    },
];

export const CREDITS_CLOSING = "Thank you for playing";
