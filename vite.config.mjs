/** AIGEN
 * prompt: split the production bundle into rapier, three and game chunks so a code change only re-downloads the small game chunk
 */
import { defineConfig } from "vite";

export default defineConfig({
    build: {
        // Rapier embeds its WebAssembly, so its chunk is about 4.3 MB and can't be made smaller here
        chunkSizeWarningLimit: 4500,
        rolldownOptions: {
            output: {
                codeSplitting: {
                    groups: [
                        { name: "rapier", test: /node_modules[\\/]@dimforge[\\/]/ },
                        { name: "three", test: /node_modules[\\/]three[\\/]/ },
                    ],
                },
            },
        },
    },
});
