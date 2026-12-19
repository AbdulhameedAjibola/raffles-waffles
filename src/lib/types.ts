export const KOLOPASS_FEE_NGN = 500;
export const KOLOPASS_DURATION_DAYS = 30;
export const SESSION_COOKIE_NAME = "kolodraw_session";
export const SESSION_DURATION_DAYS = 14;

export const RAFFLE_CATEGORIES = [
  "Phones & Tech",
  "Gaming",
  "Audio & Wearables",
  "Toys & Gifts",
  "Fashion & Sneakers",
  "Home & Lifestyle",
] as const;

export type RaffleCategory = (typeof RAFFLE_CATEGORIES)[number];

export type UserRole = "user" | "host";
export type RaffleStatus = "active" | "closed" | "drawn" | "cancelled";
export type PaymentMethod = "wallet" | "card" | "bank_transfer" | "ussd";
export type TransactionType =
  | "pass_purchase"
  | "wallet_topup"
  | "ticket_purchase"
  | "host_payout";

export const HOST_ID_TYPES = [
  "NIN",
  "BVN",
  "Drivers License",
  "International Passport",
] as const;

export type HostIdType = (typeof HOST_ID_TYPES)[number];
export type HostVerificationStatus = "pending" | "approved" | "rejected";

export interface HostVerification {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  id_type: HostIdType;
  id_number_last4: string;
  pickup_address: string;
  city: string;
  status: HostVerificationStatus;
  verified_at: string | null;
  created_at: string;
}

export type RaffleSort =
  | "ending_soon"
  | "newest"
  | "lowest_fee"
  | "most_entries";

export interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  city: string;
  is_verified_host: number;
  wallet_balance_ngn: number;
  pass_expires_at: string | null;
  created_at: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  city: string;
  is_verified_host: boolean;
  wallet_balance_ngn: number;
  pass_expires_at: string | null;
  has_active_pass: boolean;
  created_at: string;
}

export interface RaffleRow {
  id: string;
  slug: string;
  host_id: string;
  title: string;
  description: string;
  category: string;
  condition: string;
  city: string;
  image_url: string;
  images_json?: string | null;
  retail_value_ngn: number;
  entry_fee_ngn: number;
  max_tickets: number | null;
  starts_at: string;
  ends_at: string;
  status: RaffleStatus;
  created_at: string;
}

export interface DrawResult {
  id: string;
  raffle_id: string;
  winning_ticket_id: string;
  winning_ticket_code: string;
  winner_user_id: string;
  winner_name: string;
  winner_city: string;
  total_tickets: number;
  winning_index: number;
  server_seed: string;
  verification_hash: string;
  drawn_at: string;
}

export interface RaffleSummary extends RaffleRow {
  images: string[];
  host_name: string;
  host_city: string;
  host_verified: boolean;
  tickets_sold: number;
  unique_entrants: number;
  draw_result: DrawResult | null;
}

export interface RecentEntrant {
  user_id: string;
  name: string;
  city: string;
  ticket_count: number;
  latest_ticket_code: string;
  last_entered_at: string;
}

export type TicketSource = PaymentMethod | "kolopass_auto";

export interface Ticket {
  id: string;
  raffle_id: string;
  user_id: string;
  ticket_number: number;
  ticket_code: string;
  amount_paid_ngn: number;
  payment_method: TicketSource;
  created_at: string;
}

export interface RaffleDetail extends RaffleSummary {
  recent_entrants: RecentEntrant[];
  user_tickets: Ticket[];
}

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  amount_ngn: number;
  payment_method: PaymentMethod;
  reference: string;
  description: string;
  raffle_id: string | null;
  created_at: string;
}

export interface UserTicketWithRaffle extends Ticket {
  raffle_slug: string;
  raffle_title: string;
  raffle_image_url: string;
  raffle_status: RaffleStatus;
  raffle_ends_at: string;
  raffle_entry_fee_ngn: number;
  is_winner: boolean;
}

export interface WinnerLedgerItem {
  draw: DrawResult;
  raffle: {
    id: string;
    slug: string;
    title: string;
    category: string;
    city: string;
    image_url: string;
    retail_value_ngn: number;
    entry_fee_ngn: number;
    host_name: string;
    host_verified: boolean;
  };
}

export interface UserDashboardData {
  user: PublicUser;
  tickets: UserTicketWithRaffle[];
  hosted_raffles: RaffleSummary[];
  wins: WinnerLedgerItem[];
  transactions: Transaction[];
}
