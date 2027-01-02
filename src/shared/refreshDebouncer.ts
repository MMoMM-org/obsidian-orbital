import { debounce } from "obsidian";

export interface RefreshDebouncer {
	(): void;
	cancel(): void;
}

/**
 * Obsidian's `debounce` keeps the delay it was created with. This one reads the delay
 * at each call, so a changed setting applies without reloading the plugin.
 */
export function createRefreshDebouncer(
	refresh: () => void,
	getDelay: () => number,
): RefreshDebouncer {
	let delay = getDelay();
	let debounced = debounce(refresh, delay, true);

	const trigger = (): void => {
		const currentDelay = getDelay();
		if (currentDelay !== delay) {
			debounced.cancel();
			delay = currentDelay;
			debounced = debounce(refresh, delay, true);
		}
		debounced();
	};

	return Object.assign(trigger, { cancel: (): void => void debounced.cancel() });
}
