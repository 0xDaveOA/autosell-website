-- Featured (promoted) placement for car listings.
-- Paid Premium / Complete packages are what the pricing table sells as
-- "Featured homepage placement"; this column is what actually delivers it —
-- public queries order by `featured desc, created_at desc`.
-- Admin can also flip it by hand for sellers who paid by MoMo / cash.
-- Featured has no expiry: it stays on until someone switches it off.
--
-- The backfill at the bottom is what promotes customers who ALREADY paid
-- before this column existed (including today's Premium purchase).
--
-- Run once in the Supabase SQL Editor, after supabase-paystack-columns.sql.

alter table public.car_submissions
  add column if not exists featured boolean not null default false;

comment on column public.car_submissions.featured is
  'Promoted-to-top placement: listing sorts ahead of all non-featured cars on the homepage and /cars and shows a "Featured" badge. Set automatically when a premium/complete package is paid via Paystack, or manually by admin. No expiry.';

-- Matches the public sort order (featured desc, created_at desc).
create index if not exists idx_car_submissions_featured_created
  on public.car_submissions (featured desc, created_at desc);

-- Backfill: anyone who already paid for Premium/Complete gets featured now.
update public.car_submissions
set featured = true
where package_type in ('premium', 'complete')
  and paystack_payment_status = 'paid';
