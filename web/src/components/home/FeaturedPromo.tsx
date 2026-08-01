import { fetchFeaturedListings } from "@/lib/listings";
import { FeaturedPromoPopup } from "@/components/home/FeaturedPromoPopup";

/**
 * Homepage promo popup for paid (featured) listings — this is what the Premium /
 * Complete packages actually buy. Renders nothing when no listing is featured, so
 * the popup can never appear empty.
 */
export async function FeaturedPromo() {
  const cars = await fetchFeaturedListings(5);
  if (cars.length === 0) return null;
  return <FeaturedPromoPopup cars={cars} />;
}
