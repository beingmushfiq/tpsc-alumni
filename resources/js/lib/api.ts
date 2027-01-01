export class ApiError extends Error {
    constructor(
        public status: number,
        message: string,
    ) {
        super(message);
    }
}

/** A plain JSON call, for the gate and the CMS, which must not reload the page. */
export async function api<T>(method: string, url: string, body?: object | FormData): Promise<T> {
    const token = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/)?.[1] ?? '';
    const isForm = body instanceof FormData;
    const response = await fetch(url, {
        method,
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': decodeURIComponent(token),
            ...(isForm ? {} : { 'Content-Type': 'application/json' }),
        },
        body: isForm ? body : body && JSON.stringify(body),
        signal: AbortSignal.timeout(isForm ? 60000 : 12000),
    });
    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new ApiError(response.status, (Object.values(data?.errors ?? {}).flat()[0] as string) ?? data?.message ?? '');
    }

    return data as T;
}
