import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  LEFT_CORNER_LAMP_HEAD_WORLD,
  LEFT_CORNER_LAMP_PANEL_CORNERS,
  LEFT_CORNER_LAMP_PANEL_WORLD,
  LEFT_CORNER_LAMP_POST_SAMPLES,
  LEFT_CORNER_LAMP_UPPER_POST_WORLD,
  populateCourt,
} from "../../render/court.ts";

const worldPoint = (object: THREE.Object3D): readonly [number, number, number] => {
  const point = new THREE.Vector3();
  object.getWorldPosition(point);
  return [point.x, point.y, point.z];
};

describe("left-corner lamp landmarks", () => {
  it("anchors the emitting head and spotlight at the panel placement", () => {
    const scene = new THREE.Scene();
    populateCourt(scene);
    let panel: THREE.Mesh | undefined;
    let cornerLight: THREE.SpotLight | undefined;
    scene.traverse((object) => {
      if (
        object instanceof THREE.Mesh &&
        object.geometry instanceof THREE.PlaneGeometry &&
        object.material instanceof THREE.MeshBasicMaterial &&
        object.material.color.getHex() === 0xffdfa4
      ) {
        const worldX = worldPoint(object)[0];
        if (worldX < -7.5) panel = object;
      }
      if (object instanceof THREE.SpotLight && object.color.getHex() === 0xffc48a) {
        cornerLight = object;
      }
    });
    expect(panel, "emitting panel mesh").toBeDefined();
    expect(cornerLight, "corner spotlight").toBeDefined();
    const panelWorld = worldPoint(panel!);
    const lightWorld = worldPoint(cornerLight!);
    expect(LEFT_CORNER_LAMP_PANEL_WORLD[0]).toBeCloseTo(panelWorld[0]);
    expect(LEFT_CORNER_LAMP_PANEL_WORLD[1]).toBeCloseTo(panelWorld[1]);
    expect(LEFT_CORNER_LAMP_PANEL_WORLD[2]).toBeCloseTo(panelWorld[2]);
    expect(LEFT_CORNER_LAMP_HEAD_WORLD).toEqual(LEFT_CORNER_LAMP_PANEL_WORLD);
    expect(lightWorld[0]).toBeCloseTo(panelWorld[0]);
    expect(lightWorld[1]).toBeCloseTo(panelWorld[1]);
    expect(lightWorld[2]).toBeCloseTo(panelWorld[2]);
    expect(panelWorld[1]).toBeCloseTo(4.61855);
  });

  it("tracks the upper-post sample through the title overlap band", () => {
    expect(LEFT_CORNER_LAMP_UPPER_POST_WORLD[0]).toBeCloseTo(-8.45);
    expect(LEFT_CORNER_LAMP_UPPER_POST_WORLD[1]).toBeCloseTo(4.118);
    expect(LEFT_CORNER_LAMP_UPPER_POST_WORLD[2]).toBe(0.5);
  });

  it("projects the emitting panel corners from mesh geometry", () => {
    expect(LEFT_CORNER_LAMP_PANEL_CORNERS).toHaveLength(4);
    const rightTip = LEFT_CORNER_LAMP_PANEL_CORNERS[0]!;
    expect(rightTip[0]).toBeCloseTo(-7.545);
    expect(rightTip[1]).toBeCloseTo(4.61855);
    expect(rightTip[2]).toBeCloseTo(0.67);
  });

  it("samples the visible pole segment from base to head", () => {
    expect(LEFT_CORNER_LAMP_POST_SAMPLES.length).toBeGreaterThan(10);
    expect(LEFT_CORNER_LAMP_POST_SAMPLES[0]![1]).toBeCloseTo(0.3905);
    expect(LEFT_CORNER_LAMP_POST_SAMPLES.at(-1)![1]).toBeCloseTo(4.544);
  });
});
