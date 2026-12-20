/**
 * Keyboard and positioning for the Get Directions menu.
 *
 * The chevron uses commandfor + toggle-popover. Links stay real anchors.
 * focusgroup, popover, invokers, and anchor positioning are not all widely
 * available, so each one has a fallback that runs only when that feature is missing.
 * Do not set popovertarget on a browser that already supports commandfor.
 */

const READY = "mapboxDirectionsReady";
const FOCUS_BOUND = "data-mapbox-directions-focus";

function hasInvokers(): boolean {
	return "commandForElement" in HTMLButtonElement.prototype;
}

function hasFocusGroup(): boolean {
	return "focusGroup" in HTMLElement.prototype;
}

function hasAnchorPosition(): boolean {
	return CSS.supports("position-area: block-end");
}

function hasToggleSource(): boolean {
	return typeof ToggleEvent !== "undefined" && "source" in ToggleEvent.prototype;
}

let popoverReady: Promise<void> | null = null;

function ensurePopover(): Promise<void> {
	if (Object.hasOwn(HTMLElement.prototype, "popover")) return Promise.resolve();
	popoverReady ??= import("@oddbird/popover-polyfill").then(() => undefined);
	return popoverReady;
}

function menuFor(trigger: HTMLButtonElement): HTMLElement | null {
	const id = trigger.getAttribute("commandfor") ?? trigger.getAttribute("popovertarget");
	if (!id) return null;
	const menu = document.getElementById(id);
	return menu instanceof HTMLElement ? menu : null;
}

function triggerFor(menu: HTMLElement): HTMLButtonElement | null {
	const id = CSS.escape(menu.id);
	const trigger = document.querySelector(`[commandfor="${id}"], [popovertarget="${id}"]`);
	return trigger instanceof HTMLButtonElement ? trigger : null;
}

function menuItems(group: Element): HTMLElement[] {
	return [...group.querySelectorAll<HTMLElement>("a[href], button")].filter((item) => {
		if (item.closest("[focusgroup]") !== group) return false;
		if (item.getAttribute("aria-disabled") === "true") return false;
		return !(item instanceof HTMLButtonElement && item.disabled);
	});
}

function focusFirst(menu: HTMLElement): void {
	const group = menu.querySelector("[focusgroup]");
	if (!group) return;
	menuItems(group)[0]?.focus({ preventScroll: true });
}

const enterOnOpen = new WeakSet<HTMLElement>();

function placeMenu(trigger: HTMLElement, menu: HTMLElement): void {
	if (hasAnchorPosition()) return;
	const gap = 4;
	const margin = 8;
	const triggerRect = trigger.getBoundingClientRect();
	const menuRect = menu.getBoundingClientRect();
	const rtl = getComputedStyle(trigger).direction === "rtl";
	const viewportWidth = document.documentElement.clientWidth;
	const viewportHeight = document.documentElement.clientHeight;
	let top = triggerRect.bottom + gap;
	if (
		top + menuRect.height > viewportHeight - margin &&
		triggerRect.top - gap - menuRect.height >= margin
	) {
		top = triggerRect.top - gap - menuRect.height;
	}
	let left = rtl ? triggerRect.left : triggerRect.right - menuRect.width;
	if (menuRect.width >= viewportWidth - margin * 2) {
		left = margin;
	} else {
		left = Math.min(Math.max(left, margin), viewportWidth - margin - menuRect.width);
	}
	menu.style.left = `${left}px`;
	menu.style.top = `${top}px`;
}

function onDocumentFocusIn(event: Event): void {
	const target = event.target;
	if (!(target instanceof Node)) return;
	for (const menu of document.querySelectorAll<HTMLElement>(".mapbox-map__directions-menu")) {
		if (!menu.matches(":popover-open")) continue;
		const trigger = triggerFor(menu);
		if (menu.contains(target) || trigger?.contains(target)) continue;
		menu.hidePopover();
	}
}

function onResize(): void {
	if (hasAnchorPosition()) return;
	for (const menu of document.querySelectorAll<HTMLElement>(".mapbox-map__directions-menu")) {
		if (!menu.matches(":popover-open")) continue;
		const trigger = triggerFor(menu);
		if (trigger) placeMenu(trigger, menu);
	}
}

function bindDocument(): void {
	const root = document.documentElement;
	if (root.hasAttribute(FOCUS_BOUND)) return;
	root.setAttribute(FOCUS_BOUND, "");
	document.addEventListener("focusin", onDocumentFocusIn);
	window.addEventListener("resize", onResize);
}

function installFocusFallback(group: HTMLElement): void {
	if (hasFocusGroup()) {
		group.addEventListener("keydown", (event) => {
			if (event.key !== "Home" && event.key !== "End") return;
			const items = menuItems(group);
			if (items.length === 0) return;
			event.preventDefault();
			const item = event.key === "Home" ? items[0] : items[items.length - 1];
			item?.focus({ preventScroll: true });
		});
		return;
	}
	group.setAttribute("role", "menu");
	for (const item of group.querySelectorAll<HTMLElement>("a[href]:not([role]), button:not([role])")) {
		item.setAttribute("role", "menuitem");
	}
	group.addEventListener(
		"keydown",
		(event) => {
			if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
			const items = menuItems(group);
			const current = items.indexOf(document.activeElement as HTMLElement);
			if (current < 0 || items.length === 0) return;
			const next =
				event.key === "Home"
					? 0
					: event.key === "End"
						? items.length - 1
						: (current + (event.key === "ArrowUp" ? -1 : 1) + items.length) % items.length;
			event.preventDefault();
			event.stopImmediatePropagation();
			items[next]?.focus({ preventScroll: true });
		},
		true,
	);
}

function bindTrigger(trigger: HTMLButtonElement): void {
	if (trigger.dataset[READY] === "true") return;
	trigger.dataset[READY] = "true";
	const menu = menuFor(trigger);
	if (!menu) return;

	if (!hasInvokers()) {
		const id = trigger.getAttribute("commandfor");
		if (id) {
			trigger.removeAttribute("commandfor");
			trigger.removeAttribute("command");
			trigger.setAttribute("popovertarget", id);
		}
	}
	if (hasAnchorPosition() && !hasToggleSource()) {
		const name = `--${menu.id}`;
		trigger.style.setProperty("anchor-name", name);
		menu.style.setProperty("position-anchor", name);
	}

	const group = menu.querySelector<HTMLElement>("[focusgroup]");
	if (group) installFocusFallback(group);

	const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
	group?.addEventListener("pointermove", (event) => {
		if (!canHover.matches) return;
		const target = event.target;
		if (!(target instanceof Element)) return;
		const item = target.closest<HTMLElement>("a[href], button");
		if (!item || item.closest("[focusgroup]") !== group) return;
		if (document.activeElement !== item) item.focus({ preventScroll: true });
	});

	group?.addEventListener("click", (event) => {
		const target = event.target;
		if (!(target instanceof Element)) return;
		const link = target.closest("a[href]");
		if (!link || link.closest("[focusgroup]") !== group) return;
		// Close on a later turn so hiding the menu does not cancel the link.
		window.setTimeout(() => {
			if (menu.matches(":popover-open")) menu.hidePopover();
		}, 0);
	});

	trigger.addEventListener("keydown", (event) => {
		if (event.key !== "Enter" && event.key !== " " && event.key !== "ArrowDown") return;
		const open = menu.matches(":popover-open");
		if (event.key === "ArrowDown") {
			event.preventDefault();
			if (!open) {
				enterOnOpen.add(menu);
				trigger.click();
			} else {
				focusFirst(menu);
			}
			return;
		}
		if (!open) enterOnOpen.add(menu);
	});

	menu.addEventListener("toggle", (event) => {
		const open = event instanceof ToggleEvent ? event.newState === "open" : menu.matches(":popover-open");
		trigger.setAttribute("aria-expanded", open ? "true" : "false");
		if (!open) {
			enterOnOpen.delete(menu);
			return;
		}
		placeMenu(trigger, menu);
		if (enterOnOpen.has(menu)) {
			enterOnOpen.delete(menu);
			focusFirst(menu);
		}
	});
}

/** Wire every directions chevron currently in the document. */
export async function mountDirectionMenus(): Promise<void> {
	const triggers = [...document.querySelectorAll<HTMLButtonElement>("[data-mapbox-directions-trigger]")];
	if (triggers.length === 0) return;
	await ensurePopover();
	bindDocument();
	for (const trigger of triggers) bindTrigger(trigger);
}
