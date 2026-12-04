import type { SandboxedPlugin } from "emdash/plugin";

/**
 * Sandboxed plugin entry. The explicit `SandboxedPlugin` annotation gives TypeScript per-hook /
 * per-route inference (`ctx` is `PluginContext` automatically; hook
 * `event` parameters are typed by hook name).
 */
const plugin: SandboxedPlugin = {
	routes: {
		mapConfig: {
			public: true,
			methods: ["GET"],
			request: { body: "none" },
			handler: async (_routeCtx, ctx) => {
				const accessToken = await ctx.settings.get<string>("mapboxAccessToken");
				return { accessToken };
			},
		},
	},
};

export default plugin;
