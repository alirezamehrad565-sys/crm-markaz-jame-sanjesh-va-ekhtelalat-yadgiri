-- 0165 — سویپ همزه بالانویس در ردیف‌های seed شده (حکم کارفرما: هیچ جای سایت همزه بالانویس نباشد)
-- REPLACE صورت پیش‌ساخته U+06C0 و ترکیب ه+U+0654 را با ه ساده جایگزین می‌کند؛ تکرارپذیر است.
-- نویسه‌ها با char() ساخته شده‌اند تا این فایل نیز عاری از همزه لفظی باشد.

-- case_event_types
UPDATE case_event_types SET key = REPLACE(REPLACE(key, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE case_event_types SET title = REPLACE(REPLACE(title, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE case_event_types SET category = REPLACE(REPLACE(category, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE case_event_types SET icon = REPLACE(REPLACE(icon, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE case_event_types SET fields = REPLACE(REPLACE(fields, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE case_event_types SET bands = REPLACE(REPLACE(bands, char(1728), char(1607)), char(1607,1620), char(1607));

-- case_events
UPDATE case_events SET status = REPLACE(REPLACE(status, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE case_events SET payload = REPLACE(REPLACE(payload, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE case_events SET analysis = REPLACE(REPLACE(analysis, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE case_events SET summary = REPLACE(REPLACE(summary, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE case_events SET fill_token = REPLACE(REPLACE(fill_token, char(1728), char(1607)), char(1607,1620), char(1607));

-- tags
UPDATE tags SET name = REPLACE(REPLACE(name, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE tags SET category = REPLACE(REPLACE(category, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE tags SET color = REPLACE(REPLACE(color, char(1728), char(1607)), char(1607,1620), char(1607));

-- exercises
UPDATE exercises SET title = REPLACE(REPLACE(title, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE exercises SET description = REPLACE(REPLACE(description, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE exercises SET format = REPLACE(REPLACE(format, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE exercises SET file_name = REPLACE(REPLACE(file_name, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE exercises SET file_mime = REPLACE(REPLACE(file_mime, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE exercises SET file_key = REPLACE(REPLACE(file_key, char(1728), char(1607)), char(1607,1620), char(1607));

-- ot_skills
UPDATE ot_skills SET domain = REPLACE(REPLACE(domain, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE ot_skills SET title = REPLACE(REPLACE(title, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE ot_skills SET criterion = REPLACE(REPLACE(criterion, char(1728), char(1607)), char(1607,1620), char(1607));

-- exercise_focus_links
UPDATE exercise_focus_links SET focus_key = REPLACE(REPLACE(focus_key, char(1728), char(1607)), char(1607,1620), char(1607));

-- game_metrics
UPDATE game_metrics SET title_fa = REPLACE(REPLACE(title_fa, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE game_metrics SET unit = REPLACE(REPLACE(unit, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE game_metrics SET source = REPLACE(REPLACE(source, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE game_metrics SET formula = REPLACE(REPLACE(formula, char(1728), char(1607)), char(1607,1620), char(1607));

-- game_goals
UPDATE game_goals SET title_fa = REPLACE(REPLACE(title_fa, char(1728), char(1607)), char(1607,1620), char(1607));

-- pathway_templates
UPDATE pathway_templates SET key = REPLACE(REPLACE(key, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE pathway_templates SET title = REPLACE(REPLACE(title, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE pathway_templates SET description = REPLACE(REPLACE(description, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE pathway_templates SET protocol = REPLACE(REPLACE(protocol, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE pathway_templates SET target_key = REPLACE(REPLACE(target_key, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE pathway_templates SET steps = REPLACE(REPLACE(steps, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE pathway_templates SET sessions_json = REPLACE(REPLACE(sessions_json, char(1728), char(1607)), char(1607,1620), char(1607));

-- intervention_versions
UPDATE intervention_versions SET title = REPLACE(REPLACE(title, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_versions SET sections_json = REPLACE(REPLACE(sections_json, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_versions SET references_json = REPLACE(REPLACE(references_json, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_versions SET skill_keys_json = REPLACE(REPLACE(skill_keys_json, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_versions SET published_by = REPLACE(REPLACE(published_by, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_versions SET reviewed_by = REPLACE(REPLACE(reviewed_by, char(1728), char(1607)), char(1607,1620), char(1607));

-- intervention_entries
UPDATE intervention_entries SET key = REPLACE(REPLACE(key, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_entries SET title = REPLACE(REPLACE(title, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_entries SET target_key = REPLACE(REPLACE(target_key, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_entries SET sections_json = REPLACE(REPLACE(sections_json, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_entries SET references_json = REPLACE(REPLACE(references_json, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_entries SET status = REPLACE(REPLACE(status, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_entries SET review_decision = REPLACE(REPLACE(review_decision, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_entries SET review_note = REPLACE(REPLACE(review_note, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE intervention_entries SET reviewed_by = REPLACE(REPLACE(reviewed_by, char(1728), char(1607)), char(1607,1620), char(1607));

-- game_packages
UPDATE game_packages SET version = REPLACE(REPLACE(version, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE game_packages SET title_fa = REPLACE(REPLACE(title_fa, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE game_packages SET evidence_level = REPLACE(REPLACE(evidence_level, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE game_packages SET dose_json = REPLACE(REPLACE(dose_json, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE game_packages SET status = REPLACE(REPLACE(status, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE game_packages SET body_json = REPLACE(REPLACE(body_json, char(1728), char(1607)), char(1607,1620), char(1607));
UPDATE game_packages SET reviewed_by = REPLACE(REPLACE(reviewed_by, char(1728), char(1607)), char(1607,1620), char(1607));

