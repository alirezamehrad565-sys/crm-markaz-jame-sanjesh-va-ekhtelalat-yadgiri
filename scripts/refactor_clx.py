import re, io, sys

P = 'public/assets/js/clinical-insights.js'
src = open(P, encoding='utf-8').read()
lines = src.split('\n')  # 0-indexed; line N = lines[N-1]

def sl(a, b, dedent=2):
    out = []
    for ln in lines[a-1:b]:
        if ln.strip() == '':
            out.append('')
        else:
            assert ln.startswith(' ' * dedent), (a, ln[:20])
            out.append(ln[dedent:])
    return out

def find(sub, start):
    for i in range(start-1, len(lines)):
        if sub in lines[i]:
            return i + 1
    raise SystemExit('not found: ' + sub)

# sanity anchors
assert find('export async function renderClinicalTab', 1900) == 1967
assert lines[1966].rstrip().endswith('{')

s_data = sl(1971, 2018)
s_data = [l.replace('      return;', '      return null;') for l in s_data]
s_check = sl(2022, 2030)
s_derive = sl(2049, 2080)
s_glance = sl(2082, 2145)
s_glance = [l.replace('protocolLabelOf(protoCardNode, protocol)', 'protocolLabelOf(c.protoCardNode, protocol)') for l in s_glance]
s_stats = sl(2147, 2245)
s_engine = sl(2251, 2277)
s_interv = sl(2279, 2321)
s_body = sl(2323, 2430)
s_sections = sl(2432, 2467)
s_open = sl(2469, 2485)
s_flow = sl(2489, 2515)
s_toolbar = sl(2517, 2550)

mod = []
mod.append('async function clxLoadData(box, student) {')
mod += s_data
mod.append('  return { insights, paths, anamnesisTypeId, typesById, gates, otProfile, otProgress, skillsMode, events, plan };')
mod.append('}')
mod.append('')
mod.append('function clxChecklistKeys(typesById) {')
mod += s_check
mod.append('  return checklistAllKeys;')
mod.append('}')
mod.append('')
mod.append('function clxOpener(refresh) {')
mod.append('  return async (e) => {')
mod.append('    try {')
mod.append('      const full = (await api.get(`/api/case-events/${e.id}`)).data;')
mod.append('      openCaseEventDetail(full, { onChanged: refresh });')
mod.append('    } catch (err) { toastError(err); }')
mod.append('  };')
mod.append('}')
mod.append('')
mod.append('async function clxDerive(c) {')
mod.append('  const { student, gates, typesById, anamnesisTypeId, canDecide, skillsMode, insights, events, refresh } = c;')
mod += s_derive
mod.append('  Object.assign(c, { hasData, protocol, isRehabCase, phase, SM, gatesList, gateByKey, stageCtx, formulation, connections, wSummary, wechslerEmpty, firstOpenGate, currentKey, hasRanked, stateOf });')
mod.append('}')
mod.append('')
mod.append('function clxGlanceOf(c) {')
mod.append('  const { gateByKey, typesById, events, checklistAllKeys, gates, wSummary, skillsMode, isRehabCase, otProfile, student, paths, protocol, insights, formulation, SM } = c;')
mod += s_glance
mod.append('  return glanceOf;')
mod.append('}')
mod.append('')
mod.append('function clxStatsOf(c) {')
mod.append('  const { gateByKey, events, typesById, gates, checklistAllKeys, wSummary, skillsMode, isRehabCase, otProfile, formulation, paths, protocol } = c;')
mod += s_stats
mod.append('  return statsOf;')
mod.append('}')
mod.append('')
mod.append('async function clxEngineSections(c) {')
mod.append('  const { hasData, insights, student, paths, canDecide, refresh, events, typesById, plan, formulation, gates } = c;')
mod += s_engine
mod.append('  return { synthesis, diffSection, logSection };')
mod.append('}')
mod.append('')
mod.append('function clxInterventionNodes(c) {')
mod.append('  const { skillsMode, protocol, student, paths, canDecide, refresh, insights, hasData, otProfile, otProgress, isRehabCase, events, typesById, phase } = c;')
mod += s_interv
mod.append('  Object.assign(c, { otStage6Home, protoCardNode, pathsSection, tplChangeRow, otCard, otProgressNode });')
mod.append('}')
mod.append('')
mod.append('function clxBodyOf(c) {')
mod.append('  const { gateByKey, SM, anamRows, checklistRows, resultsRows, gates, wSummary, plan, skillsMode, isRehabCase, phase, insights, synthesis, diffSection, logSection, connections, stageCtx, otStage6Home, otCard, otProgressNode, pathsSection, protocol, protoCardNode, tplChangeRow } = c;')
mod += s_body
mod.append('  return bodyOf;')
mod.append('}')
mod.append('')
mod.append('function clxSections(c) {')
mod.append('  const { gatesList, SM, stateOf, glanceOf, bodyOf, statsOf, wechslerEmpty, wSummary, stageCtx, protocol, currentKey } = c;')
mod += s_sections
mod.append('  return sections;')
mod.append('}')
mod.append('')
mod.append('function clxOpenSections(c, sections) {')
mod.append('  const { student, currentKey, protocol, hasRanked, gatesList, firstOpenGate } = c;')
mod += s_open
mod.append('}')
mod.append('')
mod.append('function clxWireFlow(flow, c) {')
mod.append('  const { student } = c;')
mod += s_flow
mod.append('}')
mod.append('')
mod.append('function clxToolbar(c) {')
mod.append('  const { student, insights, protocol, refresh } = c;')
mod += s_toolbar
mod.append('  return toolbar;')
mod.append('}')

load = []
load.append('  async function load() {')
load.append('    const data = await clxLoadData(box, student);')
load.append('    if (!data) return;')
load.append('    const c = { student, box, canDecide, onTherapyLine, ...data };')
load.append('    const refresh = () => { load(); };')
load.append('    c.refresh = refresh;')
load.append('    const checklistAllKeys = clxChecklistKeys(c.typesById);')
load.append('    c.checklistAllKeys = checklistAllKeys;')
load.append('    if (typeof onTherapyLine === \'function\') {')
load.append('      try {')
load.append('        onTherapyLine(therapyLineOf({')
load.append('          events: c.events, typesById: c.typesById, anamnesisTypeId: c.anamnesisTypeId, paths: c.paths,')
load.append('          checklistKeys: checklistAllKeys,')
load.append('          probeTypeKeys: PROBE_AREAS.map((a) => a.typeKey)')
load.append('        }));')
load.append('      } catch {}')
load.append('    }')
load.append('    const openEventDetailOf = clxOpener(refresh);')
load.append('    await clxDerive(c);')
load.append('    c.glanceOf = clxGlanceOf(c);')
load.append('    c.statsOf = clxStatsOf(c);')
load.append('    c.anamRows = eventRowsBlock({ events: c.events, typesById: c.typesById, keys: [ANAMNESIS_KEY, ANAMNESIS_LEGACY_KEY], cap: 1, expandable: false, onOpen: openEventDetailOf });')
load.append('    c.checklistRows = eventRowsBlock({ events: c.events, typesById: c.typesById, keys: checklistAllKeys, cap: 6, expandable: true, onOpen: openEventDetailOf });')
load.append('    c.resultsRows = eventRowsBlock({ events: c.events, typesById: c.typesById, keys: [RESULTS_KEY], cap: 6, expandable: true, onOpen: openEventDetailOf });')
load.append('    Object.assign(c, await clxEngineSections(c));')
load.append('    clxInterventionNodes(c);')
load.append('    c.bodyOf = clxBodyOf(c);')
load.append('    const sections = clxSections(c);')
load.append('    clxOpenSections(c, sections);')
load.append('    const flow = el(\'div\', { class: \'clxacc-flow\' }, ...sections);')
load.append('    clxWireFlow(flow, c);')
load.append('    const toolbar = clxToolbar(c);')
load.append('    box.replaceChildren(el(\'div\', { class: \'clx\' }, toolbar, flow));')
load.append('  }')

head = []
head.append('export async function renderClinicalTab(box, { student, onTherapyLine } = {}) {')
head.append('  const canDecide = canDecideFor(student);')
head.append('')

tail = []
tail.append('')
tail.append('  await load();')
tail.append('}')

new_block = mod + [''] + head + load + tail
out = lines[:1966] + new_block
open(P, 'w', encoding='utf-8').write('\n'.join(out))
print('written', P, 'lines:', len(out))
