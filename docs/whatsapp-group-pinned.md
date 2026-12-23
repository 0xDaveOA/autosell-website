# AutoSell Ghana — WhatsApp group messages

Copy-paste content for the AutoSell Ghana WhatsApp group.

WhatsApp doesn't do bold with markdown — it uses `*asterisks*`. The blocks below are written the way they should actually be pasted, so send them exactly as-is.

---

## 1. Pinned message

Paste this, then long-press it → **Pin**. Keep it as the single pinned message so newcomers always see it first.

```
*🚗 WELCOME TO AUTOSELL GHANA*

Ghana's marketplace for buying, selling and renting cars — plus flights and hotels, all in one place.

*BUYING A CAR?*
Browse every listing here: https://autosellgh.com/cars
Every listing is reviewed by our team before it goes live. Message us and we'll connect you with the seller.

*SELLING YOUR CAR?*
Listing is *free*. Takes a few minutes from your phone:
https://autosellgh.com/sell
✅ Free to list
✅ We promote it on our Facebook page
✅ Buyers reach you through WhatsApp
✅ No commission when you sell

*NEED A CAR FOR A FEW DAYS?*
Daily rentals and long-term leases, with a driver or self-drive:
https://autosellgh.com/rentals

*RUN A RENTAL BUSINESS?*
List your fleet free for your first 3 months.
After that, 10% commission only on bookings AutoSell brings you — your own bookings stay 100% yours:
https://autosellgh.com/rent-with-us

*TRAVELLING?*
Flights: https://autosellgh.com/flights
Hotels: https://autosellgh.com/hotels

*BEFORE YOU PAY FOR ANY CAR*
• Check the chassis number matches the documents
• Ask for service history
• Get an independent inspection — never skip this
• Never send money before you've seen the car

*GROUP RULES*
1. Cars, rentals and travel only
2. No spam, no unrelated adverts
3. Be respectful — buyers and sellers are both welcome here
4. Post your car through the website so it gets reviewed and promoted properly
5. Deal at your own discretion — always inspect before paying

*NEED HELP?*
Message us directly: https://wa.me/233505677556

AutoSell Ltd · Accra, Ghana 🇬🇭
autosellgh.com
```

---

## 2. Welcome message for new joiners

Short version to send when someone new joins (or to keep as a saved reply).

```
Welcome to AutoSell Ghana! 🚗

Browse cars: https://autosellgh.com/cars
List yours free: https://autosellgh.com/sell

Every listing is reviewed before it goes live. Check the pinned message for how everything works, and message us any time if you need help finding a specific car.
```

---

## 3. Notes for whoever runs the group

**Keep it useful, not noisy.** A group that only posts adverts gets muted. A reasonable rhythm:

| When | What |
|---|---|
| 2–3× per week | New arrivals — a photo, the price, the location, the link |
| Weekly | Roundup of the week's newest cars (the Monday cron emails you this text ready to paste) |
| Occasionally | A buyer-safety tip, or a "just sold" post |
| Never | The same car posted repeatedly |

**Re-pin after big changes.** WhatsApp only keeps one pinned message; update this one rather than pinning a second.

**Claims to avoid.** Stick to what's in the pinned message above. Don't add numbers we can't back up — see the claims table in [marketing-playbook.md](marketing-playbook.md) for what's off-limits and why.

**Setup:** once the group exists, put the invite link in Vercel as `NEXT_PUBLIC_WHATSAPP_GROUP_URL` (Production) and redeploy. Sellers then see a "Join the group" button after submitting a listing, after paying, and after a rental fleet signup. The button stays hidden until that variable is set.
