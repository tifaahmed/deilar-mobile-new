/**
 * Response shapes of the lean `/api/v1/mobile/*` endpoints
 * (ibusiness_medical: app/Http/Controllers/Api/V1/Mobile).
 * Each shape is exactly what one screen draws — nothing is fetched "just in case".
 */

export interface Paged<T> {
  data: T[];
  has_more: boolean;
}

export interface Place {
  governorate: string | null;
  city: string | null;
  address: string | null;
  /** The free-text neighbourhood the admin typed on the branch. Absent on an older backend. */
  area?: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  whatsapp: string | null;
}

export interface FacilityType {
  id: number;
  name: string;
  slug: string;
  count: number;
  /** Branches with a place on the map; absent on a backend older than this field. */
  branches_count?: number;
}

export interface Named {
  id: number;
  name: string;
}

/** A facility as a list card shows it, led by its nearest/relevant branch. */
export interface FacilityCard {
  id: number;
  slug: string;
  name: string;
  logo: string;
  discount: number | null;
  type: Named | null;
  distance_km: number | null;
  branch: Place | null;
  /** Set when opened from a map pin: the branch to scroll to and highlight. */
  focus_branch_id?: number;
  /** Times the page was opened (list cards); absent on an older backend. */
  visits?: number;
}

export interface BranchRow extends Place {
  id: number;
  name: string | null;
  distance_km: number | null;
  /** Only present for a branch with no coordinates. */
  maps_url: string | null;
}

export interface BranchPage {
  branches: BranchRow[];
  has_more: boolean;
}

export interface FacilityDetail extends BranchPage {
  id: number;
  /** How many times the page was opened (backend counter); absent on an older backend. */
  visits?: number;
  slug: string;
  name: string;
  description: string;
  logo: string;
  image: string;
  discount: number | null;
  type: Named | null;
  tags: { name: string; color: string | null }[];
}

export interface StoreCard {
  id: number;
  slug: string;
  title: string;
  logo: string;
  offer_from: number | null;
  offer_to: number | null;
  categories: Named[];
  products_count: number;
  branches_count: number;
  /** Sold online only; the API may leave it out, then no branch at all means the same. */
  online_only?: boolean;
  distance_km: number | null;
  branch: Place | null;
  /** Times the page was opened (list cards); absent on an older backend. */
  visits?: number;
}

/** The popup of one pin on the stores map. */
export interface StorePin {
  id: number;
  slug: string;
  title: string;
  logo: string;
  offer_from: number | null;
  offer_to: number | null;
  categories: Named[];
  products_count: number;
  branch: { id?: number; name?: string | null; address: string | null; area: string | null; governorate: string | null; city: string | null; lat: number | null; lng: number | null; phone: string | null; whatsapp: string | null; distance_km?: number | null };
}

export interface StoreDetail extends BranchPage {
  id: number;
  /** How many times the page was opened (backend counter); absent on an older backend. */
  visits?: number;
  slug: string;
  title: string;
  short_description: string | null;
  description: string;
  logo: string;
  cover: string | null;
  gallery: string[];
  /** Videos from the gallery (mp4 and the like). Absent on a backend older than this field. */
  videos?: string[];
  offer_from: number | null;
  offer_to: number | null;
  online_only: boolean;
  categories: Named[];
  websites: string[];
  social_links: { platform: string; url: string }[];
  coupons: { code: string; title: string | null }[];
  ships: boolean;
  ships_everywhere: boolean;
  /** What shipping costs, from the backend (null price/free_threshold = not set, 0 = free); `rates` are the governorates that differ. */
  shipping?: {
    price: number | null;
    free_threshold: number | null;
    rates: { governorate_id: number; name: string; price: number | null; free_threshold: number | null }[];
  } | null;
  youtube_link: string | null;
  app_store_url: string | null;
  google_play_url: string | null;
}

export interface ProductCard {
  id: number;
  slug: string;
  name: string;
  subtitle: string | null;
  price: number | null;
  old_price: number | null;
  discount: number | null;
  image: string;
  type: Named | null;
  store: { id: number; slug: string; title: string } | null;
  purchasable: boolean;
  /** The admin allowed the wallet to pay for it (delivery is never paid from the wallet). */
  wallet_payable?: boolean;
  /** The admin allowed a loyalty-points discount on it. */
  points_payable?: boolean;
  /** Most loyalty points it may take in one order; null = no limit. */
  points_max?: number | null;
}

export interface ProductDetail extends ProductCard {
  description: string;
  gallery: string[];
}

/** A pin on the map: position, label and the place's picture (the popup's other details are fetched on tap). */
export interface MapPin {
  id: number;
  lat: number;
  lng: number;
  name: string;
  /** From the phone's position, km; null when the app sent none. */
  distance_km?: number | null;
  governorate?: string | null;
  city?: string | null;
  /** The place's picture; absent on a backend older than this field. */
  logo?: string | null;
  /** Facility pins: its kind and discount percent. */
  type_name?: string | null;
  discount?: number | null;
  /** Store pins: its categories and offer range. */
  category_names?: string[];
  offer_from?: number | null;
  offer_to?: number | null;
}
