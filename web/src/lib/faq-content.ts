/**
 * Single source for the /faq page and its FAQPage JSON-LD, so the structured
 * data always matches the visible questions and answers.
 *
 * Copy rules: no stats, reviews or "verified" claims; no prices are stated
 * here on purpose (fees are described on the homepage pricing section and in
 * the Terms). Rental partner terms mirror the wording already live on /rentals.
 */
export type FaqItem = { q: string; a: string };
export type FaqSection = { id: string; title: string; items: FaqItem[] };

export const FAQ_SECTIONS: FaqSection[] = [
  {
    id: "buying",
    title: "Buying a car",
    items: [
      {
        q: "How do I buy a car on AutoSell Ghana?",
        a: "Browse the cars on the Browse Cars page and open any listing to see its details and photos. When you find one you like, tap WhatsApp Us on the listing and the AutoSell team will help you with the next steps, including arranging a viewing.",
      },
      {
        q: "How do I contact the seller of a car?",
        a: "You contact AutoSell first. Every enquiry goes to the AutoSell team on WhatsApp, and we connect you with the seller. Sellers' contact details are not shown on listings.",
      },
      {
        q: "Are the listings on AutoSell reviewed?",
        a: "Our team reviews every listing before it goes live. Listings are supplied by sellers, so please still inspect the car in person and check the ownership documents before you buy.",
      },
      {
        q: "Can I get a car inspected before buying?",
        a: "Yes. AutoSell offers buyers an optional pre-purchase inspection carried out by a mechanic we work with. Message us on WhatsApp to ask about it. Never pay a deposit for a vehicle you have not seen.",
      },
    ],
  },
  {
    id: "selling",
    title: "Selling a car",
    items: [
      {
        q: "How do I sell my car on AutoSell Ghana?",
        a: "Create an account, then use the Sell Your Car page to add your car details, price and clear photos. Our team reviews your listing before it goes live. Interested buyers message AutoSell, and we connect you with them.",
      },
      {
        q: "Can I list my car for free?",
        a: "Yes, there is a free listing option, and optional paid promotion is available. Current options are shown in the pricing section on the homepage.",
      },
      {
        q: "What happens when a buyer is interested in my car?",
        a: "Buyers message AutoSell on WhatsApp rather than contacting you directly. Our team handles the enquiry and connects you with the buyer.",
      },
      {
        q: "What should I do when my car is sold?",
        a: "Tell us promptly and mark the listing as sold from your dashboard, so buyers don't enquire about a car that is no longer available.",
      },
    ],
  },
  {
    id: "rentals",
    title: "Car rentals",
    items: [
      {
        q: "How do I rent a car through AutoSell Ghana?",
        a: "Browse the Rentals page to see daily rentals and long-term leases from trusted local rental partners. Open a vehicle and tap WhatsApp Us to send your enquiry to the AutoSell team.",
      },
      {
        q: "Who do I contact about a rental?",
        a: "Always contact AutoSell. Every rental enquiry goes to AutoSell on WhatsApp at +233 50 567 7556, and we coordinate with the rental partner for you.",
      },
      {
        q: "How can a rental business list its vehicles on AutoSell?",
        a: "Rental businesses can apply on the Rent With Us page. Joining is free, with no upfront fee. AutoSell takes a 10% commission only on bookings that AutoSell brings to the partner.",
      },
    ],
  },
];

export const FAQ_ALL: FaqItem[] = FAQ_SECTIONS.flatMap((s) => s.items);
