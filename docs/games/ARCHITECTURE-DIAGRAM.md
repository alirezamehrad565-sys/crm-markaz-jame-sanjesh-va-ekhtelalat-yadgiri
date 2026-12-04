# دیاگرام جامع معماری دسته‌بندی و توسعه بازی‌های شناختی

> دیاگرام معماری هدف است. نگاشت بازی‌های موجود در بخش‌هایی که نیازمند
> بررسی کد هستند، موقت علامت‌گذاری شده است.

``` mermaid
flowchart TB
    ROOT["ماژول تمرین‌های شناختی"]

    ROOT --> HOME["خانه تمرین‌ها"]
    ROOT --> DOMAINS["حوزه‌های شناختی"]
    ROOT --> ALL["همه فعالیت‌ها"]
    ROOT --> PLAN["برنامه تمرینی / تجویز"]
    ROOT --> REPORT["پیشرفت و گزارش"]

    HOME --> CONTINUE["ادامه تمرین"]
    HOME --> RX["تمرین‌های انتخاب‌شده درمانگر"]
    HOME --> FEATURED["پیشنهادها بر اساس هدف و عملکرد"]
    HOME --> DOMAIN_CARDS["کارت حوزه‌ها"]

    DOMAINS --> ATT["۱. توجه و تمرکز"]
    DOMAINS --> MEM["۲. حافظه"]
    DOMAINS --> EXEC["۳. کارکردهای اجرایی"]
    DOMAINS --> VIS["۴. ادراک دیداری و فضایی"]
    DOMAINS --> AUD["۵. پردازش شنیداری و کلامی"]
    DOMAINS --> SPEED["۶. سرعت پردازش و پاسخ"]
    DOMAINS --> REASON["۷. استدلال و مفاهیم"]
    DOMAINS --> MOTOR["۸. دیداری‌ـ‌حرکتی و هماهنگی"]

    ATT --> A1["هوشیاری"]
    ATT --> A2["توجه پایدار"]
    ATT --> A3["توجه انتخابی"]
    ATT --> A4["توجه تقسیم‌شده"]
    ATT --> A5["جابه‌جایی توجه"]
    ATT --> A6["جست‌وجوی دیداری"]
    ATT --> A7["توجه شنیداری"]

    MEM --> M1["حافظه کاری"]
    MEM --> M2["حافظه کوتاه‌مدت"]
    MEM --> M3["حافظه دیداری"]
    MEM --> M4["حافظه شنیداری/کلامی"]
    MEM --> M5["حافظه فضایی"]
    MEM --> M6["توالی و یادآوری"]

    EXEC --> E1["بازداری پاسخ"]
    EXEC --> E2["انعطاف‌پذیری شناختی"]
    EXEC --> E3["برنامه‌ریزی"]
    EXEC --> E4["حل مسئله"]
    EXEC --> E5["پایش خطا و تغییر قانون"]

    VIS --> V1["تمایز و تشخیص دیداری"]
    VIS --> V2["روابط و جهت‌یابی فضایی"]
    VIS --> V3["اسکن و سازمان‌دهی دیداری"]
    VIS --> V4["تکمیل دیداری و الگو"]

    AUD --> U1["تمایز شنیداری"]
    AUD --> U2["توالی شنیداری"]
    AUD --> U3["حافظه شنیداری"]
    AUD --> U4["پردازش واجی/زبانی"]

    SPEED --> S1["سرعت پردازش دیداری"]
    SPEED --> S2["سرعت پردازش شنیداری"]
    SPEED --> S3["زمان واکنش"]
    SPEED --> S4["دقت پاسخ سریع"]

    REASON --> R1["استدلال منطقی"]
    REASON --> R2["طبقه‌بندی و کشف قانون"]
    REASON --> R3["مفاهیم عددی و خط عددی"]
    REASON --> R4["محاسبه و پیش‌بینی"]

    MOTOR --> O1["هماهنگی چشم‌ـ‌دست"]
    MOTOR --> O2["کنترل حرکتی ظریف"]
    MOTOR --> O3["ردیابی دیداری"]

    subgraph CURRENT["بازی‌های فعلی — نگاشت اولیه"]
      G1["numline"]
      G2["gonogo"]
      G3["scan — تعریف دقیق بررسی شود"]
      G4["flanker"]
      G5["nback"]
      G6["stroop"]
      G7["schulte"]
      G8["corsi"]
      G9["span — نوع span بررسی شود"]
      G10["simon — نسخه دقیق بررسی شود"]
    end

    G1 -.-> R3
    G2 -.-> E1
    G2 -.-> A2
    G3 -.-> A6
    G4 -.-> A3
    G4 -.-> E1
    G5 -.-> M1
    G6 -.-> E1
    G6 -.-> A3
    G7 -.-> A6
    G7 -.-> S1
    G8 -.-> M5
    G8 -.-> M6
    G9 -.-> M2
    G9 -.-> M4
    G10 -.-> UNK["نیازمند بررسی کد و task"]

    subgraph CANDIDATES["منابع و مکانیک‌های کاندید — نیازمند بررسی"]
      P1["Pinball Recall"]
      P2["Track of Thought"]
      P3["Memory Matrix"]
      P4["Math Sprint"]
      P5["Synapse-Dojo — استخراج فهرست واقعی بازی‌ها"]
      P6["FreeFocusGames"]
      P7["Cognitive Training"]
      P8["Neuro-Forge"]
    end

    P1 -.-> M1
    P2 -.-> A4
    P3 -.-> M5
    P4 -.-> R3
    P5 -.-> REVIEW["استخراج و ارزیابی مکانیک‌ها"]
    P6 -.-> REVIEW
    P7 -.-> REVIEW
    P8 -.-> REVIEW

    subgraph UX["الگوی تجربه و ناوبری"]
      UHOME["خانه: ادامه / تجویز / حوزه‌ها / پیشنهاد"]
      UDOMAIN["صفحه حوزه: زیرمهارت + فعالیت‌ها"]
      UACT["صفحه فعالیت: هدف اصلی + اهداف ثانویه + کنترل‌ها"]
      USESSION["آموزش → تمرین → بازخورد → پایان"]
    end

    HOME --> UHOME
    DOMAINS --> UDOMAIN
    ALL --> UACT
    PLAN --> USESSION

    subgraph ADAPT["سازگاری و دشواری"]
      AGE["سن: فقط راهنمای زبان، محرک و کنترل"]
      PERF["عملکرد و پیش‌نیاز"]
      DIMS["قانون / توالی / شباهت محرک / سرعت / راهنمایی / پاسخ حرکتی"]
      LEVEL["سطح مناسب فعالیت"]
      AGE --> LEVEL
      PERF --> LEVEL
      DIMS --> LEVEL
    end

    subgraph DECISION["تصمیم مهندسی برای هر مکانیک"]
      AUDIT["بررسی task، کد، تست و ثبت داده"]
      LICENSE["بررسی مجوز، وابستگی، حریم خصوصی"]
      COMPARE["مقایسه کیفیت مکانیک و تجربه"]
      KEEP["حفظ"]
      ADAPT2["بهسازی"]
      MERGE["ترکیب"]
      REPLACE["جایگزینی کامل"]
      AUDIT --> LICENSE --> COMPARE
      COMPARE --> KEEP
      COMPARE --> ADAPT2
      COMPARE --> MERGE
      COMPARE --> REPLACE
    end

    CURRENT --> AUDIT
    CANDIDATES --> AUDIT

    subgraph CORE["لایه‌های محصول"]
      META["فراداده فعالیت‌ها و دسته‌ها"]
      MECHANIC["مکانیک و منطق task"]
      GAMEUX["صحنه، تصویر، انیمیشن، صدا"]
      SESSION["جلسه و ثبت عملکرد"]
      THERAPIST["تجویز و ابزار درمانگر"]
      DATA["گزارش و روند عملکرد"]
      META --> MECHANIC --> GAMEUX --> SESSION --> DATA
      THERAPIST --> SESSION
    end

    UACT --> META
    LEVEL --> MECHANIC
    DECISION --> MECHANIC
    USESSION --> SESSION

    subgraph MODES["پروفایل تجربه"]
      CLINIC["درمانی: بدون رتبه، بدون پیام شکست، فشار زمانی فقط در صورت توجیه"]
      MOTIVE["انگیزشی: روایت و پیشرفت غیررقابتی، بدون رتبه‌بندی کودکان"]
    end

    MODES --> GAMEUX
    MODES --> SESSION

    style ROOT fill:#153E50,color:#fff,stroke:#153E50
    style DOMAINS fill:#438C89,color:#fff,stroke:#438C89
    style DECISION fill:#E4AA46,color:#1b1b1b,stroke:#E4AA46
    style UNK fill:#fff0d6,color:#6b4a00,stroke:#c18a2b
```

## راهنمای خواندن

-   خط پیوسته: مسیر ناوبری یا وابستگی معماری.
-   خط‌چین: نگاشت موقت یا ارتباط مفهومی؛ نیازمند تأیید با کد.
-   «حوزه شناختی» دسته اصلی است؛ «زیرمهارت» هدف دقیق‌تر است؛ «بازی» روش
    اجرای تمرین است.
-   هر بازی می‌تواند به چند زیرمهارت مرتبط باشد، اما باید یک هدف اصلی
    داشته باشد.
-   تصمیم حفظ یا جایگزینی موتور پس از ارزیابی واقعی گرفته می‌شود، نه از
    پیش.
