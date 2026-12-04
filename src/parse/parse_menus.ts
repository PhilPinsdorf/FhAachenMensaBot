/*
    Originally based on the OpenMensaParser by Malte Swart.
    https://github.com/mswart/openmensa-parsers/blob/master/parsers/aachen.py
*/

import { JSDOM } from 'jsdom';
import { ILegend, IMeal, IMenu } from '../types/interfaces';

// CSS selectors used on https://www.studierendenwerk-aachen.de/essen/
const SELECTORS = {
    plan: (website_id: number) => `.msp-speiseplan[data-mensa="${website_id}"]`,
    active_day: '.msp-tab--active a',
    legend: '.msp-legende',
    category: '.msp-kategorie',
    meal: '.msp-gericht',
    meal_name: '.msp-gericht-name',
    meal_category: '.msp-gericht-kategorie',
    student_price: '.msp-preis-student',
    vegan: '.msp-diet-vegan',
    vegetarian: '.msp-diet-olv, .msp-diet-vegetarisch',
    side: '.msp-beilage-gruppe',
    side_label: '.msp-beilage-label',
    side_values: '.msp-beilage-werte',
    note_codes: '.msp-code',
};

// Parses the menu of one canteen on one day (YYYY-MM-DD).
// Throws if the page does not look as expected, so layout changes don't go unnoticed.
export function parse_menu(html: string, website_id: number, date: string): IMenu {
    const { document } = new JSDOM(html).window;

    const plan = document.querySelector(SELECTORS.plan(website_id));
    if (!plan) throw new Error(`No menu found for canteen ${website_id}.`);

    const legend = parse_legend(plan);
    const meals = parse_meals(plan, legend);
    const active_day = parse_active_day(plan);
    if (meals.length && !active_day) throw new Error(`No date found for canteen ${website_id}.`);

    // For days without a menu the website silently shows a different day.
    if (active_day !== date || !meals.length) return { open: false };

    return { open: true, meals, ...parse_sides(plan, legend) };
}

// The active tab links to its own day: /essen/?msp_mensa=3366&msp_day=2026-12-01
function parse_active_day(plan: Element): string | undefined {
    const href = plan.querySelector(SELECTORS.active_day)?.getAttribute('href') ?? '';
    return href.match(/msp_day=(\d{4}-\d{2}-\d{2})/)?.[1];
}

// "mit (1) Farbstoff, (2) Konservierungsstoff, enthält (A) Gluten"  =>  { 1: "Farbstoff", 2: ..., A: "Gluten" }
function parse_legend(plan: Element): ILegend {
    const entries = text_of(plan.querySelector(SELECTORS.legend)).matchAll(/\(([A-Z\d]+)\)\s*([^,(]+)/g);
    return Object.fromEntries([...entries].map(([, code, label]) => [code, label.trim()]));
}

function parse_meals(plan: Element, legend: ILegend): IMeal[] {
    return [...plan.querySelectorAll(SELECTORS.category)].flatMap(category => {
        // Some meals (e.g. burgers) have no category of their own.
        const fallback_category = category.getAttribute('data-cat-label') ?? '';
        return [...category.querySelectorAll(SELECTORS.meal)]
            .map(meal => parse_meal(meal, fallback_category, legend))
            .filter(meal => !is_closed(meal));
    });
}

function parse_meal(meal: Element, fallback_category: string, legend: ILegend): IMeal {
    const name = meal.querySelector(SELECTORS.meal_name);
    const notes = parse_notes(name, legend);

    if (meal.matches(SELECTORS.vegan)) notes.push('vegan');
    if (meal.matches(SELECTORS.vegetarian)) notes.push('OLV');

    return {
        description: create_meal_description(parse_components(name)),
        category: label_of(meal.querySelector(SELECTORS.meal_category)) || fallback_category,
        price: text_of(meal.querySelector(SELECTORS.student_price)).replaceAll(' ', '') || '-,--€',
        notes,
    };
}

// Closed counters are listed as a meal called "Geschlossen", including a price.
function is_closed(meal: IMeal): boolean {
    return meal.description.toLowerCase() === 'geschlossen';
}

function parse_sides(plan: Element, legend: ILegend): Partial<IMenu> {
    const sides: Partial<IMenu> = {};

    for (const side of plan.querySelectorAll(SELECTORS.side)) {
        const values = side.querySelector(SELECTORS.side_values);
        const description = text_without(values, SELECTORS.note_codes);
        const notes = parse_notes(values, legend);

        switch (label_of(side.querySelector(SELECTORS.side_label))) {
            case 'Hauptbeilagen':
                sides.sides = description;
                sides.sides_notes = notes;
                break;

            case 'Nebenbeilage':
                sides.vegetables = description;
                sides.vegetables_notes = notes;
                break;
        }
    }

    return sides;
}

// "Schnitzel <sup>A,A1</sup> | Sauce <sup>A,L</sup>"  =>  ["Gluten", "Weizen", "Schwefeldioxid oder Sulfite"]
function parse_notes(element: Element | null, legend: ILegend): string[] {
    const codes = [...element?.querySelectorAll(SELECTORS.note_codes) ?? []]
        .flatMap(sup => text_of(sup).split(','))
        .map(code => code.trim())
        .filter(code => code !== '');

    return [...new Set(codes)].map(code => legend[code] ?? code);
}

// "Schnitzel <sup>A,A1</sup> | Sauce"  =>  ["Schnitzel", "Sauce"]
function parse_components(name: Element | null): string[] {
    return text_without(name, `${SELECTORS.meal_category}, ${SELECTORS.note_codes}`)
        .split('|')
        .map(component => component.trim())
        .filter(component => component !== '');
}

// Create a more readable description: [abc, def, ghi]  =>  abc, def dazu ghi
function create_meal_description(components: string[]): string {
    if (components.length < 2) return components.join('');
    return `${components.slice(0, -1).join(', ')} dazu ${components.at(-1)}`;
}

function text_of(element: Element | null): string {
    return (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

// Text of an element, ignoring all children matching the selector.
function text_without(element: Element | null, selector: string): string {
    if (!element) return '';

    const copy = element.cloneNode(true) as Element;
    copy.querySelectorAll(selector).forEach(child => child.remove());
    return text_of(copy);
}

// "Hauptbeilagen:"  =>  "Hauptbeilagen"
function label_of(element: Element | null): string {
    return text_of(element).replace(/:$/, '');
}
