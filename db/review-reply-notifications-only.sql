-- Production migration. Preserve all reviews and their published replies.
-- The separate reviews_reply_push trigger stays enabled for subscribed writers.
drop trigger if exists reviews_new_push on public.reviews;
