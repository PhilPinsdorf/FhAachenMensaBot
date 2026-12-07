import moment from "moment";
import { IUser } from "../types/interfaces";
import { all_users, check_users_with_time, increment_failed_deliveries, remove_user, reset_failed_deliveries, update_chat_id, user_exists } from "../database/database_operations";
import { bot } from "..";
import { escape_message, escape_name, final_messages, random_greeting } from "./build_messages";
import { todays_menu_date } from "../parse/request_menus";

// Subscriptions of chats the bot can't write to are removed after this many failed messages in a row
const MAX_FAILED_DELIVERIES = 3;

// Returns whether the message was sent successfully
export async function send_message(user: IUser, messageType: string): Promise<boolean> {
    if(user.allergens) {
        messageType += "_allergens"
    }

    const message = `${random_greeting()} ${escape_name(user.name)}\\!\n` + final_messages[messageType][user.canteen_id];
    const sent = await deliver(user, message, 'send_message');
    if (sent) console.log(`${user.name}/${user.chat_id}: Send Message ${messageType}.`);
    return sent;
}

export async function check_sheduled_messages(): Promise<void> {
    moment.locale('de');
    let time: string = moment().format('LT');
    console.log(`${time}: Check for Shedule Message.`);

    const users = await check_users_with_time(time) ?? [];
    users.forEach(user => {
        // User already requested todays meals with /today (#60)
        if (user.last_received === todays_menu_date) {
            console.log(`${user.name}/${user.chat_id}: Skipped scheduled Message, already received today.`);
            return;
        }

        send_message(user, 'today');
    });
}

export async function broadcast_message(message: string): Promise<void> {
    console.log(`Broadcasting Message: ${message}`);
    const users = await all_users() ?? [];
    for(const user of users) {
        if (await deliver(user, escape_message(message), 'broadcast_message')) {
            console.log(`${user.name}/${user.chat_id}: Broadcasted Message.`);
        }
    }
}

// Sends a MarkdownV2 message and handles chats that can't receive messages anymore
async function deliver(user: IUser, message: string, context: string, migrated = false): Promise<boolean> {
    try {
        await bot.api.sendMessage(user.chat_id, message, { parse_mode: "MarkdownV2" });
        if (user.failed_deliveries) await reset_failed_deliveries(user.chat_id);
        return true;
    } catch (err) {
        console.error(`[Bot] Error in ${context} ${user.name}/${user.chat_id}: ${err}.`);

        // The user blocked the bot or removed it from the group
        if (err.error_code == 403) {
            await remove_user(user.chat_id, user.name, true);
            return false;
        }

        // The group was upgraded to a supergroup, which has a new chat id (#114)
        const new_chat_id: number | undefined = err.parameters?.migrate_to_chat_id;
        if (new_chat_id && !migrated) {
            const migrated_user = await migrate_chat(user, new_chat_id);
            return migrated_user ? deliver(migrated_user, message, context, true) : false;
        }

        // The bot is still in the group, but not allowed to write there (#115)
        if (/not enough rights|have no rights/i.test(err.description ?? '')) {
            const updated = await increment_failed_deliveries(user.chat_id);
            if (updated && updated.failed_deliveries >= MAX_FAILED_DELIVERIES) {
                console.log(`${user.name}/${user.chat_id}: Not allowed to write in this chat ${updated.failed_deliveries} times in a row.`);
                await remove_user(user.chat_id, user.name, true);
            }
        }

        return false;
    }
}

// Returns the migrated user, or nothing if the supergroup already has its own subscription
async function migrate_chat(user: IUser, new_chat_id: number): Promise<IUser | undefined> {
    if (await user_exists(new_chat_id)) {
        console.log(`${user.name}/${user.chat_id}: Supergroup ${new_chat_id} is already subscribed, removing the old group.`);
        await remove_user(user.chat_id, user.name, false);
        return undefined;
    }

    return update_chat_id(user.chat_id, user.name, new_chat_id);
}
