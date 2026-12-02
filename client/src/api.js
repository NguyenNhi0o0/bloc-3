export async function api(path, options = {}) {
    const response = await fetch('/api' + path, {
        credentials: 'same-origin',
        ...options,
        headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    });
    if (response.status === 204) return null;
    const isJson = response.headers.get('content-type')?.includes('application/json');
    const data = isJson ? await response.json() : await response.text();
    if (!response.ok) {
        const error = new Error(typeof data === 'string' ? data : data.message);
        error.status = response.status;
        throw error;
    }
    return data;
}

export function dateWindow() {
    const today = new Intl.DateTimeFormat('fr-CA', {timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit'});
    const values = Object.fromEntries(today.formatToParts().map(({type,value}) => [type,value]));
    const min = [values.year, values.month, values.day].join('-');
    const max = new Date(Date.parse(min + 'T00:00:00Z') + 30 * 86400000).toISOString().slice(0,10);
    return { min, max };
}
