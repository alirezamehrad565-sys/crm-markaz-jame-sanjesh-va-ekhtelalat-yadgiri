/*
  sd-exercises.js — داده و بردارِ «باشگاه سیناپس‌دوجو» برای بانک بازی‌ها (/games)
  تولیدشدهٔ scripts/gen-sd-exercises.mjs از منبع وندور (40 تمرین + اطلس sd-fa-ui.js).
  صفر تغییر در خود بازی‌ها؛ این فایل فقط لانچرِ درون‌سایتی است.
  نمادهای محتوایی بازی‌ها (استخر جفت‌ها/حافظه) داخل اپ ایموجی وندور می‌مانند — تصمیم مستند.
*/

export const SD_DOMAINS = [
  { id: 'speed', title: 'سرعت', hue: 'd1' },
  { id: 'attention', title: 'توجه', hue: 'd2' },
  { id: 'wm', title: 'حافظهٔ کاری', hue: 'd4' },
  { id: 'memory', title: 'حافظه', hue: 'd5' },
  { id: 'executive', title: 'کنترل', hue: 'd3' },
  { id: 'spatial', title: 'فضایی', hue: 'd6' },
  { id: 'reasoning', title: 'استدلال', hue: 'd7' },
  { id: 'language', title: 'حساب و خواندن', hue: 'd8' },
  // هماهنگی — رنگ یکتا: d1 پیش‌تر با «سرعت» تصادم داشت؛ در این نقشه d1 تا d8 گرفته شده‌اند، پس hue تازهٔ d9
  { id: 'coordination', title: 'هماهنگی', hue: 'd9' }
];

export const SD_EXERCISES = [
  { id: 'glance', name: 'یک نگاه', domain: 'speed', minutes: [2, 3], group: 'speed', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2.8 12C5.8 6.9 9.2 4.4 12 4.4S18.2 6.9 21.2 12c-3 5.1-6.4 7.6-9.2 7.6S5.8 17.1 2.8 12Z"/><circle cx="12" cy="12" r="3.1" fill="#E4AA46" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/></svg>' },
  { id: 'path', name: 'مسیر اعداد', domain: 'speed', minutes: [1, 2], group: 'executive', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 19.5c0-3.6 3.6-3.6 8-3.6s8-.1 8-3.9-3.5-3.8-8-3.8H4"/><circle cx="4" cy="19.5" r="1.7" fill="#E4AA46" stroke="none"/><circle cx="20" cy="12" r="1.7" fill="#E4AA46" stroke="none"/><circle cx="4" cy="8.2" r="1.7" fill="#E4AA46" stroke="none"/></svg>' },
  { id: 'reaction', name: 'واکنش ساده', domain: 'speed', minutes: [1, 2], group: 'speed', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="13.6" r="6.9"/><path d="M12 13.6l2.8-2.6" stroke="#E4AA46"/><path d="M12 4.6V3M9.6 3h4.8M18.5 7.6l1.5-1.5"/></svg>' },
  { id: 'reflex', name: 'واکنش انتخابی', domain: 'speed', minutes: [1, 2], group: 'speed', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M13.6 2.6 5.6 13.6h4.9l-1.4 7.8 8.6-11h-4.9l.8-7.8Z" fill="#E4AA46" stroke="currentColor" stroke-width="1.4"/></svg>' },
  { id: 'binding', name: 'رنگ و شکل', domain: 'attention', minutes: [1, 2], group: 'attention', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 2.8 17.4 8 12 13.2 6.6 8Z" fill="#9B7EDE" stroke="currentColor" stroke-width="1.4"/><circle cx="15.8" cy="16" r="4.2" fill="#63B37F" stroke="currentColor" stroke-width="1.4"/></svg>' },
  { id: 'flanker', name: 'آزمون فلنکر', domain: 'attention', minutes: [1, 2], group: 'attention', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.4" fill="#E4AA46" stroke="none"/></svg>' },
  { id: 'gonogo', name: 'برو / نرو', domain: 'attention', minutes: [1, 2], group: 'attention', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="7.6" y="3" width="8.8" height="18" rx="4.4"/><circle cx="12" cy="7.6" r="1.9" fill="#D96C6C" stroke="none"/><circle cx="12" cy="12" r="1.9" fill="#E4AA46" stroke="none"/><circle cx="12" cy="16.4" r="1.9" fill="#63B37F" stroke="none"/></svg>' },
  { id: 'msit', name: 'رقم فریبکار', domain: 'attention', minutes: [1, 2], group: 'attention', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="3"/><path d="M8.4 8.2v7.6M8.4 8.2h3.4M8.4 12h4.6" stroke="#E4AA46"/><path d="M15.6 8.2v7.6M15.6 15.8h2" opacity=".75"/></svg>' },
  { id: 'pilot', name: 'خلبان', domain: 'attention', minutes: [1, 2], group: 'attention', tier: 'C',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 15h4.2l2.2-3.2h5.8l3 3.2H21v3.2H3z" fill="#E4AA46" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="18.8" r="1.9"/><circle cx="16.4" cy="18.8" r="1.9"/><path d="M13.4 11.8V9h2.6"/></svg>' },
  { id: 'radar', name: 'رادار', domain: 'attention', minutes: [2, 3], group: 'attention', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4.6 19.4 12 12"/><circle cx="12" cy="12" r="1.7" fill="#E4AA46" stroke="none"/><path d="M14.6 9.4a5.4 5.4 0 0 1 1.9 4M16.7 7.3a9 9 0 0 1 3.1 6.1"/></svg>' },
  { id: 'digits', name: 'رقم‌های آخر', domain: 'wm', minutes: [2, 3], group: 'memory', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.4" y="5" width="7.6" height="14" rx="2"/><path d="M6 8.6h2.4v6.8"/><path d="M14 9.4 17.6 7v10M14 17h7.2" stroke="#E4AA46" transform="translate(-1.4 0)"/></svg>' },
  { id: 'echo', name: 'پژواک (شنیداری)', domain: 'wm', minutes: [1, 2], group: 'memory', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 10V8.6A2.6 2.6 0 0 1 6.6 6h10.2L14.4 3.6M20 14v1.4a2.6 2.6 0 0 1-2.6 2.6H7.2l2.4 2.4" /><path d="M14.4 6l2.4-2.4M14.4 6l2.4 2.4" stroke="#E4AA46"/><path d="M9.6 18l-2.4 2.4M9.6 18l2.4 2.4" stroke="#E4AA46"/></svg>' },
  { id: 'grid', name: 'شبکهٔ نور', domain: 'wm', minutes: [1, 3], group: 'memory', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3.2a6.4 6.4 0 0 1 3.9 11.5c-.8.6-1.4 1.5-1.4 2.3h-5c0-.8-.6-1.7-1.4-2.3A6.4 6.4 0 0 1 12 3.2Z" fill="#E4AA46" fill-opacity=".28"/><path d="M9.6 20h4.8M10.4 22h3.2"/></svg>' },
  { id: 'span', name: 'فراخنای ارقام', domain: 'wm', minutes: [2, 3], group: 'memory', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.6" y="4.6" width="16.8" height="14.8" rx="2.2"/><path d="M3.6 9.6h16.8M3.6 14.4h16.8" opacity=".6"/><circle cx="8.2" cy="7.1" r="1.2" fill="#E4AA46" stroke="none"/><circle cx="11.6" cy="7.1" r="1.2" fill="#E4AA46" stroke="none"/><circle cx="16.6" cy="12" r="1.2" fill="#E4AA46" stroke="none"/><circle cx="9.8" cy="16.9" r="1.2" fill="#E4AA46" stroke="none"/><circle cx="13.2" cy="16.9" r="1.2" fill="#E4AA46" stroke="none"/></svg>' },
  { id: 'memoria', name: 'کارت‌های حافظه', domain: 'memory', minutes: [1, 3], group: 'memory', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5.2" y="3.4" width="13.6" height="17.2" rx="2.6"/><rect x="8.2" y="6.4" width="7.6" height="11.2" rx="1.6" stroke="#E4AA46" stroke-dasharray="2.4 2.2"/></svg>' },
  { id: 'pairs', name: 'جفت‌ها', domain: 'memory', minutes: [1, 3], group: 'memory', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M10.2 13.8l3.6-3.6"/><path d="M12.6 6.4 14.2 4.8a3.6 3.6 0 0 1 5 5l-1.6 1.6M11.4 17.6 9.8 19.2a3.6 3.6 0 0 1-5-5l1.6-1.6"/></svg>' },
  { id: 'stories', name: 'حافظهٔ داستان', domain: 'memory', minutes: [2, 5], group: 'memory', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M6.4 3.8h11.2v16.4l-2.8-1.8-2.8 1.8-2.8-1.8-2.8 1.8z" fill="#E4AA46" fill-opacity=".2"/><path d="M9.4 8h5.2M9.4 11.6h5.2M9.4 15.2h3.4"/></svg>' },
  { id: 'vault', name: 'گنجینهٔ واژه‌ها', domain: 'memory', minutes: [1, 3], group: 'memory', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="10.6" width="14" height="9.8" rx="2.6"/><path d="M8.4 10.6V8a3.6 3.6 0 0 1 7.2 0v2.6"/><circle cx="12" cy="15.3" r="1.7" fill="#E4AA46" stroke="none"/></svg>' },
  { id: 'clash', name: 'تداخل رنگ‌ها', domain: 'executive', minutes: [1, 2], group: 'executive', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3.4c3.3 4.5 5.6 7.8 5.6 10.5a5.6 5.6 0 0 1-11.2 0C6.4 11.2 8.7 7.9 12 3.4Z"/><path d="M9.6 14.6a2.6 2.6 0 0 0 2.4 2.6" stroke="#E4AA46"/></svg>' },
  { id: 'sorting', name: 'دسته‌بندی کارت‌ها', domain: 'executive', minutes: [1, 2], group: 'executive', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.8" y="6" width="8.4" height="12.8" rx="2" transform="rotate(-9 8 12.4)"/><rect x="9.4" y="5" width="8.4" height="12.8" rx="2" transform="rotate(9 13.6 11.4)" fill="#E4AA46" fill-opacity=".35"/></svg>' },
  { id: 'switch', name: 'تغییر قانون', domain: 'executive', minutes: [1, 2], group: 'executive', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3.5 7.5h3.6l9.8 9h3.6"/><path d="M3.5 16.5h3.6l2.9-2.6M12.9 10.1l4-2.6h3.6"/><path d="M18.3 5.3 21.5 7.5l-3.2 2.2M18.3 14.3l3.2 2.2-3.2 2.2" stroke="#E4AA46"/></svg>' },
  { id: 'matrix', name: 'ماتریس فضایی', domain: 'spatial', minutes: [2, 3], group: 'spatial', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4.4 20V4h2.4v13.2H20V20z" fill="#E4AA46" fill-opacity=".22"/><path d="M6.8 17.2 16.6 7.4"/><path d="M10.8 17.2a7 7 0 0 0-1.3-3.7" stroke="#E4AA46"/></svg>' },
  { id: 'nonogram', name: 'نونوگرام', domain: 'spatial', minutes: [1, 3], group: 'spatial', tier: 'C',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.4" y="4.8" width="17.2" height="14.4" rx="2"/><path d="M8.8 4.8v14.4M14.2 4.8v14.4M3.4 12h17.2" opacity=".35"/><rect x="9.2" y="6.4" width="4.6" height="5.2" fill="#E4AA46" fill-opacity=".8" stroke="none"/></svg>' },
  { id: 'rotate', name: 'چرخش‌ها', domain: 'spatial', minutes: [1, 2], group: 'spatial', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3.2 20 7.6v8.8L12 20.8 4 16.4V7.6Z"/><path d="M12 12v8.8M12 12 4 7.6M12 12l8-4.4" opacity=".55"/><path d="M12 3.2 20 7.6 12 12Z" fill="#E4AA46" fill-opacity=".5" stroke="none"/></svg>' },
  { id: 'tangram', name: 'تانگرام', domain: 'spatial', minutes: [1, 3], group: 'spatial', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 20h16L12 12Z" fill="#E4AA46" fill-opacity=".35"/><path d="M4 20 12 12 4 4Z"/><path d="M12 12 20 4v8Z" fill="#E4AA46" fill-opacity=".15"/></svg>' },
  { id: 'crackTheCode', name: 'رمزگشایی', domain: 'reasoning', minutes: [1, 2], group: 'numeric', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5" y="10.8" width="14" height="9.8" rx="2.6"/><path d="M8.4 10.8V7.6a3.6 3.6 0 0 1 7-1.2"/><circle cx="12" cy="15.4" r="1.7" fill="#E4AA46" stroke="none"/></svg>' },
  { id: 'game2048', name: '2048', domain: 'reasoning', minutes: [1, 2], group: 'numeric', tier: 'C',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.8" y="3.8" width="7.4" height="7.4" rx="1.7" fill="#E4AA46" fill-opacity=".8" stroke="none"/><rect x="12.8" y="3.8" width="7.4" height="7.4" rx="1.7"/><rect x="3.8" y="12.8" width="7.4" height="7.4" rx="1.7"/><rect x="12.8" y="12.8" width="7.4" height="7.4" rx="1.7" fill="#E4AA46" fill-opacity=".4" stroke="none"/></svg>' },
  { id: 'odd', name: 'مورد متفاوت', domain: 'reasoning', minutes: [1, 2], group: 'numeric', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="10.6" cy="10.6" r="6.2"/><path d="M15.2 15.2 20.5 20.5"/><path d="M8.6 10.6h4M10.6 8.6v4" stroke="#E4AA46"/></svg>' },
  { id: 'resources', name: 'بساط بازار', domain: 'reasoning', minutes: [2, 4], group: 'executive', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 10.6h16l-1.6 8a2.1 2.1 0 0 1-2.1 1.8H7.7a2.1 2.1 0 0 1-2.1-1.8Z"/><path d="M8.4 10.6 12 4.4l3.6 6.2"/><path d="M9.6 14.2v3.2M14.4 14.2v3.2" stroke="#E4AA46"/></svg>' },
  { id: 'towers', name: 'برج‌ها', domain: 'reasoning', minutes: [2, 5], group: 'executive', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 4.6v15.2M8.4 19.8h7.2"/><rect x="6.8" y="16.2" width="10.4" height="2" rx="1"/><rect x="8.6" y="13" width="6.8" height="2" rx="1" fill="#E4AA46" stroke="none"/><rect x="10.2" y="9.8" width="3.6" height="2" rx="1"/></svg>' },
  { id: 'anagrams', name: 'حروف درهم', domain: 'language', minutes: [1, 3], group: 'reading', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.4" y="5.2" width="7.2" height="7.2" rx="1.7"/><rect x="13.4" y="5.2" width="7.2" height="7.2" rx="1.7" fill="#E4AA46" fill-opacity=".4"/><rect x="8.4" y="13.2" width="7.2" height="7.2" rx="1.7"/></svg>' },
  { id: 'dots', name: 'تخمین نقطه‌ها', domain: 'language', minutes: [1, 2], group: 'numeric', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="7.6" cy="8.4" r="1.7"/><circle cx="11.2" cy="8.4" r="1.7"/><circle cx="9.4" cy="11.8" r="1.7"/><circle cx="16.4" cy="9.6" r="1.7" fill="#E4AA46" stroke="none"/><circle cx="19" cy="13" r="1.7" fill="#E4AA46" stroke="none"/><circle cx="16" cy="16.2" r="1.7" fill="#E4AA46" stroke="none"/></svg>' },
  { id: 'fluency', name: 'شکار واژه', domain: 'language', minutes: [1, 2], group: 'reading', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 6.6A2.6 2.6 0 0 1 6.6 4h10.8A2.6 2.6 0 0 1 20 6.6v6.8a2.6 2.6 0 0 1-2.6 2.6H12l-4.8 4.2v-4.2h-.6A2.6 2.6 0 0 1 4 13.4Z"/><path d="M8.6 8.8h6.8M8.6 12h4.4" stroke="#E4AA46"/></svg>' },
  { id: 'math', name: 'حساب سریع', domain: 'language', minutes: [1, 2], group: 'numeric', tier: 'A',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="5.8" r="1.9" fill="#E4AA46" stroke="none"/><path d="M5 12h14"/><circle cx="12" cy="18.2" r="1.9" fill="#E4AA46" stroke="none"/></svg>' },
  { id: 'reading', name: 'تندخوانی', domain: 'language', minutes: [1, 2], group: 'reading', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 6.4C10 4.7 7 4.2 3.6 4.5v13.7c3.4-.3 6.4.2 8.4 1.9 2-1.7 5-2.2 8.4-1.9V4.5C17 4.2 14 4.7 12 6.4Z"/><path d="M12 6.4V20" opacity=".6"/></svg>' },
  { id: 'crossMove', name: 'حرکات ضربدری', domain: 'coordination', minutes: [1, 2], group: 'visualmotor', tier: 'C',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 12a8 8 0 0 1-13.7 5.7M4 12a8 8 0 0 1 13.7-5.7"/><path d="M17.7 3.2v3.4h-3.4M6.3 20.8v-3.4h3.4" stroke="#E4AA46"/></svg>' },
  { id: 'dualTask', name: 'تکلیف دوگانهٔ دوطرفه', domain: 'coordination', minutes: [1, 2], group: 'visualmotor', tier: 'B',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="4.6" r="1.8" fill="#E4AA46" stroke="none"/><circle cx="6.4" cy="8.6" r="1.8"/><circle cx="17.6" cy="8.6" r="1.8"/><path d="M8.8 20.4c.6-3.6 1.7-5.6 3.2-5.6s2.6 2 3.2 5.6"/><path d="M8.8 14.8c.9-1.2 2-1.8 3.2-1.8s2.3.6 3.2 1.8" opacity=".55"/></svg>' },
  { id: 'rhythm', name: 'ریتم دوطرفه', domain: 'coordination', minutes: [1, 2], group: 'visualmotor', tier: 'C',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9.4 17.4V6.2l8.6-2.4v10.7"/><circle cx="7" cy="17.7" r="2.4"/><circle cx="15.6" cy="14.8" r="2.4" fill="#E4AA46" stroke="none"/></svg>' },
  { id: 'swipePattern', name: 'کشیدن دوطرفه', domain: 'coordination', minutes: [1, 2], group: 'visualmotor', tier: 'C',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 16.4c3.8 0 5-6.4 9.4-6.4h4.4M17.8 10l-2.5-2.5M17.8 10l-2.5 2.5" stroke="#E4AA46"/><circle cx="5" cy="16.4" r="1.9"/></svg>' },
  { id: 'tapSeq', name: 'ضربهٔ دوطرفه', domain: 'coordination', minutes: [1, 2], group: 'visualmotor', tier: 'C',
    svg: '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11 3.6v5.8"/><path d="M9.2 9.4a3.8 3.8 0 1 1 3.6 0" opacity=".5"/><path d="M11 9.8v6.8l2.5-2.2c1.6-1.4 3.5.3 2.4 2L14 20.4h-4.2l-2.4-3.5c-.9-1.4.8-3 2-1.9Z" fill="#E4AA46" fill-opacity=".3"/></svg>' },
];

const SVG_OPEN = '<svg class="sd-ico-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';

/** svg تمرین بر اساس id */
export function sdSvg(id) {
  const ex = SD_EXERCISES.find((x) => x.id === id);
  return ex ? ex.svg : '';
}

/** آدرس اجرای تمرین در اپ وندور (لینک عمیق نمایشی با ?ex=) */
export function sdExerciseUrl(id) {
  return '/play/sd/?ex=' + encodeURIComponent(id);
}
