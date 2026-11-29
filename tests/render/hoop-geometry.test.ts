import { describe, expect, it } from "vitest";
import { regulationHoopMetrics, populateCourt } from "../../render/court.ts";
import * as THREE from "three";

describe("hoop geometry", () => {
  it("sizes the rim from an 18-inch opening and 10-foot top surface", () => {
    const metrics = regulationHoopMetrics;
    expect(metrics.rimInnerRadiusM * 2).toBeCloseTo(0.4572, 3);
    expect(metrics.rimTubeRadiusM * 2).toBeCloseTo(0.015875, 4);
    expect(metrics.rimMajorRadiusM - metrics.rimTubeRadiusM).toBeCloseTo(
      metrics.rimInnerRadiusM,
      5,
    );
    expect(metrics.rimTopSurfaceM).toBeCloseTo(3.048, 3);
    expect(metrics.rimCenterYm + metrics.rimTubeRadiusM).toBeCloseTo(metrics.rimTopSurfaceM, 5);
  });

  it("places the backboard outline and rim meshes at regulation dimensions", () => {
    const scene = new THREE.Scene();
    populateCourt(scene);
    let rim: THREE.Mesh | undefined;
    const boardBars: THREE.Mesh[] = [];
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      if (object.geometry instanceof THREE.TorusGeometry) rim = object;
      if (object.position.z === regulationHoopMetrics.backboardFrontZm) boardBars.push(object);
    });
    expect(rim).toBeDefined();
    const geometry = rim!.geometry as THREE.TorusGeometry;
    expect(geometry.parameters.radius).toBeCloseTo(regulationHoopMetrics.rimMajorRadiusM, 4);
    expect(geometry.parameters.tube).toBeCloseTo(regulationHoopMetrics.rimTubeRadiusM, 5);
    expect(rim!.position.y).toBeCloseTo(regulationHoopMetrics.rimCenterYm, 5);
    expect(boardBars.length).toBeGreaterThanOrEqual(4);
    const topBar = boardBars.reduce((best, mesh) =>
      mesh.position.y > best.position.y ? mesh : best,
    );
    expect(topBar.position.y).toBeCloseTo(regulationHoopMetrics.backboardTopM - 0.0175, 2);
  });
});
