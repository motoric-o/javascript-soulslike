/** AIGEN
 * prompt: named spots next to every lever, shortcut gate and the lift, so goTo() in the browser console can test them without walking there
 * position is on the floor; yaw is the way the player faces (0 is +z).
 */
export const DEBUG_SPOTS = {
    liftTop: { position: [235.69, -17.92, 34], yaw: 0 },
    liftBottom: { position: [235.69, -50, 33], yaw: 0 }, // also Lever A
    leverF: { position: [155.7, -13.42, 50], yaw: 0 }, // also gate S2
    s2Outside: { position: [155.7, -13.42, 60], yaw: Math.PI },
    leverB: { position: [257, -52.5, -21], yaw: 0 },
    gateS3: { position: [239.5, -50, 36.96], yaw: Math.PI / 2 },
    s3Inside: { position: [245.5, -50.3, 36.96], yaw: -Math.PI / 2 },
    leverC: { position: [264.5, -52.5, -30], yaw: Math.PI },
    gateG3: { position: [231.49, -52, -34], yaw: Math.PI },
    leverD: { position: [219.5, -51.5, -72.5], yaw: Math.PI },
    gateS4: { position: [220.5, -52, -24.33], yaw: -Math.PI / 2 },
    doorL08: { position: [258.37, -52.5, -61.5], yaw: 0 },
    doorL07: { position: [258.37, -52.5, -55], yaw: Math.PI },
};
