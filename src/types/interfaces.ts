export interface ICanteen { 
    name: string; 
    website_id: number | null; // "msp_mensa" on the website
    canteen_id: number;
} 

export interface IMeal { 
    description: string; 
    category: string; 
    price: string;
    notes: string[];
} 

export interface IMenu {
    meals?: IMeal[];
    sides?: string;
    sides_notes?: string[];
    vegetables?: string;
    vegetables_notes?: string[];
    open?: boolean;
    failed?: boolean;
}

export interface IUser {
  chat_id: number;
  name: string;
  joined: Date; 
  canteen_id: number;
  time: string;
  allergens: boolean;
  admin: boolean;
  last_received?: string; // YYYY-MM-DD of the last menu requested with /today
  failed_deliveries?: number; // Messages in a row that could not be delivered
}

export interface ILegend {
    [key: string]: string;
}
