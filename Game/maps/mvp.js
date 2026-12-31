/** AIGEN
 * prompt: wrap the existing MVP map definition with map-loader fields (markers, AreaBanner areas, depthY, forestTownX, saveSlot) without changing any MVP values
 */
import { AREAS } from "../data/areas.js";
import { MVP_MAP } from "../data/maps/mvp.js";

const mvp = Object.freeze({
    ...MVP_MAP,
    id: "mvp",
    isV2: false,
    saveSlot: "progress",
    useMvpTemplates: true,
    visibilityAreas: MVP_MAP.areas,
    areas: AREAS,
    bundles: null,
    forestTownX: 108,
    depthY: (position) => (position ? position.y : 0),
    areaAt: () => null,
});

export default mvp;
