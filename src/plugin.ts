import type { SandboxedPlugin } from "emdash/plugin";

import { isPublicMapboxToken } from "./map-container";

/**
 * Sandboxed plugin entry. The access token is a plugin setting. Page blocks
 * send their own center, zoom, and container id. The browser reads the token
 * from this public route because Mapbox GL JS needs it on the page.
 */
const plugin: SandboxedPlugin = {
	routes: {
		mapConfig: {
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			handler: async (_routeCtx, ctx) => {
				const accessToken = await ctx.settings.get("mapboxAccessToken");
				if (!isPublicMapboxToken(accessToken)) return { accessToken: null };
				return { accessToken };
			},
		},
	},
};

export default plugin;
