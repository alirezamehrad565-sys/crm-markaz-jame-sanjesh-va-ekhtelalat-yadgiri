const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ImageRun, PageBreak, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableLayoutType, SectionType, TableOfContents,
} = require("docx");
const fs = require("fs");
const path = require("path");
const szMod = require("image-size");
const imageSize = szMod.imageSize || szMod.default || szMod;

const ROOT = "/home/z/my-project";
const SHOTS = "/tmp/uxshots";
const OUT = path.join(ROOT, "download", "UX-Cognitive-Load-Review.docx");

const P = {
  bg: "F5F8FC", primary: "1A5276", accent: "2E86C1",
  cover: { titleColor: "1A5276", subtitleColor: "606060", metaColor: "707070", footerColor: "A0A0A0" },
  table: { headerBg: "2E86C1", headerText: "FFFFFF", innerLine: "D0DDE8", surface: "EDF3F8" },
  secondary: "5A6B7D",
};

const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

const FA_FONT = { ascii: "Calibri", hAnsi: "Calibri", cs: "Tahoma" };

function rtl(text, opts = {}) {
  const size = opts.size || 24;
  return new TextRun({
    text,
    rightToLeft: true,
    size,
    sizeComplexScript: size,
    bold: !!opts.bold,
    boldComplexScript: !!opts.bold,
    italics: !!opts.italics,
    color: opts.color || "000000",
    font: FA_FONT,
  });
}

function ltr(text, opts = {}) {
  const size = opts.size || 24;
  return new TextRun({
    text,
    size,
    sizeComplexScript: size,
    bold: !!opts.bold,
    color: opts.color || "000000",
    font: FA_FONT,
  });
}

function para(runs, opts = {}) {
  return new Paragraph({
    bidirectional: true,
    alignment: opts.alignment || AlignmentType.JUSTIFIED,
    spacing: { line: 312, before: opts.before || 0, after: opts.after || 120 },
    indent: opts.indent,
    border: opts.border,
    children: runs,
  });
}

function body(text, opts = {}) {
  return para([rtl(text)], opts);
}

function heading(text, level, opts = {}) {
  const sizes = { 1: 32, 2: 28, 3: 24 };
  const lv = { 1: HeadingLevel.HEADING_1, 2: HeadingLevel.HEADING_2, 3: HeadingLevel.HEADING_3 };
  return new Paragraph({
    heading: lv[level],
    bidirectional: true,
    alignment: AlignmentType.START,
    spacing: { before: level === 1 ? 360 : 240, after: 160, line: 312 },
    children: [rtl(text, { size: sizes[level], bold: true, color: P.primary })],
  });
}

function caption(text) {
  return para([rtl(text, { size: 20, color: P.secondary, italics: true })], {
    alignment: AlignmentType.CENTER, after: 240,
  });
}

function figure(file, num, desc, displayWidth) {
  const buf = fs.readFileSync(path.join(SHOTS, file));
  const dims = imageSize(buf);
  const w = displayWidth || 560;
  const h = Math.round(w * (dims.height / dims.width));
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 60 },
      children: [new ImageRun({ data: buf, transformation: { width: w, height: h }, type: "png" })],
    }),
    caption(`شکل ${num} — ${desc}`),
  ];
}

function cellPara(text, opts = {}) {
  return new Paragraph({
    bidirectional: true,
    alignment: opts.alignment || AlignmentType.START,
    spacing: { line: 312 },
    children: [rtl(text, { size: 21, bold: !!opts.bold, color: opts.color || "000000" })],
  });
}

function makeTable(headers, rows, widths) {
  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: headers.map((t, i) => new TableCell({
      children: [cellPara(t, { bold: true, color: P.table.headerText })],
      shading: { type: ShadingType.CLEAR, fill: P.table.headerBg },
      margins: { top: 60, bottom: 60, left: 120, right: 120 },
      width: { size: widths[i], type: WidthType.PERCENTAGE },
    })),
  });
  const dataRows = rows.map((r, ri) => new TableRow({
    cantSplit: true,
    children: r.map((t, i) => new TableCell({
      children: [cellPara(t)],
      shading: ri % 2 === 0 ? { type: ShadingType.CLEAR, fill: P.table.surface } : { type: ShadingType.CLEAR, fill: "FFFFFF" },
      margins: { top: 60, bottom: 60, left: 120, right: 120 },
      width: { size: widths[i], type: WidthType.PERCENTAGE },
    })),
  }));
  return new Table({
    visuallyRightToLeft: true,
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 2, color: P.accent },
      bottom: { style: BorderStyle.SINGLE, size: 2, color: P.accent },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: P.table.innerLine },
      insideVertical: NB,
    },
    rows: [headerRow, ...dataRows],
  });
}

function tableTitle(text) {
  return para([rtl(text, { size: 21, bold: true })], { alignment: AlignmentType.START, after: 80, keepNext: true });
}

function estimateTextWidthFa(text, pt) {
  let width = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0);
    const isWide = (code >= 0x4e00 && code <= 0x9fff);
    width += isWide ? pt * 20 : pt * 11;
  }
  return width;
}

function splitTitleLinesFa(title, maxWidthTwips, pt) {
  const words = title.split(" ");
  const lines = [];
  let cur = "";
  for (const w of words) {
    const cand = cur ? cur + " " + w : w;
    if (estimateTextWidthFa(cand, pt) <= maxWidthTwips || !cur) cur = cand;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > 1 && [...lines[lines.length - 1]].length <= 2) {
    const last = lines.pop();
    lines[lines.length - 1] += " " + last;
  }
  return lines;
}

function calcTitleLayoutFa(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  let titlePt = preferredPt;
  let lines;
  while (titlePt >= minPt) {
    lines = splitTitleLinesFa(title, maxWidthTwips, titlePt);
    if (lines.length <= 3) break;
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) {
    lines = splitTitleLinesFa(title, maxWidthTwips, minPt);
    titlePt = minPt;
  }
  return { titlePt, titleLines: lines };
}

function calcCoverSpacing(params) {
  const {
    titleLineCount = 1, titlePt = 36, hasSubtitle = false,
    hasEnglishLabel = false, metaLineCount = 0,
    fixedHeight = 800, pageHeight = 16838, marginTop = 0, marginBottom = 0,
  } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight;
  const remainingSpace = usableHeight - contentHeight;
  const safeRemaining = Math.max(remainingSpace, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(safeRemaining - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}

function buildCoverR1RTL(config) {
  const C = config.palette;
  const padR = 1200, padL = 800;
  const availableWidth = 11906 - padR - padL - 300;
  const { titlePt, titleLines } = calcTitleLayoutFa(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length,
    fixedHeight: 400,
  });
  const accentRight = { style: BorderStyle.SINGLE, size: 8, color: P.accent, space: 12 };
  const children = [];
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  if (config.englishLabel) {
    children.push(new Paragraph({
      alignment: AlignmentType.END,
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent, space: 8 } },
      children: [ltr(config.englishLabel.split("").join("  "), { size: 18, color: P.accent })],
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.START,
      indent: { right: padR, left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [rtl(titleLines[i], { size: titleSize, bold: true, color: C.titleColor })],
    }));
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.START,
      indent: { right: padR, left: padL }, spacing: { after: 800, line: 312 },
      children: [rtl(config.subtitle, { size: 24, color: C.subtitleColor })],
    }));
  }
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.START,
      indent: { right: padR + 200, left: padL }, spacing: { after: 80, line: 312 },
      border: { right: accentRight },
      children: [rtl(line, { size: 24, color: C.metaColor })],
    }));
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  children.push(new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.START,
    indent: { right: padR, left: padL },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.accent, space: 8 } },
    spacing: { before: 200, line: 312 },
    children: [
      rtl(config.footerRight || "", { size: 16, color: C.footerColor }),
      new TextRun({ text: "                                        ", size: 16 }),
      ltr(config.footerLeft || "", { size: 16, color: C.footerColor }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg }, borders: noBorders,
        verticalAlign: "top",
        children,
      })],
    })],
  })];
}

const coverConfig = {
  title: "بازبینی بار شناختی منوهای کاربری",
  subtitle: "اپ مرکز جامع سنجش، آموزش، توان‌بخشی و مداخلات بهنگام — نسخهٔ ۱.۲۷.۱۱۵",
  englishLabel: "UX COGNITIVE LOAD REVIEW",
  metaLines: [
    "روش: پویش مرورگر هدلس در دو نقش (مدیر و درمانگر) و دو نما (دسکتاپ ۱۴۴۰ و موبایل ۳۷۵)",
    "مبنای اجرا: موتور محلی با مایگریشن‌های کامل و دادهٔ نمایشی — اسکرین‌شات‌های پیوست",
    "تاریخ گزارش: ۱۴۰۵/۰۹/۱۱ (۲۰۲۶-۱۲-۰۲)",
  ],
  footerRight: "سند داخلی تیم محصول",
  footerLeft: "Version 1.27.115",
  palette: P.cover,
};

function pageFooter() {
  return new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: "808080", font: FA_FONT })],
    })],
  });
}

function pageHeader() {
  return new Header({
    children: [new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.START,
      children: [rtl("بازبینی بار شناختی منوهای کاربری — نسخهٔ ۱.۲۷.۱۱۵", { size: 18, color: "808080" })],
    })],
  });
}

const tocSection = [
  new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.CENTER,
    spacing: { before: 480, after: 360, line: 312 },
    children: [rtl("فهرست مطالب", { size: 32, bold: true })],
  }),
  new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-2" }),
  new Paragraph({
    bidirectional: true,
    spacing: { before: 200, line: 312 },
    children: [rtl("یادداشت: این فهرست با کد فیلد تولید شده است؛ پس از ویرایش سند، برای به‌روزرسانی شمارهٔ صفحات روی فهرست راست‌کلیک کنید و «Update Field» را بزنید.", { size: 18, color: "888888", italics: true })],
  }),
];

const bodyChildren = [];

bodyChildren.push(heading("۱. خلاصهٔ اجرایی", 1));
bodyChildren.push(body("این گزارش نتیجهٔ یک پویش ساخت‌یافتهٔ بار شناختی (Cognitive Load) بر منوها و صفحات کلیدی اپ «مرکز جامع سنجش، آموزش، توان‌بخشی و مداخلات بهنگام» در نسخهٔ ۱.۲۷.۱۱۵ است. پویش با مرورگر هدلس روی موتور محلی (با مایگریشن‌های کامل و دادهٔ نمایشی) در دو نقش مدیر و درمانگر و دو نما دسکتاپ ۱۴۴۰ و موبایل ۳۷۵ انجام شد و نه صفحهٔ کلیدی به‌صورت تصویری ثبت شد. عدسی اصلی نقد، سه قانون شناختی بوده است: قانون هیک دربارهٔ هزینهٔ تصمیم با افزایش گزینه‌ها، قاعدهٔ میلر (۷±۲) دربارهٔ ظرفیت نگهداری در حافظهٔ کاری، و اصل افشای تدریجی (Progressive Disclosure) دربارهٔ پنهان‌کردن پیچیدگی تا لحظهٔ نیاز."));
bodyChildren.push(body("جمع‌بندی کلی مثبت است: ساختار ناوبری پنج‌گروههٔ نقش‌محور (امروز، برنامه‌ریزی، دانش‌آموزان، ارزیابی و درمان، مرکز) از طراحی آگاهانه حکایت دارد، پشتیبانی راست‌به‌چپ در سطح بالایی درست است و چند empty-state راهنما نمونهٔ خوب طراحی آموزش‌دهنده‌اند. اما در سطح صفحات، سه ناحیهٔ پرخطا یا پرآشوب شناسایی شد که بیشترین بار شناختی را تحمیل می‌کنند: بانک تمرین‌ها (شش گروه کنترل پراکنده با دو دکمهٔ تکراری «پاک کردن فیلترها» و یک رشتهٔ تحت‌اللفظی null روی صفحه)، داشبورد درمانگر (ضعف سلسله‌مراتب عددی در کارت‌های شاخص) و تقویم نوبت‌ها (صفحهٔ کاملاً خالی بدون راهنمای شروع)."));
bodyChildren.push(body("هشت اقدام اولویت‌دار در انتهای گزارش تعریف شده است؛ سه اقدام نخست (رفع باگ null، یکپارچه‌سازی نوار فیلتر بانک تمرین‌ها و رفع نمایش عدد در کارت‌های شاخص) با مجموع حدود دو روز-فرد کار، پرمخاطب‌ترین سطح اپ را از نظر شناختی به سطح بقیهٔ صفحات می‌رسانند. یک باگ زیرساختی نیز حین همین پویش کشف و جداگانه در مخزن رفع و منتشر شد: ناسازگاری باندل SPA در گیت که مانع بالاآمدن اپ می‌شد (بخش پیوست)."));

bodyChildren.push(heading("۲. هدف، دامنه و روش بازبینی", 1));
bodyChildren.push(body("هدف این بازبینی، شناسایی نقاطی است که در آنها ساختار رابط، بیش از ظرفیت شناختی کاربر بار می‌گذارد یا تصمیم‌گیری را پرهزینه می‌کند؛ یعنی دقیقاً همان لایه‌ای که در ابزارهای کار روزمرهٔ مرکز درمانی، مستقیماً به خطای انسانی و کندی انجام کار ترجمه می‌شود. دامنهٔ بازبینی، منوهای اصلی ناوبری، نوارهای فیلتر و جست‌وجو، صفحات فرود هشت ماژول پرکاربرد و رفتار واکنش‌گرا در نما باریک بوده است؛ ارزیابی زیبایی‌شناختی مجزا، بازبینی محتوای متنی و آزمون کاربردی با کاربر واقعی از دامنهٔ این سند بیرون است و به‌عنوان گام بعدی پیشنهاد شده است."));
bodyChildren.push(body("روش کار: اپ با موتور محلی (workerd) روی پورت ۸۷۸۷ بالا آمد؛ نشست‌ها با سه حساب نمایشی (مدیر، منشی، درمانگر) پیش رفتند و هر صفحه پس از پایدارشدن رندر، اسکرین‌شات گرفته شد. برای هر ناحیه، سه پرسش ثابت پرسیده شد: (الف) در نگاه نخست، کاربر می‌داند قدم بعدی چیست؟ (ب) چند کنترل هم‌زمان برای انتخاب در دسترس است و آیا گروه‌بندی معنایی دارند؟ (ج) آیا همان عمل در بیش از یک نقطه پیشنهاد می‌شود؟ شمارش آیتم‌های ناوبری مستقیماً از منبع کد (آرایهٔ NAV در app.js) استخراج شد تا ارزیابی بر شواهد کد تکیه کند نه برداشت ذهنی."));
bodyChildren.push(tableTitle("جدول ۱ — ماتریس پوشش پویش"));
bodyChildren.push(makeTable(
  ["نقش", "نما", "صفحات پویش‌شده", "یافتهٔ کلیدی"],
  [
    ["درمانگر", "دسکتاپ ۱۴۴۰×۹۰۰", "ورود، داشبورد، دانش‌آموزان، تقویم من، آمار من، بانک تمرین‌ها", "باگ null، شش گروه فیلتر، ضعف عدد KPI"],
    ["مدیر", "دسکتاپ ۱۴۴۰×۹۰۰", "داشبورد (کارهای من، اطلاع‌رسانی، دانش‌آفرینی)", "گروه مرکز با ۱۰ آیتم، ناهماهنگی عنوان"],
    ["مدیر", "موبایل ۳۷۵×۸۱۲", "داشبورد + منوی کشویی", "تراکم نوار بالا، رفتار باز/بستهٔ منو"],
  ],
  [14, 22, 34, 30]
));
bodyChildren.push(body("محدودیت روش: اسکرین‌شات در مرورگر هدلس گرفته شده و انیمیشن‌های مبتنی بر requestAnimationFrame (مثل شمارندهٔ عددی کارت‌ها) ممکن است در لحظهٔ ثبت، مقدار نهایی را نشان ندهند؛ برای یافتهٔ شمارهٔ ۲ تأیید در مرورگر واقعی لازم است. دادهٔ نمایشی خالی است، بنابراین رفتار صفحات با دادهٔ پرده فقط در سطح ساختار ارزیابی شده است.", { after: 200 }));

bodyChildren.push(heading("۳. نقشهٔ ناوبری و بار اطلاعاتی", 1));
bodyChildren.push(body("ناوبری اصلی یک سایدبار ثابت سمت راست (درست برای چیدمان راست‌به‌چپ) با پنج گروه نقش‌محور است و در نما باریک به منوی کشویی با همان گروه‌ها تبدیل می‌شود. شمارش دقیق از کد: درمانگر ۱۱ آیتم می‌بیند (توزیع: امروز ۲، برنامه‌ریزی ۲، دانش‌آموزان ۱، ارزیابی و درمان ۵، مرکز ۱) و مدیر ۲۳ آیتم (امروز ۳، برنامه‌ریزی ۲، دانش‌آموزان ۳، ارزیابی و درمان ۵، مرکز ۱۰). ناوبری درمانگر در دامنهٔ راحت قاعدهٔ میلر است؛ ناوبری مدیر در مجموع قابل‌قبول، اما گروه «مرکز» با ده آیتم از مرز ۷±۲ عبور می‌کند و در عمل به جست‌وجوی خطی تبدیل می‌شود."));
bodyChildren.push(tableTitle("جدول ۲ — توزیع آیتم‌های ناوبری به تفکیک نقش (استخراج از NAV در app.js)"));
bodyChildren.push(makeTable(
  ["گروه", "درمانگر", "مدیر", "آیتم‌های گروه مرکز (مدیر)"],
  [
    ["امروز", "۲", "۳", "—"],
    ["برنامه‌ریزی", "۲", "۲", "—"],
    ["دانش‌آموزان", "۱", "۳", "—"],
    ["ارزیابی و درمان", "۵", "۵", "—"],
    ["مرکز", "۱", "۱۰", "کارکنان، صندوق اعلان‌ها، کلر بوک، نمون‌برگ‌ها، بودجه و مالی، نظرسنجی خانواده‌ها، نیازهای ویژه، تنظیمات، پشتیبان‌گیری، گزارش به پشتیبانی"],
  ],
  [22, 14, 14, 50]
));
bodyChildren.push(body("دو ویژگی ساختاری دیگر نیز در ناوبری قابل‌توجه است. نخست، دکمهٔ جمع‌کردن منو با برچسب «نقش + نام مرکز» (مثل «درمانگر مرکز نمونهٔ درمانی») پیاده شده که از نظر معنایی کاربر را به یاد «شناسهٔ حساب» می‌اندازد نه «تاشو منو»؛ این ابهام عملی است چون کاربر برای بزرگ‌کردن محتوا اول آن را امتحان می‌کند. دوم، هرچند هر آیتم ناوبری آیکن + برچسب دارد، گروه‌ها فقط با سربرگ متنی از هم جدا می‌شوند و فاصلهٔ بصری میان گروه «مرکز» با ده عضو و گروه‌های کوچک یکنواخت است؛ یعنی ساختار درست، اما بدون تقویت بصریِ تفاوت وزن."));

bodyChildren.push(heading("۴. یافته‌های کاگنیتیو-لود به تفکیک ناحیه", 1));

bodyChildren.push(heading("۴.۱ بانک تمرین‌ها — بیشترین بار شناختی کل پویش", 2));
bodyChildren.push(body("صفحهٔ بانک تمرین‌ها در نگاه نخست سه لایهٔ کنترل بدون ارتباط بصری روشن پشت هم می‌چیند: لایهٔ اول دو ردیف چیپ «هدف» و «پایهٔ تحصیلی» زیر عنوان، لایهٔ دوم یک ردیف نامنظم شامل چیپ «پاک کردن فیلترها»، دکمهٔ «تازه‌سازی»، فهرست مرتب‌سازی، فهرست وضعیت انتشار و جعبهٔ جست‌وجو، و لایهٔ سوم ردیف چیپ «نوع تمرین» به‌همراه یک نوار راهنمای فیلتر. در این چیدمان، عمل «پاک‌کردن فیلترها» در دو نقطهٔ مجزای صفحه پیشنهاد می‌شود، دو مفهوم همسایه (تازه‌سازی داده و پاک‌کردن فیلتر) کنار هم نشسته‌اند و کاربر باید سه چیدمان متفاوت را با هم نگه دارد؛ دقیقاً همان الگویی که قانون هیک و اصل گروه‌بندی گستن (Proximity) آن را رد می‌کنند."));
bodyChildren.push(body("یک نقص فنی نیز در همین صفحه رندر می‌شود: بین ردیف چیپ‌ها و کارت فیلتر، رشتهٔ تحت‌اللفظی «null» چاپ شده است — خروجی یک فیلد ناموجود در سازندهٔ view که به‌جای حذف یا متن پیش‌فرض، رشته‌سازی شده است. این باگ هم اطمینان کاربر را می‌شکند و هم نشانهٔ یک کلاس خطا در اتصال داده به view است. نخستین اقدام پیشنهادی گزارش همین است: رفع باگ null و ادغام هر سه لایهٔ فیلتر در یک «نوار فیلتر واحد» با یک دکمهٔ پاک‌کردن و یک دکمهٔ اعمال."));
bodyChildren.push(...figure("07-exercises.png", 6, "بانک تمرین‌ها — سه لایهٔ کنترل فیلتر، دو دکمهٔ «پاک کردن فیلترها» و رشتهٔ null رندرشده"));

bodyChildren.push(heading("۴.۲ داشبورد درمانگر — ضعف سلسله‌مراتب عددی در شاخص‌ها", 2));
bodyChildren.push(body("داشبورد درمانگر از نظر ساختار خوب بسته‌بندی شده است: ردیف کارت‌های شاخص، «برنامهٔ امروز» با empty-state راهنما و بلوک «شروع سریع SLD» با چهار پیشنهاد مشخص. اما در کارت‌های شاخص («دانش‌آموزان من»، «برنامه‌های درمان فعال»، «پاسخ‌های منتظر»، «پرسش‌نامه‌های خوانده») عدد اصلی در لحظهٔ ثبت اسکرین‌شات به‌صورت یک نقطهٔ کوچک رندر شده و تنها «ماه قبل: ۰» خوانا است؛ یعنی مهم‌ترین دادهٔ کارت یا در انیمیشن شمارنده گم می‌شود یا در حالت صفر فاقد نمایش روشن است. وقتی عدد کارت شاخص خوانا نباشد، کل نقش آن کارت — کاهش بار شناختی با پیش‌نمایش وضعیت — برعکس می‌شود."));
bodyChildren.push(...figure("06-reports.png", 5, "آمار من — همان الگو در کارت‌های شاخص پایین صفحه: مقدار اصلی نقطه‌ای و فقط «ماه قبل: ۰» خوانا"));
bodyChildren.push(body("علاوه بر این، عنوان H1 این صفحه «کارنامهٔ من» است در حالی که مسیر صفحه «امروز / داشبورد» را نشان می‌دهد و آیتم ناوبری هم «داشبورد» است؛ سه نام برای یک مکان. این ناهماهنگی، هزینهٔ بازشناسی را بالا می‌برد و در مدیریت منتظرها هم دیده می‌شود: H1 داشبورد مدیر خودِ تاریخ شمسی است («۱۴۰۵/۰۹/۱۱») در حالی که breadcrumb همان «امروز / داشبورد» است. توصیه: یکسان‌سازی نام در سه نقطهٔ ناوبری، مسیر و عنوان + نمایش بی‌واسطهٔ عدد (بدون انیمیشن بلاک‌کننده) و طراحی حالت صفر صریح برای کارت‌ها."));
bodyChildren.push(...figure("03-dashboard-therapist.png", 2, "داشبورد درمانگر — کارت‌های شاخص بدون عدد خوانا، عنوان صفحه ناهماهنگ با ناوبری"));

bodyChildren.push(heading("۴.۳ تقویم نوبت‌ها — خالی اما بی‌راهنما", 2));
bodyChildren.push(body("تقویم هفتگی از نظر ساختار و راست‌به‌چپ درست ساخته شده است: ستون‌ها از شنبه در راست تا جمعه در چپ می‌روند، روز جاری با پس‌زمینهٔ ملایم برجسته است، ساعت‌ها در لبهٔ راست می‌نشینند و بازهٔ غیرکاری با هاشور متمایز شده است. مشکل، صفحهٔ خالی است: برای درمانگری بدون نوبت، کل صفحه یک گرید خالی است بدون هیچ راهنمای «نوبت جدید چگونه ساخته می‌شود» یا دکمهٔ فراخوان؛ در حالی که همین اپ در دانش‌آموزان و داشبورد، empty-stateهای بسیار خوب با پیام، توضیح و دکمه دارد. ناسازگاری حالت خالی بین صفحات یعنی کاربر باید برای هر صفحهٔ تازه، مدل ذهنی را از نو بسازد — دقیقاً هزینه‌ای که الگوی یکسان empty-state حذفش می‌کند."));
bodyChildren.push(...figure("05-appointments.png", 4, "تقویم من — ساختار RTL درست، اما بدون راهنمای شروع در حالت خالی"));

bodyChildren.push(heading("۴.۴ ورود و شروع کار — جزئیات کوچک، اثر اول بزرگ", 2));
bodyChildren.push(body("صفحهٔ ورود تمیز، متمرکز و کم‌کنترل است و برای شروع کار، جعبهٔ «راه‌اندازی اولیه» شرطی طراحی شده که فقط پیش از initialized شدن سامانه نمایش داده می‌شود — تصمیم درستی است. دو اصلاح کوچک مانده است: نخست، placeholder فیلد نام کاربری انگلیسی است («e.g. manager») در یک رابط تمام‌فارسی (login.js خط ۸۱)؛ این تنها رشتهٔ انگلیسیِ تجربهٔ کاربر است و در گیت زبان کاربر هم قابل‌گرفتن است. دوم، متن راهنمای راه‌اندازی رمز نمایشی را در خودش دارد؛ در محیط دمو پذیرفتنی است، اما بهتر است این متن فقط در حالت demo-mode چاپ شود تا در نصب واقعی پیش از راه‌اندازی، رمز نمایشی برچیده نشده باقی بماند."));
bodyChildren.push(...figure("02-login.png", 1, "صفحهٔ ورود — متمرکز و کم‌کنترل؛ placeholder انگلیسی فیلد نام کاربری"));

bodyChildren.push(heading("۴.۵ سایدبار و مدیریت مرکز — گروه سنگین و ابهام تاشو", 2));
bodyChildren.push(body("سایدبار مدیر، ده آیتم گروه «مرکز» را پشت هم می‌چیند؛ در اسکرین‌شات، ستون ناوبری با آیتم‌های مدارس تا طرح درمان پر شده و بقایای گروه مرکز پایین‌تر از دید خارج شده است — یعنی کاربر مدیر برای رسیدن به تنظیمات یا پشتیبان‌گیری باید اسکرول ناوبری را حدس بزند یا با جست‌وجوی سراسری میان‌بر بزند. راه‌حل بدون جابه‌جایی اطلاعات، تقسیم گروه به دو زیرگروه معنایی است (مثلاً «مالی و اسناد» در برابر «تنظیمات و نگه‌داشت») که هم وزن بصری را متعادل می‌کند هم هدف‌یابی را از شمارش خطی به انتخاب دوسطحی تبدیل می‌کند. ابهام دکمهٔ تاشو (بند ۳) نیز در همین ناحیه رفع شود: آیکن chevron با tooltip و aria-label صریح («جمع‌کردن منوی ناوبری»)."));
bodyChildren.push(...figure("08-dashboard-manager.png", 7, "داشبورد مدیر — ناوبری کامل؛ گروه سنگین مرکز و عنوان تاریخی H1"));

bodyChildren.push(heading("۴.۶ نمای موبایل — ستون‌بندی درست، تراکم نوار بالا", 2));
bodyChildren.push(body("در عرض ۳۷۵ پیکسل، چیدمان به یک ستون سالم می‌شکند، هیچ سرریز افقی دیده نمی‌شود و کارت‌ها ترتیب خوانشی درست دارند؛ این پایهٔ واکنش‌گرایی سالم است. دو نکته باقی است: نوار بالای موبایل چهار کنترل هم‌زمان دارد (دکمهٔ کاربر، تغییر تم، breadcrumb و همبرگر) که در کنار عنوان تاریخی بزرگ صفحه، متراکم به نظر می‌رسد؛ و رفتار باز/بستهٔ منوی کشویی در پویش ما با یک کلیک به حالت نهایی پایدار نرسید — نشانهٔ آنکه حالت باز منو (aria-expanded، قفل اسکرول پس‌زمینه و انیمیشن) نیازمند یک بازبینی کوچک تست دستی است. به‌جز آن، درخت دسترس‌پذیری منوی کشویی گروه‌بندی و وضعیت expanded درست دارد."));
bodyChildren.push(...figure("09-mobile-dashboard.png", 8, "داشبورد مدیر در ۳۷۵ پیکسل — تک‌ستون سالم، نوار بالای متراکم", 220));
bodyChildren.push(...figure("10-mobile-nav.png", 9, "منوی کشویی موبایل — ساختار گروهی و درخت دسترس‌پذیری درست", 220));

bodyChildren.push(heading("۵. نقاط قوت مشاهده‌شده", 1));
bodyChildren.push(body("برای اینکه اقدام‌ها نسبت‌سنجی درستی داشته باشند، چهار قوت ساختاری هم ثبت شده است. نخست، معماری ناوبری: گروه‌بندی پنج‌گانهٔ نقش‌محور با فیلتر نقش در کد، و تبدیل تمیز همان ساختار به منوی کشویی موبایل — این اسکلت نیازی به تغییر ندارد و اصلاح‌ها باید درون همین چارچوب بمانند. دوم، راست‌به‌چپِ درست در سطح عمیق: تقویم، جدول‌ها و فرم‌ها جهت‌گیری صحیح دارند و ترتیب ستون‌های هفتگی از شنبه در راست شروع می‌شود، جزئیاتی که در اپ‌های فارسی اغلب اشتباه می‌شود."));
bodyChildren.push(body("سوم، empty-stateهای آموزش‌دهنده در دانش‌آموزان و داشبورد: پیام وضعیت + توضیح علت + دکمهٔ اقدام، همراه با تکرار دکمهٔ اصلی هم در نوار ابزار هم در بدنهٔ خالی — همین الگو فقط باید به تقویم و بانک تمرین‌ها تعمیم داده شود. چهارم، ابزارهای شناختی پشتیبان: جست‌وجوی سراسری با میان‌بر Ctrl/⌘+K در همهٔ صفحه‌ها در دسترس است، شمارهٔ نسخه در پای سایدبار رندر می‌شود (کاهش هزینهٔ گزارش باگ) و تغییر تم در دو نقطهٔ ثابت در دسترس است."));
bodyChildren.push(...figure("04-students.png", 3, "دانش‌آموزان — الگوی نمونهٔ حالت خالی سه‌جزئی (پیام، توضیح، اقدام)"));

bodyChildren.push(heading("۶. تحلیل ریشه‌ای — سه الگوی سیستمی", 1));
bodyChildren.push(body("پشت یافته‌های جزئی، سه الگوی تکرارشونده دیده می‌شود که رفع هرکدام یک کلاس مسئله را می‌بندد. الگوی اول، «فیلتر بدون معماری»: هر view نوار فیلتر خودش را دست‌ساز می‌چیند و نتیجه در بانک تمرین‌ها به شش گروه کنترل و دو دکمهٔ تکراری رسیده؛ همان‌طور که دورهای ممیزی قبلی برای card و chipFilter هلپر مشترک ساختند، یک بلوک فیلتر استاندارد (جست‌وجو + چیپ‌ها + مرتب‌سازی + یک پاک‌کن) این ناهماهنگی را از ریشه می‌بندد. الگوی دوم، «حالت خالی بی‌قاعده»: بعضی صفحه‌ها empty-state کامل دارند و بعضی فقط گرید خالی؛ یک قاعدهٔ سندمانند (هر لیست/گرید باید سه جزء پیام/توضیح/اقدام داشته باشد) با یک کامپوننت واحد قابل‌اعمال است."));
bodyChildren.push(body("الگوی سوم، «نام‌گذاری سه‌سر»: برای هر مکان، نام آیتم ناوبری، breadcrumb و H1 باید از یک منبع بیاید؛ ناهماهنگی داشبورد/کارنامهٔ من/تاریخ نمونهٔ زندهٔ این الگوست. این سه الگو توضیح می‌دهند چرا یافته‌ها پراکنده به نظر نمی‌رسند: همگی از نبود قرارداد مشترک در سه لایهٔ «فیلتر، حالت خالی، نام‌گذاری» می‌آیند، نه از بی‌توجهی نقطه‌ای."));

bodyChildren.push(heading("۷. توصیه‌های اولویت‌دار و برنامهٔ اقدام", 1));
bodyChildren.push(body("هشت اقدام زیر بر اساس نسبت «بار شناختیِ حذف‌شده بر هزینهٔ اجرا» اولویت‌بندی شده‌اند؛ سه اقدام نخست با حدود دو روز-فرد کار، پرمخاطب‌ترین سطح اپ را اصلاح می‌کنند. مالک پیشنهادی همهٔ اقدام‌ها تیم فرانت است و مبنای اعتبارسنجی، پویش تصویری تکرارشونده با همین روش است."));
bodyChildren.push(tableTitle("جدول ۳ — برنامهٔ اقدام پیشنهادی"));
bodyChildren.push(makeTable(
  ["اولویت", "اقدام", "محل", "تلاش"],
  [
    ["۱", "رفع رشتهٔ null رندرشده در بانک تمرین‌ها و گارد خروجی viewها در برابر فیلد ناموجود", "views/exercises.js", "ساعت‌ها"],
    ["۲", "ادغام سه لایهٔ فیلتر در یک نوار فیلتر واحد با یک دکمهٔ پاک‌کردن و حذف دکمهٔ تکراری", "views/exercises.js + بلوک فیلتر مشترک ui.js", "۱ روز"],
    ["۳", "نمایش بی‌واسطهٔ عدد در کارت‌های شاخص + حالت صفر صریح؛ بازبینی countUp", "views/dashboard.js و ui.js", "نیم روز"],
    ["۴", "empty-state راهنما با CTA برای تقویم خالی؛ سند قاعدهٔ حالت خالی سه‌جزئی", "views/appointments.js", "نیم روز"],
    ["۵", "یکسان‌سازی نام مکان‌ها در ناوبری، breadcrumb و H1 (داشبورد/کارنامهٔ من/تاریخ)", "app.js، dashboard.js", "ساعت‌ها"],
    ["۶", "تقسیم گروه ده‌عضوی «مرکز» به دو زیرگروه معنایی", "app.js (NAV و navGroupsFor)", "ساعت‌ها"],
    ["۷", "شفاف‌سازی دکمهٔ تاشو منو: آیکن chevron، tooltip و aria-label صریح", "app.js و CSS سایدبار", "ساعت‌ها"],
    ["۸", "فارسی‌سازی placeholder ورود + نمایش جعبهٔ راه‌اندازی فقط در حالت demo", "login.js", "ساعت‌ها"],
  ],
  [10, 42, 28, 20]
));
bodyChildren.push(body("معیار پذیرش پیشنهادی برای همهٔ اقدام‌ها یکسان است: پویش تصویری تکرارشوندهٔ همین گزارش (دو نقش، دو نما، نه صفحه) بدون یافتهٔ قرمز در سه الگوی بند ۶، به‌همراه حفظ همهٔ پین‌های تست موجود. اجرای اقدام ۲ پیشنهاد می‌شود پس از تجمیع هلپرهای فیلتر در یک ایتِرِیشن بررسی شود تا دو دکمهٔ تکراری به یک نقطهٔ واحد برسند.", { after: 240 }));

bodyChildren.push(heading("۸. پیوست — شناسنامهٔ پویش و یادداشت فنی", 1));
bodyChildren.push(body("محیط پویش: موتور محلی engine.mjs با مایگریشن‌های کامل (۱۴۱ فایل) و سه حساب نمایشی؛ نسخهٔ اپ ۱.۲۷.۱۱۵؛ مرورگر هدلس Chromium با نما ۱۴۴۰×۹۰۰ و ۳۷۵×۸۱۲. اسکرین‌شات‌های خام و این گزارش در مخزن کار ذخیره‌اند و فهرست شکل‌های سند در جدول ۴ آمده است."));
bodyChildren.push(tableTitle("جدول ۴ — فهرست شکل‌های سند"));
bodyChildren.push(makeTable(
  ["شکل", "صفحه", "نقش/نما"],
  [
    ["۱", "ورود", "ناشناس / دسکتاپ"],
    ["۲", "داشبورد درمانگر", "درمانگر / دسکتاپ"],
    ["۳", "دانش‌آموزان (حالت خالی)", "درمانگر / دسکتاپ"],
    ["۴", "تقویم من (خالی)", "درمانگر / دسکتاپ"],
    ["۵", "آمار من", "درمانگر / دسکتاپ"],
    ["۶", "بانک تمرین‌ها", "درمانگر / دسکتاپ"],
    ["۷", "داشبورد مدیر", "مدیر / دسکتاپ"],
    ["۸", "داشبورد موبایل", "مدیر / موبایل"],
    ["۹", "منوی کشویی موبایل", "مدیر / موبایل"],
  ],
  [12, 48, 40]
));
bodyChildren.push(body("یادداشت فنی حین پویش: اپ در نخستین اجرا روی «در حال بارگذاری…» قفل شد و ریشه‌یابی نشان داد مجموعهٔ باندل SPA در مخزن ناسازگار ثبت شده بود — الگوی بی‌لنگر «dist/» در .gitignore باندل‌های public/assets/dist را هم می‌بلعید و ایندکسِ ردیابی‌شده به چانک‌هایی ارجاع می‌داد که در گیت موجود نبودند. این باگ جدا از نقد UX، در کامیت «اصلاح خط‌مشی باندل کلاینت» رفع و از مسیر CI منتشر شد و رندر کامل اپ در همین پویش اثبات شد. شکل ۳ در حالت خالی ثبت شده چون دادهٔ نمایشی برای درمانگر صفر است و خود این حالت، موضوع نقد بند ۴.۲ و ۴.۳ است."));

const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: FA_FONT, size: 24, color: "000000", rightToLeft: true },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: FA_FONT, size: 32, bold: true, color: P.primary, rightToLeft: true },
        paragraph: { spacing: { before: 360, after: 160, line: 312 } },
      },
      heading2: {
        run: { font: FA_FONT, size: 28, bold: true, color: P.primary, rightToLeft: true },
        paragraph: { spacing: { before: 240, after: 120, line: 312 } },
      },
      heading3: {
        run: { font: FA_FONT, size: 24, bold: true, color: P.primary, rightToLeft: true },
        paragraph: { spacing: { before: 200, after: 100, line: 312 } },
      },
    },
  },
  sections: [
    {
      properties: {
        page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
      children: buildCoverR1RTL(coverConfig),
    },
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1417, right: 1701 },
        },
      },
      children: tocSection,
    },
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1417, right: 1701 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: { default: pageHeader() },
      footers: { default: pageFooter() },
      children: bodyChildren,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf);
  console.log("WROTE", OUT, buf.length, "bytes");
});
