INSERT OR IGNORE INTO case_event_types (id, key, title, description, category, icon, family_fillable, fields, bands, tags, audience, active, created_by, subscales, is_system, tool_source, tool_norm)
VALUES (
  'bbbbbbbb-8170-4000-8000-000000000001',
  'ce-odd-criteria-v2',
  'چک‌لیست کوتاه نافرمانی — مکمل SNAP',
  'سه جمله تکمیلی درباره تأثیر رفتار، طول دوره و تفکیک از بی‌قراری — فرم کوتاه مکملِ چک‌لیست توجه و بی‌قراری (SNAP) است؛ وقتی همان نفر به‌تازگی فرم والد SNAP را پر کرده باشد، هشت نشانهٔ مقابله‌گری از همان SNAP شمرده می‌شود و آیتم‌های مشترک یک‌بار حساب می‌شوند. این فرم جایگزین چک‌لیست کامل لجبازی و نافرمانی نیست.',
  'checklist',
  '🧭',
  1,
  '[{"key":"oB1","label":"این الگوی رفتاری، دوستی/مدرسه/خانه را واقعاً درگیر مشکل کرده","type":"scale","scaleMax":2,"scaleLabels":["آشکار نیست","کم و گاهی","آشکار و مکرر"],"required":true,"subscaleId":"critb"},{"key":"oC1","label":"این الگو دست‌کم ۶ ماه است که ادامه دارد","type":"scale","scaleMax":2,"scaleLabels":["آشکار نیست","کم و گاهی","آشکار و مکرر"],"required":true,"subscaleId":"critc"},{"key":"oD1","label":"بی‌قراری و کم‌توجهی به‌تنهایی این رفتارها را توضیح نمی‌دهد","type":"scale","scaleMax":2,"scaleLabels":["آشکار نیست","کم و گاهی","آشکار و مکرر"],"required":true,"subscaleId":"critd"}]',
  NULL,
  '["aaaaaaaa-0000-4000-8000-00000000000a"]',
  'both',
  1,
  'seed-0170',
  '[{"id":"critb","name":"تأثیر بر زندگی روزمره","excludeFromTotal":true,"bands":null},{"id":"critc","name":"طول ≥ ۶ ماه","excludeFromTotal":true,"bands":null},{"id":"critd","name":"تفکیک از بی‌قراری تکانشی","excludeFromTotal":true,"bands":null}]',
  1,
  'ملاک‌های ODD (F91.3) — فرم کوتاه مکمل SNAP: شمارش هشت نشانه A از SNAP والدِ همان پرکننده (نمره ≥۲) در بازه ۶۰ روز، بدون نُرم رسمی؛ فقط سه ملاک B/C/D این‌جا گرفته می‌شود',
  'کالیبراسیون داخلی'
);
