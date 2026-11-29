import json, re

seed = json.load(open('/home/z/my-project/download/بیس-اسکیل-روانشناختی-seed.json'))
pillars = seed['pillars']

skills, keys, existing, new, domains = [], [], [], [], 0
for p in pillars:
    for d in p['domains']:
        domains += 1
        for s in d['skills']:
            skills.append(s)
            keys.append(s['key'])
            (existing if s['status'] == 'existing' else new).append(s['key'])

print(f"pillars={len(pillars)} domains={domains} skills={len(skills)} (existing={len(existing)}, new={len(new)})")
assert len(keys) == len(set(keys)), 'DUPLICATE KEYS: ' + str([k for k in keys if keys.count(k) > 1])

# مقایسه با کلیدهای واقعی focus.ts
src = open('/home/z/my-project/src/domain/exercise-bank/focus.ts').read()
code_keys = set(re.findall(r"key: '([a-z_]+)'", src))
missing = [k for k in existing if k not in code_keys]
print('existing keys missing from focus.ts:', missing or 'NONE — all 36 match')

# گیت نگاشت: هر برگ جدید مصرف‌کننده دارد؟ (پروب‌ها + نگاشت هدف‌ها از سند)
probe_map = {
    'ce-probe-read-v1': ['lang_phonology', 'fluency_auto', 'lang_comprehension', 'reading_decode'],
    'ce-probe-write-v1': ['spelling', 'handwriting_tidy', 'fluency_auto'],
    'ce-probe-calc-v1': ['calc_facts', 'number_sense', 'word_problems'],
    'ce-rehab-cog-v1': ['attention_sustained', 'memory_working', 'ef_flexibility', 'speed_processing'],
    'ce-rehab-motor-v1': ['perception_visomotor', 'spatial_relations'],
    'ce-rehab-adl-v1': ['ef_planning', 'ef_org_materials', 'ef_initiation'],
}
target_map = {
    'dyslexia': ['lang_phonology', 'lang_ran', 'reading_decode', 'reading_multisyllable', 'fluency_auto', 'lang_comprehension'],
    'dysgraphia': ['handwriting_tidy', 'spelling', 'written_expr', 'perception_visomotor'],
    'dyscalculia': ['number_sense', 'calc_facts', 'word_problems', 'spatial_relations', 'math_calm'],
    'adhd': ['attention_sustained', 'attention_selective', 'ef_inhibition', 'ef_time', 'ef_initiation'],
    'speech_language': ['lang_phonology', 'lang_expression', 'lang_comprehension', 'memory_auditory'],
    'anxiety': ['test_calm', 'ef_emotion', 'academic_selfesteem'],
    'motor_coordination': ['perception_visomotor', 'handwriting_tidy', 'spatial_relations'],
    'odd': ['ef_inhibition', 'ef_emotion', 'frustration_tolerance'],
    'slow_learner': ['fluency_auto', 'memory_longterm', 'study_review', 'ef_planning'],
    'working_memory': ['memory_working', 'memory_sequence', 'memory_shortterm'],
    'opportunity_gap': ['study_review', 'fluency_auto', 'calc_facts', 'reading_decode'],
    'demotivation': ['motivation_learning', 'academic_selfesteem', 'effort_belief'],
    'test_anxiety': ['test_calm', 'test_taking', 'study_review', 'academic_selfesteem'],
    'study_habits': ['study_review', 'ef_org_materials', 'ef_planning', 'ef_time'],
    'transition': ['ef_flexibility', 'ef_planning', 'academic_selfesteem'],
    'family_stress': ['ef_emotion', 'frustration_tolerance', 'help_seeking'],
    'single_subject': ['study_review', 'calc_facts', 'spelling', 'reading_decode'],
    'rehab_cognitive': ['attention_sustained', 'memory_working', 'ef_flexibility', 'speed_processing'],
    'rehab_motor': ['perception_visomotor', 'spatial_relations', 'spatial_maze'],
    'rehab_adl': ['ef_planning', 'ef_org_materials', 'ef_initiation', 'ef_time'],
    'rehab_family': ['ef_emotion', 'frustration_tolerance', 'help_seeking'],
}
keyset = set(keys)
bad = [(m, k) for m, lst in {**probe_map, **target_map}.items() for k in lst if k not in keyset]
print('mapping keys not in tree:', bad or 'NONE — all mappings valid')

consumed = set(k for lst in {**probe_map, **target_map}.values() for k in lst)
unconsumed = [k for k in new if k not in consumed]
print('new skills without consumer:', unconsumed or 'NONE — every new skill is mapped')
