import { ICanteen } from './interfaces';

export const all_canteens: ICanteen[] = [
  {
    name: "Mensa Academica",
    website_id: 3366,
    canteen_id: 1,
  },
  {
    name: "Mensa Vita",
    website_id: 3361,
    canteen_id: 2,
  },
  {
    name: "Mensa Ahorn",
    website_id: 3363,
    canteen_id: 3,
  },
  {
    name: "Mensa Bistro Tempelgraben",
    website_id: 6138,
    canteen_id: 4,
  },
  {
    name: "Mensa Eupener Straße",
    website_id: 3362,
    canteen_id: 5,
  },
  {
    name: "Mensa Bayernallee",
    website_id: 3365,
    canteen_id: 6,
  },
  {
    name: "Mensa Südpark",
    website_id: 3360,
    canteen_id: 7,
  },
  {
    name: "Mensa Zeltmensa",
    website_id: null, // Not listed on the website anymore
    canteen_id: 8,
  },
  {
    name: "Mensa Jülich",
    website_id: 3364,
    canteen_id: 9,
  },
  {
    name: "Mensa KMAC", // Replaced Mensa Goethe
    website_id: 3359,
    canteen_id: 10,
  },
];

export const greetings: string[] = [
  "Hallo",
  "Hey",
  "Hi",
  "Guten Morgen",
  "Guten Tag",
  "Hallöchen",
  "Heyho",
  "Schönen guten Tag",
  "Huhu",
  "Mahlzeit",
  "Was geht",
  "Hej",
  "Hallihallo",
];

export const replys: { [key: string]: (...args: string[]) => string } = {
  start: (name: string) => `Danke ${name}, dass du dich für den Dienst angemeldet hast! \n\nDu bekommst ab jetzt jeden Tag um \*9:30 Uhr\* eine Benachrichtigung darüber, was es heute in deiner Aachener Mensa zu essen gibt. Falls du zwischendurch nachgucken möchtest, was es heute und morgen in der Mensa gibt, kannst du das jederzeit mit /today und /tomorrow tun. Falls du Updates von einer anderen Mensa bekommen möchtest, kannst du deine Mensa mit /canteen ändern. Die Mensa Eupener Straße ist standartmäßig am Anfang ausgewählt. Falls du Updates zu einer anderen Zeit bekommen möchtest, kannst du deine Zeit mit /time ändern. Du kannst dir Infos über Allergene und Inhaltsstoffe mit /allergens zu deiner täglichen Nachicht hinzufügen. \n\nMit /stop kannst du dich von diesem Dienst wieder abmelden. \n\nBei Rückfragen oder Bugs, schreibe @philpinsdorf auf Telegram an.`,
  stop: (name: string) => `Vielen Dank ${name}, dass du meinen Dienst verwendet hast. \n\nDu hast hiermit deinen Account \*gelöscht\* und wirst in Zukunft \*keine Benachichtigungen\* mehr bekommen. \n\nFalls du dich doch umentscheiden solltest kannst du jederzeit dich mit /start wieder anmelden.`,
  only_after_start: () => `Du musst diesen Dienst erst mit /start abbonieren!`,
  already_registered: () => `Du hast dich bereits registriert.`,
  already_deleted: () => `Dein Account wurde bereits gelöscht.`,
  select_canteen: () => `\*Wähle deine Mensa aus:\*`,
  with_allergenes: () => `Du bekommst absofort alle updates \*mit\* Allergie & Inhaltsstoff Angaben.\n\n\*Ich übernehme keine Haftung für die vollständigkeit und die Richtigkeit dieser Daten. Die Daten können falsch oder unvollständig sein.\*`,
  without_allergenes: () => `Du bekommst absofort alle updates \*ohne\* Allergie & Inhaltsstoff Angaben.`,
  code: () => `https://github.com/PhilPinsdorf/FhAachenMensaBot`,
  support_me: () => `Dir gefällt der Bot? Dann freue ich mich über einen kleinen Kaffee! ☕\n\nhttps://ko-fi.com/philpin\n\nVielen Dank für deine Unterstützung!`,
  version: (version: string) => `Aktuelle Version: \*${version}\*\n\nWas sich geändert hat:\nhttps://github.com/PhilPinsdorf/FhAachenMensaBot/releases/tag/v${version}`,
  development_version: () => `Aktuelle Version: \*Entwicklungsversion\*`,
  issue: () =>  `Report your bug by creating a new Issue here:\nhttps://github.com/PhilPinsdorf/FhAachenMensaBot/issues/new\n\nAlternatively you can write @philpinsdorf on Telegram.`,
  time_no_args: () => `Um deine Zeit der Nachicht zu ändern gebe bitte den Command \*\'/time hh\\:mm\'\* ein. \nHierbei ist die Zeit wievolgt anzugeben: \n08:13, 15:42, 11:18 etc. \n\n\*Bitte bechachte\*, dass die neuen Gerichte um 3:00 morgens eingelesen werden. Anfragen davor führen dazu, dass du das Menü von gestern geschickt bekommst.`,
  time_wrong_format: () => `Die Uhrzeit wurde nicht richtig eingegeben! \nBitte gebe die Uhrzeit wie folgt ein: \n\*\'/time hh:mm\'\*\n\n\*Beispiel:\* '/time 08:45'`,
  time: (time) => `Du erhältst ab sofort Updates um \*${time}\*!`,
  canteen: (canteen_name) => `Du erhältst ab sofort tägliche Updates von der \*${canteen_name}\*.`,
}