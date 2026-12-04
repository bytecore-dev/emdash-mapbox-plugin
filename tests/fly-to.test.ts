import { describe, expect, it } from "vitest";

import { pinZoom, readFlyEnabled, readFlyZoom } from "../src/browser/fly-to";

describe("fly to", () => {
	it("treats a missing switch as on and an explicit false as off", () => {
		expect(readFlyEnabled(undefined)).toBe(true);
		expect(readFlyEnabled(null)).toBe(true);
		expect(readFlyEnabled(true)).toBe(true);
		expect(readFlyEnabled(false)).toBe(false);
		expect(readFlyEnabled("false")).toBe(false);
		expect(readFlyEnabled(0)).toBe(false);
	});

	it("keeps a whole zoom step from 0 through 8 and falls back otherwise", () => {
		expect(readFlyZoom(undefined)).toBe(2);
		expect(readFlyZoom("4")).toBe(4);
		expect(readFlyZoom(0)).toBe(0);
		expect(readFlyZoom(8)).toBe(8);
		expect(readFlyZoom(2.5)).toBe(2);
		expect(readFlyZoom(9)).toBe(2);
		expect(readFlyZoom(-1)).toBe(2);
	});

	it("adds the step to the block zoom and stays inside 0 to 22", () => {
		expect(pinZoom(9, 2)).toBe(11);
		expect(pinZoom(21, 8)).toBe(22);
		expect(pinZoom(0, 0)).toBe(0);
	});
});
