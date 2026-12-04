import moment from "moment"
import { all_canteens } from '../types/definitions'; 
import { ICanteen, IMenu } from '../types/interfaces';
import { parse_menu } from './parse_menus';

const MENU_URL = 'https://www.studierendenwerk-aachen.de/essen/';

export let todays_menus: {[key: string]: IMenu};
export let tomorrows_menus: {[key: string]: IMenu};
export let todays_menu_date: string; // YYYY-MM-DD of todays_menus

export async function request_relevant_menus(): Promise<void> {
    const today = moment().format("YYYY-MM-DD");
    const tomorrow = moment().add(1, 'days').format("YYYY-MM-DD");

    todays_menus = await request_all_menus_on(today);
    todays_menu_date = today;
    tomorrows_menus = await request_all_menus_on(tomorrow);
}

async function request_all_menus_on(date: string): Promise<{ [key: string]: IMenu; }> {
    let canteen_menu: {[key: string]: IMenu} = {};

    for(const canteen of all_canteens) {
        const log_prefix = `[${date}] ${canteen.name}/${canteen.canteen_id}`;

        try {
            const menu = await request_menu(canteen, date);
            canteen_menu[canteen.canteen_id] = menu;
            console.log(`${log_prefix}: ${menu.open ? 'Parsed' : 'Closed'}.`);
        } catch (err) {
            // One failing canteen should not affect the others
            canteen_menu[canteen.canteen_id] = { open: false, failed: true };
            console.error(`${log_prefix}: Failed to load menu. ${err}`);
        }
    }

    return canteen_menu;
}

async function request_menu(canteen: ICanteen, date: string): Promise<IMenu> {
    if (canteen.website_id === null) return { open: false };

    const response = await fetch(`${MENU_URL}?msp_mensa=${canteen.website_id}&msp_day=${date}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    return parse_menu(await response.text(), canteen.website_id, date);
}
