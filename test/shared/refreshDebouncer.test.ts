import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRefreshDebouncer } from "shared/refreshDebouncer";

describe("createRefreshDebouncer", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it("refreshes once after several calls", () => {
		const refresh = vi.fn();
		const debouncer = createRefreshDebouncer(refresh, () => 300);

		debouncer();
		vi.advanceTimersByTime(200);
		debouncer();
		vi.advanceTimersByTime(299);
		expect(refresh).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(refresh).toHaveBeenCalledTimes(1);
	});

	it("refreshes once, after the new delay, when the delay changes while a refresh waits", () => {
		const refresh = vi.fn();
		let delay = 300;
		const debouncer = createRefreshDebouncer(refresh, () => delay);

		debouncer();
		delay = 1000;
		debouncer();

		vi.advanceTimersByTime(999);
		expect(refresh).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(refresh).toHaveBeenCalledTimes(1);
	});

	it("cancels a waiting refresh, also after the delay changed", () => {
		const refresh = vi.fn();
		let delay = 300;
		const debouncer = createRefreshDebouncer(refresh, () => delay);
		delay = 1000;

		debouncer();
		debouncer.cancel();

		vi.runAllTimers();
		expect(refresh).not.toHaveBeenCalled();
	});
});
