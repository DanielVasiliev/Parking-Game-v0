// Before each picture three.js works out the place of every object of the scene, also of those that
// are not drawn. In this town most things stand behind houses, out of sight.

/** From now on hidden things in this group cost nothing. They are placed once they are shown. */
export function skipHidden(group) {
  group.updateMatrixWorld = function placeVisible(force) {
    if (this.matrixAutoUpdate) {
      this.updateMatrix();
    }

    const hasMoved = this.matrixWorldNeedsUpdate || force;
    if (hasMoved) {
      if (this.parent) {
        this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      } else {
        this.matrixWorld.copy(this.matrix);
      }

      this.matrixWorldNeedsUpdate = false;
    }

    for (const child of this.children) {
      if (child.visible) {
        child.updateMatrixWorld(hasMoved);
      }
    }
  };

  return group;
}
