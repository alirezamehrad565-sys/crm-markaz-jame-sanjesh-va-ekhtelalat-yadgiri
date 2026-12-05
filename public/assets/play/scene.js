const INK = '#153E50';


const FISH = {
  idle: {
    d: 'M14 62 C26 40 52 30 76 40 L84 44 L102 32 L104 44 L98 60 L104 76 L102 88 L84 76 L76 80 C52 90 26 84 14 62 Z ' +
       'M46 40 Q58 20 72 38 Q58 34 50 44 Z ' +
       'M54 84 Q62 94 72 88 Q64 88 58 82 Z',
    ink: 'M80 52 a4.5 4.5 0 1 0 0.01 0 M72 46 Q66 58 72 70 M20 64 Q26 70 34 66 M50 38 Q58 30 66 38'
  },
  swim: {
    d: 'M12 64 C24 42 50 32 74 42 L84 48 L100 30 L106 42 L98 62 L106 82 L100 94 L84 76 L74 80 C50 90 24 86 12 64 Z ' +
       'M44 42 Q58 20 72 40 Q58 34 48 44 Z ' +
       'M56 82 Q66 96 78 86 Q68 88 60 80 Z',
    ink: 'M82 54 a4.5 4.5 0 1 0 0.01 0 M74 48 Q68 60 74 72 M18 66 Q24 72 32 68 M108 24 L116 20 M110 62 L118 62 M108 100 L116 104'
  },
  happy: {
    d: 'M14 62 C26 40 52 30 76 40 L84 44 L102 32 L104 44 L98 60 L104 76 L102 88 L84 76 L76 80 C52 90 26 84 14 62 Z ' +
       'M46 40 Q58 20 72 38 Q58 34 50 44 Z ' +
       'M54 84 Q62 94 72 88 Q64 88 58 82 Z ' +
       'M40 46 Q54 28 68 44 Q54 40 44 48 Z',
    ink: 'M74 50 Q80 44 86 50 M20 60 Q28 72 40 66 M72 46 Q66 58 72 70 M10 44 a3 3 0 1 0 0.01 0 M4 36 a2.5 2.5 0 1 0 0.01 0'
  },
  oops: {
    d: 'M14 62 C26 40 52 30 76 40 L84 44 L102 36 L102 88 L84 76 L76 80 C52 90 26 84 14 62 Z ' +
       'M48 44 Q58 28 70 42 Q58 38 52 46 Z',
    ink: 'M80 50 a6.5 6.5 0 1 0 0.01 0 M80 50 a2.5 2.5 0 1 1 0.01 0 M20 66 a4 3.4 0 1 0 0.01 0 M74 48 Q70 58 74 66 M56 88 Q64 92 70 86'
  }
};

const CRAB = {
  idle: {
    d: 'M34 58 a28 22 0 1 0 56 0 a28 22 0 1 0 -56 0 ' +
       'M22 42 a9 9 0 1 0 0.01 0 M102 42 a9 9 0 1 0 0.01 0 ' +
       'M14 36 Q22 30 28 36 M96 36 Q102 30 110 36',
    ink: 'M52 48 a3.5 3.5 0 1 0 0.01 0 M72 48 a3.5 3.5 0 1 0 0.01 0 ' +
         'M52 40 L50 32 M72 40 L74 32 ' +
         'M58 58 Q62 62 66 58 ' +
         'M40 78 L32 90 M50 80 L46 94 M74 80 L78 94 M84 78 L92 90'
  },
  swim: {
    d: 'M34 56 a28 22 0 1 0 56 0 a28 22 0 1 0 -56 0 ' +
       'M20 34 a9 9 0 1 0 0.01 0 M104 34 a9 9 0 1 0 0.01 0 ' +
       'M12 26 Q20 20 26 26 M98 26 Q104 20 112 26',
    ink: 'M52 46 a3.5 3.5 0 1 0 0.01 0 M72 46 a3.5 3.5 0 1 0 0.01 0 ' +
         'M52 38 L49 28 M72 38 L75 28 ' +
         'M57 56 Q62 62 67 56 ' +
         'M38 76 L26 86 M46 80 L38 96 M78 80 L86 96 M86 76 L98 86'
  },
  happy: {
    d: 'M34 58 a28 22 0 1 0 56 0 a28 22 0 1 0 -56 0 ' +
       'M22 38 a9 9 0 1 0 0.01 0 M102 38 a9 9 0 1 0 0.01 0 ' +
       'M14 32 Q22 26 28 32 M96 32 Q102 26 110 32',
    ink: 'M50 46 Q54 42 58 46 M66 46 Q70 42 74 46 ' +
         'M52 38 L50 30 M72 38 L74 30 ' +
         'M56 56 Q62 64 68 56 ' +
         'M40 78 L32 90 M50 80 L46 94 M74 80 L78 94 M84 78 L92 90'
  },
  oops: {
    d: 'M34 58 a28 22 0 1 0 56 0 a28 22 0 1 0 -56 0 ' +
       'M24 42 a9 9 0 1 0 0.01 0 M100 42 a9 9 0 1 0 0.01 0',
    ink: 'M52 46 a5 5 0 1 0 0.01 0 M72 46 a5 5 0 1 0 0.01 0 ' +
         'M52 40 L50 32 M72 40 L74 32 ' +
         'M60 58 a3 3 0 1 0 0.01 0 ' +
         'M42 78 L36 88 M52 80 L50 92 M72 80 L74 92 M82 78 L88 88'
  }
};

function puppetSvg(set, state, color, cls) {
  const pose = set[state] || set.idle;
  return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' viewBox="0 0 120 124" aria-hidden="true">' +
    '<g fill="' + color + '" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="' + pose.d + '"/></g>' +
    '<g fill="none" stroke="' + INK + '" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="' + pose.ink + '"/></g>' +
    '</svg>';
}

export function fishPuppet(state, color, cls) {
  return puppetSvg(FISH, state, color || '#E4AA46', cls);
}

export function crabPuppet(state, color, cls) {
  return puppetSvg(CRAB, state, color || '#438C89', cls);
}

export const HERO_VECTORS = { fish: FISH.idle, crab: CRAB.idle };

function fireflySvg() {
  return '<svg viewBox="0 0 120 124" aria-hidden="true">' +
    '<g fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round">' +
      '<path d="M54 28 C50 20 42 16 34 18"/>' +
      '<path d="M66 28 C70 20 78 16 86 18"/>' +
    '</g>' +
    '<g fill="rgba(255,255,255,.78)" stroke="' + INK + '" stroke-width="2.5">' +
      '<ellipse cx="32" cy="60" rx="11" ry="21" transform="rotate(26 32 60)"/>' +
      '<ellipse cx="88" cy="60" rx="11" ry="21" transform="rotate(-26 88 60)"/>' +
    '</g>' +
    '<ellipse cx="60" cy="72" rx="19" ry="28" fill="#E4AA46" stroke="' + INK + '" stroke-width="2.5"/>' +
    '<g fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round">' +
      '<path d="M60 48 L60 96"/>' +
      '<path d="M47 62 L73 62"/>' +
      '<path d="M45 78 L75 78"/>' +
    '</g>' +
    '<circle cx="60" cy="36" r="11" fill="#F5F0E5" stroke="' + INK + '" stroke-width="2.5"/>' +
    '<circle cx="56" cy="34" r="2.2" fill="' + INK + '"/>' +
    '<circle cx="64" cy="34" r="2.2" fill="' + INK + '"/>' +
    '<path d="M55 41 Q60 45 65 41" fill="none" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' +
    '<circle cx="60" cy="104" r="8" fill="#FFE9A8" stroke="' + INK + '" stroke-width="2.4"/>' +
    '</svg>';
}


function bubbleSvg(i, size) {
  return '<svg class="play-scene__bubble play-scene__bubble--' + i + '" viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="9" fill="rgba(255,255,255,.4)" stroke="currentColor" stroke-width="2"/>' +
    '<path d="M7.5 9.5 a5 5 0 0 1 4 -2.5" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="1.6" stroke-linecap="round"/>' +
    '</svg>';
}

export function sceneMarkup(variant, hero) {
  return '<div class="play-scene play-scene--' + (variant === 'end' ? 'end' : 'teach') + '" aria-hidden="true">' +
    '<span class="play-scene__bubbles">' + bubbleSvg(0, 20) + bubbleSvg(1, 13) + bubbleSvg(2, 24) + '</span>' +
    (hero && hero.svg ? '<span class="play-scene__hero' + (hero.cls ? ' ' + hero.cls : '') + '">' + hero.svg + '</span>' : '') +
    '</div>';
}


const KIND_HEROES = {
  gonogo: () => fishPuppet('swim', '#E4AA46'),
  numline: () => crabPuppet('swim', '#D97C4F'),
  scan: () => fishPuppet('idle', '#F5F0E5'),
  stroop: () => fishPuppet('happy', '#9B7EDE'),
  flanker: () => fishPuppet('swim', '#8FA6B8'),
  nback: () => crabPuppet('happy', '#438C89'),
  corsi: () => fishPuppet('happy', '#2F9E6E'),
  span: () => fishPuppet('idle', '#E86F9E'),
  simon: () => crabPuppet('idle', '#E08A4E'),
  schulte: () => fireflySvg(),
  numcompare: () => crabPuppet('happy', '#E4AA46'),
  mathfacts: () => fishPuppet('happy', '#438C89')
};

export function kindHero(kind) {
  const make = KIND_HEROES[kind] || KIND_HEROES.gonogo;
  return make();
}

export function decorateStage(stage, variant, hero) {
  if (!stage) return;
  stage.insertAdjacentHTML('afterbegin', sceneMarkup(variant, hero));
}
