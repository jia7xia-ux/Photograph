-- DUDU7 initial data. Safe to run more than once.
-- Contains no customer data.

insert into public.slot_definitions (slot, display_order, is_active) values
  ('10:30', 1, true),
  ('14:00', 2, true),
  ('16:00', 3, true)
on conflict (slot) do nothing;

insert into public.photo_categories (slug, label, display_order) values
  ('graduation', 'Graduation', 1),
  ('lifestyle', 'Lifestyle', 2),
  ('portrait', 'Portrait', 3)
on conflict (slug) do nothing;

insert into public.pricing_config (config_key, config_value) values
  ('base_hourly_rate', 50),
  ('minimum_duration', 1.5),
  ('maximum_duration', 6),
  ('duration_step', 0.5),
  ('people_surcharge_1', 0),
  ('people_surcharge_2', 10),
  ('people_surcharge_3', 20),
  ('people_surcharge_4', 30),
  ('indoor_surcharge', 0),
  ('outdoor_surcharge', 10),
  ('deposit_amount', 30)
on conflict (config_key) do nothing;

insert into public.props (slug, name, name_zh, price, is_active, display_order) values
  ('teddy-bear', 'Teddy Bear', '小熊', 3, true, 1),
  ('small-lion', 'Small Lion', '小狮子', 3, true, 2),
  ('balloons', 'Balloons', '气球 + 彩带', 3, true, 3),
  ('bouquet', 'Bouquet', '花束', 3, true, 4),
  ('sash', 'Sash', '绶带', 3, true, 5),
  ('graduation-gown', 'Graduation Gown', '毕业袍', 12, true, 6)
on conflict (slug) do nothing;

-- Contact details, equipment and booking notes provided by DUDU7.
-- Multi-line texts: one line = one bullet on the site.
-- Other texts are left empty (fill in from /admin/settings); empty sections are hidden.
insert into public.site_settings (key, value) values
  ('whatsapp_number', to_jsonb('6591973025'::text)),
  ('xiaohongshu_id', to_jsonb('572557096'::text)),
  ('equipment_description', to_jsonb(E'富士 XT50 XF1650，XC35\n大疆 Pocket 3\niPhone 15 Pro\n佳能 600D 18-135\n神牛 it30 Pro 闪光灯\n也可以用你自己的设备～'::text)),
  ('booking_rules', to_jsonb(E'至少提前一天预约\n定金 $30，因自身原因爽约定金不退\n恶劣天气提前 6h 免费改期\n底片全送，不包修图和妆造\n拍摄中随时沟通，确保你满意\n表现力较强的宝，建议 1.5h 就够了'::text)),
  ('ntu_benefit', to_jsonb(''::text)),
  ('nus_benefit', to_jsonb(''::text)),
  ('props_description', to_jsonb(''::text)),
  ('about_content', to_jsonb(''::text)),
  ('contact_information', to_jsonb(''::text))
on conflict (key) do nothing;
