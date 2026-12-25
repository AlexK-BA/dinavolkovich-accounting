/** Public profiles of FINBIZ CENTRUM. Keep in sync with index.html (JSON-LD sameAs) and public/llms.txt. */
export const GOOGLE_PROFILE_URL = "https://www.google.com/maps/place/?q=place_id:ChIJKYMgdf_NHkcRAuOrGPZ9bzA";
export const TELEGRAM_URL = "https://t.me/FinBizC";

/** Phone as shown on the page → tel: link. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, "")}`;
