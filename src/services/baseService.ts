export class BaseService {
  protected static readonly DEFAULT_TIMEOUT_MS = 5_000;

  async fetchData(
    url: string,
    options: RequestInit = {},
    timeoutMs = BaseService.DEFAULT_TIMEOUT_MS,
  ): Promise<Response> {
    const controller = new AbortController();
    const signal = options.signal && typeof AbortSignal.any === "function"
      ? AbortSignal.any([options.signal, controller.signal])
      : controller.signal;

    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    try {
      return await fetch(url, { ...options, signal });
    } catch (err) {
      if (controller.signal.aborted) {
        throw new Error(`Fetch timeout after ${String(timeoutMs)}ms: ${url}`);
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
}
