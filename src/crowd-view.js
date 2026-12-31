// Each section has one long row of instances, in opposite order for
// standing and sitting. Trim the invisible tail of each draw without
// moving any fans or uploading new instance data.
export function crowdView(GFX) {
  const frustum = new GFX.Frustum(), matrix = new GFX.Matrix4(), center = new GFX.Vector3();
  let active = false;
  function visible(fan, standing) {
    const [x, y, z] = fan.at;
    center.set(x, y + (standing ? 1 : 0.65) * fan.size, z);
    // These spheres cover either outfit piece at full scale including
    // its vertical motion. Only the side planes matter as near/far can
    // change when the stage draws.
    const radius = standing ? 1.55 : 1;
    for (let i = 0; i < 4; i++) if (frustum.planes[i].distanceToPoint(center) < -radius) return false;
    return true;
  }
  return {
    aim(camera) {
      active = Boolean(camera);
      if (active) frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    },
    count(fans, up, standing) {
      let n = standing ? up : fans.length - up;
      if (active) while (n && !visible(fans[standing ? n - 1 : fans.length - n], standing)) n--;
      return n;
    },
  };
}
