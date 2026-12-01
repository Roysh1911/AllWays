-- How each of us sees the other: a nickname, an emoji and a verb form.
-- Stored on the viewer's own row ("what I call my partner"). The partner's app
-- reads it to write the push text in the viewer's words, e.g. "🥑 אבוקדו חושב עלייך".
alter table public.profiles
  add column partner_nickname text check (char_length(partner_nickname) between 1 and 30),
  add column partner_emoji    text check (char_length(partner_emoji) between 1 and 16),
  add column partner_gender   text check (partner_gender in ('m', 'f'));

grant update (partner_nickname, partner_emoji, partner_gender) on public.profiles to authenticated;
