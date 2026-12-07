import moment from "moment"
import { all_canteens } from '../types/definitions';
import { ICanteen, IMenu } from '../types/interfaces';
import { parse_menu } from './parse_menus';

const MENU_URL = 'https://www.studierendenwerk-aachen.de/essen/';
const REQUEST_TIMEOUT_MS = 10_000;
const RETRY_DELAYS_MS = [2_000, 8_000]; // Pauses between the attempts of one request

type Menus = { [canteen_id: string]: IMenu };

export let todays_menus: Menus;
export let tomorrows_menus: Menus;
export let todays_menu_date: string; // YYYY-MM-DD of todays_menus
let tomorrows_menu_date: string;

// Open menus that were loaded successfully, by date. If the website is not reachable,
// todays menu can still be taken from the day before, where it was loaded as tomorrows menu.
const menu_cache: { [date: string]: Menus } = {};

// Prevents the retry job from running while all menus are refreshed
let refreshing = false;

export async function request_relevant_menus(): Promise<void> {
    refreshing = true;

    try {
        const today = moment().format("YYYY-MM-DD");
        const tomorrow = moment().add(1, 'days').format("YYYY-MM-DD");

        todays_menus = await request_all_menus_on(today);
        todays_menu_date = today;
        tomorrows_menus = await request_all_menus_on(tomorrow);
        tomorrows_menu_date = tomorrow;

        for (const date of Object.keys(menu_cache)) {
            if (date < today) delete menu_cache[date];
        }
    } finally {
        refreshing = false;
    }
}

// Requests all menus again that failed to load. Returns whether any menu changed.
export async function retry_failed_menus(): Promise<boolean> {
    if (refreshing || !todays_menus || !tomorrows_menus) return false;

    let changed = false;
    const days: [Menus, string][] = [[todays_menus, todays_menu_date], [tomorrows_menus, tomorrows_menu_date]];

    for (const [menus, date] of days) {
        for (const canteen of all_canteens) {
            if (!menus[canteen.canteen_id]?.failed) continue;

            const menu = await load_menu(canteen, date);
            if (!menu.failed) {
                menus[canteen.canteen_id] = menu;
                changed = true;
            }
        }
    }

    return changed;
}

async function request_all_menus_on(date: string): Promise<Menus> {
    const menus: Menus = {};

    for (const canteen of all_canteens) {
        menus[canteen.canteen_id] = await load_menu(canteen, date);
    }

    return menus;
}

// Never throws: one failing canteen should not affect the others
async function load_menu(canteen: ICanteen, date: string): Promise<IMenu> {
    const log_prefix = `[${date}] ${canteen.name}/${canteen.canteen_id}`;

    try {
        const menu = await with_retries(() => request_menu(canteen, date), log_prefix);
        if (menu.open) (menu_cache[date] ??= {})[canteen.canteen_id] = menu;
        console.log(`${log_prefix}: ${menu.open ? 'Parsed' : 'Closed'}.`);
        return menu;
    } catch (err) {
        const cached = menu_cache[date]?.[canteen.canteen_id];
        if (cached) {
            console.error(`${log_prefix}: Failed to load menu, using the one loaded earlier. ${describe_error(err)}`);
            return cached;
        }

        console.error(`${log_prefix}: Failed to load menu. ${describe_error(err)}`);
        return { open: false, failed: true };
    }
}

async function request_menu(canteen: ICanteen, date: string): Promise<IMenu> {
    if (canteen.website_id === null) return { open: false };

    const response = await fetch(
        `${MENU_URL}?msp_mensa=${canteen.website_id}&msp_day=${date}`,
        { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) },
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    return parse_menu(await response.text(), canteen.website_id, date);
}

async function with_retries<T>(request: () => Promise<T>, log_prefix: string): Promise<T> {
    for (let attempt = 0; ; attempt++) {
        try {
            return await request();
        } catch (err) {
            if (attempt >= RETRY_DELAYS_MS.length) throw err;

            console.warn(`${log_prefix}: Attempt ${attempt + 1} failed, retrying. ${describe_error(err)}`);
            await new Promise(resolve => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
        }
    }
}

// fetch() only says "fetch failed", the actual reason (e.g. ECONNRESET) is in err.cause
function describe_error(err: any): string {
    const cause = err?.cause?.code ?? err?.cause?.message;
    return cause ? `${err} (${cause})` : `${err}`;
}
