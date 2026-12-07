import moment from "moment"
import { all_canteens } from '../types/definitions';
import { ICanteen, IMenu } from '../types/interfaces';
import { parse_menu } from './parse_menus';

const MENU_URL = 'https://www.studierendenwerk-aachen.de/essen/';
const REQUEST_TIMEOUT_MS = 10_000;
// The website answers with HTTP 404 if it gets too many requests in a short time,
// so the requests are spread out. All 18 requests take about 3 minutes.
const REQUEST_INTERVAL_MS = 10_000;
const USER_AGENT = 'FhAachenMensaBot (+https://github.com/PhilPinsdorf/FhAachenMensaBot)';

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
let last_request = 0;
// Set when a request failed: further requests are skipped until the next run, so
// a rate limited website is not hit again right away. The retry job loads them later.
let backing_off = false;

export async function request_relevant_menus(): Promise<void> {
    refreshing = true;
    backing_off = false;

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

    refreshing = true;
    backing_off = false;
    try {
        const today_changed = await retry_failed(todays_menus, todays_menu_date);
        const tomorrow_changed = await retry_failed(tomorrows_menus, tomorrows_menu_date);
        return today_changed || tomorrow_changed;
    } finally {
        refreshing = false;
    }
}

async function retry_failed(menus: Menus, date: string): Promise<boolean> {
    let changed = false;
    for (const canteen of all_canteens) {
        if (!menus[canteen.canteen_id]?.failed) continue;

        const menu = await load_menu(canteen, date);
        if (!menu.failed) {
            menus[canteen.canteen_id] = menu;
            changed = true;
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
        if (backing_off && canteen.website_id !== null) throw new Error('Skipped after a previous request failed');

        const menu = await request_menu(canteen, date);
        if (menu.open) (menu_cache[date] ??= {})[canteen.canteen_id] = menu;
        console.log(`${log_prefix}: ${menu.open ? 'Parsed' : 'Closed'}.`);
        return menu;
    } catch (err) {
        if (canteen.website_id !== null) backing_off = true;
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

    const wait = last_request + REQUEST_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    last_request = Date.now();

    const response = await fetch(
        `${MENU_URL}?msp_mensa=${canteen.website_id}&msp_day=${date}`,
        { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), headers: { 'User-Agent': USER_AGENT } },
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    return parse_menu(await response.text(), canteen.website_id, date);
}

// fetch() only says "fetch failed", the actual reason (e.g. ECONNRESET) is in err.cause
function describe_error(err: any): string {
    const cause = err?.cause?.code ?? err?.cause?.message;
    return cause ? `${err} (${cause})` : `${err}`;
}
