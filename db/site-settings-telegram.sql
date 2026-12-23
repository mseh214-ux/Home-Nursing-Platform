-- وجهة تنبيهات تيليجرام: شات الإدارة محفوظ في alert_config، وبيتقرأ في send_booking_alert
create or replace function public.admin_settings_get()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  return jsonb_build_object(
    'booking', jsonb_build_object(
      'work_days', public.setting_text('booking_work_days', '0,1,2,3,4,5,6'),
      'open', public.setting_text('booking_open', '09:00'),
      'close', public.setting_text('booking_close', '22:00'),
      'capacity', public.setting_num('booking_capacity', 0),
      'horizon_days', public.setting_num('booking_horizon_days', 30),
      'auto_confirm', public.setting_bool('booking_auto_confirm', false),
      'cancel_window_hours', public.setting_num('booking_cancel_window_hours', 0)
    ),
    'notifications', jsonb_build_object(
      'new_booking', public.setting_bool('notify_new_booking', true),
      'new_complaint', public.setting_bool('notify_new_complaint', true),
      'new_review', public.setting_bool('notify_new_review', true),
      'telegram_chat_id', (select chat_id from public.alert_config limit 1),
      'telegram_ready', exists (
        select 1 from vault.decrypted_secrets where name = 'medcare_telegram_bot_token')
    ),
    'access', jsonb_build_object(
      'auto_approve_reviews', public.setting_bool('reviews_auto_approve', true),
      'admins', coalesce((
        select jsonb_agg(jsonb_build_object('email', u.email, 'user_id', a.user_id) order by u.email)
          from public.admins a
          join auth.users u on u.id = a.user_id), '[]'::jsonb)
    ),
    'general', jsonb_build_object(
      'phone', public.setting_text('contact_phone', '+201021323348'),
      'whatsapp', public.setting_text('contact_whatsapp', '201021323348'),
      'email', public.setting_text('contact_email', 'medcare048@gmail.com'),
      'facebook', public.setting_text('social_facebook', ''),
      'instagram', public.setting_text('social_instagram', ''),
      'tiktok', public.setting_text('social_tiktok', ''),
      'maintenance_on', public.setting_bool('maintenance_on', false),
      'maintenance_message', public.setting_text('maintenance_message',
        'الموقع بيتحدّث دلوقتي، وهنرجع نستقبل الحجوزات في أقرب وقت. لو محتاج مساعدة فورًا كلمنا.')
    ),
    'updated_at', (select max(updated_at) from public.site_settings)
  );
end;
$$;

create or replace function public.admin_settings_save(p jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_days text;
  v_open text;
  v_close text;
  v_n int;
  v_text text;
begin
  if not public.is_admin() then
    raise exception 'not-admin';
  end if;

  if p ? 'booking' then
    if p->'booking' ? 'work_days' then
      select string_agg(distinct d::text, ',' order by d::text) into v_days
        from jsonb_array_elements_text(p->'booking'->'work_days') as d
       where d ~ '^[0-6]$';
      if coalesce(v_days, '') = '' then
        raise exception 'bad-work-days';
      end if;
      perform public.admin_setting_put('booking_work_days', v_days);
    end if;

    if p->'booking' ? 'open' then
      v_open := coalesce(p->'booking'->>'open', '');
      if v_open !~ '^\d{2}:\d{2}$' then raise exception 'bad-open'; end if;
      perform public.admin_setting_put('booking_open', v_open);
    end if;

    if p->'booking' ? 'close' then
      v_close := coalesce(p->'booking'->>'close', '');
      if v_close !~ '^\d{2}:\d{2}$' then raise exception 'bad-close'; end if;
      perform public.admin_setting_put('booking_close', v_close);
    end if;

    if (select public.setting_text('booking_open', '09:00')::time)
       >= (select public.setting_text('booking_close', '22:00')::time) then
      raise exception 'bad-hours';
    end if;

    if p->'booking' ? 'capacity' then
      v_n := greatest(0, least(500, coalesce((p->'booking'->>'capacity')::numeric, 0)))::int;
      perform public.admin_setting_put('booking_capacity', v_n::text);
    end if;

    if p->'booking' ? 'horizon_days' then
      v_n := greatest(1, least(365, coalesce((p->'booking'->>'horizon_days')::numeric, 30)))::int;
      perform public.admin_setting_put('booking_horizon_days', v_n::text);
    end if;

    if p->'booking' ? 'cancel_window_hours' then
      v_n := greatest(0, least(168, coalesce((p->'booking'->>'cancel_window_hours')::numeric, 0)))::int;
      perform public.admin_setting_put('booking_cancel_window_hours', v_n::text);
    end if;

    if p->'booking' ? 'auto_confirm' then
      perform public.admin_setting_put('booking_auto_confirm',
        case when (p->'booking'->>'auto_confirm')::boolean then '1' else '0' end);
    end if;
  end if;

  if p ? 'notifications' then
    if p->'notifications' ? 'new_booking' then
      perform public.admin_setting_put('notify_new_booking',
        case when (p->'notifications'->>'new_booking')::boolean then '1' else '0' end);
    end if;
    if p->'notifications' ? 'new_complaint' then
      perform public.admin_setting_put('notify_new_complaint',
        case when (p->'notifications'->>'new_complaint')::boolean then '1' else '0' end);
    end if;
    if p->'notifications' ? 'new_review' then
      perform public.admin_setting_put('notify_new_review',
        case when (p->'notifications'->>'new_review')::boolean then '1' else '0' end);
    end if;
    if p->'notifications' ? 'telegram_chat_id' then
      update public.alert_config
         set chat_id = nullif(btrim(coalesce(p->'notifications'->>'telegram_chat_id', '')), '')
       where true;
    end if;
  end if;

  if p ? 'access' and p->'access' ? 'auto_approve_reviews' then
    perform public.admin_setting_put('reviews_auto_approve',
      case when (p->'access'->>'auto_approve_reviews')::boolean then '1' else '0' end);
  end if;

  if p ? 'general' then
    if p->'general' ? 'phone' then
      v_text := btrim(coalesce(p->'general'->>'phone', ''));
      if v_text <> '' and v_text !~ '^\+?[0-9][0-9 \-()]{6,19}$' then raise exception 'bad-phone'; end if;
      perform public.admin_setting_put('contact_phone', left(v_text, 20));
    end if;

    if p->'general' ? 'whatsapp' then
      v_text := regexp_replace(coalesce(p->'general'->>'whatsapp', ''), '[^0-9]', '', 'g');
      if v_text <> '' and length(v_text) < 8 then raise exception 'bad-whatsapp'; end if;
      perform public.admin_setting_put('contact_whatsapp', left(v_text, 15));
    end if;

    if p->'general' ? 'email' then
      v_text := btrim(coalesce(p->'general'->>'email', ''));
      if v_text <> '' and v_text !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad-email'; end if;
      perform public.admin_setting_put('contact_email', left(v_text, 120));
    end if;

    if p->'general' ? 'facebook' then
      v_text := btrim(coalesce(p->'general'->>'facebook', ''));
      if v_text <> '' and v_text !~* '^https?://' then raise exception 'bad-facebook'; end if;
      perform public.admin_setting_put('social_facebook', left(v_text, 200));
    end if;

    if p->'general' ? 'instagram' then
      v_text := btrim(coalesce(p->'general'->>'instagram', ''));
      if v_text <> '' and v_text !~* '^https?://' then raise exception 'bad-instagram'; end if;
      perform public.admin_setting_put('social_instagram', left(v_text, 200));
    end if;

    if p->'general' ? 'tiktok' then
      v_text := btrim(coalesce(p->'general'->>'tiktok', ''));
      if v_text <> '' and v_text !~* '^https?://' then raise exception 'bad-tiktok'; end if;
      perform public.admin_setting_put('social_tiktok', left(v_text, 200));
    end if;

    if p->'general' ? 'maintenance_message' then
      perform public.admin_setting_put('maintenance_message',
        left(btrim(coalesce(p->'general'->>'maintenance_message', '')), 400));
    end if;

    if p->'general' ? 'maintenance_on' then
      perform public.admin_setting_put('maintenance_on',
        case when (p->'general'->>'maintenance_on')::boolean then '1' else '0' end);
    end if;
  end if;

  return public.admin_settings_get();
end;
$$;
