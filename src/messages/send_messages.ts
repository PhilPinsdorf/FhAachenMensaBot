import moment from "moment";
import { IUser } from "../types/interfaces";
import { all_users, check_users_with_time, remove_user } from "../database/database_operations";
import { bot } from "..";
import { escape_message, final_messages, random_greeting } from "./build_messages";
import { todays_menu_date } from "../parse/request_menus";

// Returns whether the message was sent successfully
export async function send_message(user: IUser, messageType: string): Promise<boolean> {
    try {
        if(user.allergens) {
            messageType += "_allergens"
        }

        await bot.api.sendMessage(user.chat_id, `${random_greeting()} ${escape_message(user.name)}\\!\n` + final_messages[messageType][user.canteen_id], { parse_mode: "MarkdownV2"  });
        console.log(`${user.name}/${user.chat_id}: Send Message ${messageType}.`);
        return true;
    } catch (err) {
        console.error(`[Bot] Error in send_message ${user.name}/${user.chat_id}: ${err}.`);

        if (err.error_code == 403) {
            await remove_user(user.chat_id, user.name, true);
        }

        return false;
    }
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
    const users = await all_users();
    for(const user of users) {
        try {
            await bot.api.sendMessage(user.chat_id, escape_message(message), { parse_mode: "MarkdownV2"  });
            console.log(`${user.name}/${user.chat_id}: Broadcasted Message.`);
        } catch (err) {
            console.error(`[Bot] Error in broadcast_message ${user.name}/${user.chat_id}: ${err}.`);

            if (err.error_code == 403) {
                await remove_user(user.chat_id, user.name, true);
            }
        }
    }
}