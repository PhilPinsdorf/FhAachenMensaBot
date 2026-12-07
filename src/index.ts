import { Bot } from "grammy";
import { connect } from 'mongoose';
import * as schedule from 'node-schedule'; 
import { start_bot, suggest_commands } from './telegram_bot';
import { parseMessages } from './messages/build_messages';
import { request_relevant_menus, retry_failed_menus } from './parse/request_menus';
import { check_sheduled_messages } from "./messages/send_messages";
import { version } from "./version";

export const bot = new Bot(process.env.BOT_SECRET as string);
const dbUri = process.env.DB_URI as string;

run();

async function run() {
    console.log(`Starting FhAachenMensaBot ${version}.`);

    await connect(dbUri);
    console.log('Connected to Database');

    await request_relevant_menus();
    parseMessages();
    
    await suggest_commands();
    await start_bot();
    console.log('Telegram Bot started.')

    // Daily, so /today and /tomorrow are also correct on weekends
    schedule.scheduleJob('0 3 * * *', async () => { await request_relevant_menus(); parseMessages(); });
    console.log('Started Chron Job for updating Message.');

    // If the website was not reachable or rate limited us, try again until it works
    schedule.scheduleJob('*/15 * * * *', async () => { if (await retry_failed_menus()) parseMessages(); });
    console.log('Started Chron Job for retrying failed Menus.');

    schedule.scheduleJob('*/1 * * * 1-5', () => { check_sheduled_messages() });
    console.log('Started Chron Job to send Messages at picked Time.');
}

process.once("SIGINT", () => bot.stop());
process.once("SIGTERM", () => bot.stop());