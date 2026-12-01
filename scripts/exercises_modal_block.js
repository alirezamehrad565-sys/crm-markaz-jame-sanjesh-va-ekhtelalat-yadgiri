  async function openExerciseModal(mode, ex = null) {
    const isEdit = mode === 'edit';
    if (!TAX_TREE.length) await loadMeta();
    const picked = [];
    const tagSel = isEdit ? new Set(ex.tags.map((t) => t.id)) : new Set();
    const focusSel = isEdit ? new Set(Array.isArray(ex.focus) ? ex.focus : []) : new Set();
    const audienceSel = isEdit ? new Set(Array.isArray(ex.audience) ? ex.audience : []) : new Set();
    const inp = (base, crExtra, edVal) => el('input', { ...base, ...(isEdit ? { value: edVal } : crExtra) });
    const area = (base, crExtra, edVal) => el('textarea', isEdit ? base : { ...base, ...crExtra }, ...(isEdit ? [edVal ?? ''] : []));
    const title = inp({ class: 'input', maxlength: 150 }, { placeholder: 'مثلاً: تمرین حروف نقطه‌دار — پایهٔ دوم', 'aria-label': 'عنوان تمرین' }, ex?.title);
    const desc = area({ class: 'textarea', rows: 3, maxlength: 2000 }, { placeholder: 'راهنمای اجرا برای خانواده (اختیاری — در پیام بات هم می‌آید)', 'aria-label': 'توضیح برای خانواده' }, ex?.description ?? '');
    const duration = inp({ class: 'input', type: 'number', min: '1', max: '600', placeholder: 'مثلاً ۱۵ — اختیاری' }, { 'aria-label': 'مدت تقریبی اجرا (دقیقه)' }, ex?.durationMinutes ?? '');
    const method = area({ class: 'textarea', rows: 5, maxlength: 4000, placeholder: 'مراحل اجرا را به ترتیب و با جمله‌های عملی بنویس.' }, { 'aria-label': 'روش اجرا' }, ex?.method ?? '');
    const materials = inp({ class: 'input', maxlength: 500, placeholder: 'مثلاً: کارت واژه، دفتر، مداد رنگی — اختیاری' }, { 'aria-label': 'وسایل مورد نیاز' }, ex?.materials ?? '');
    const easier = area({ class: 'textarea', rows: 2, maxlength: 1000, placeholder: 'فقط تغییرات قابل اجرای واقعی را ثبت کن.' }, { 'aria-label': 'ساده‌تر کردن تمرین' }, ex?.easier ?? '');
    const harder = area({ class: 'textarea', rows: 2, maxlength: 1000, placeholder: 'فقط تغییرات قابل اجرای واقعی را ثبت کن.' }, { 'aria-label': 'دشوارتر کردن تمرین' }, ex?.harder ?? '');
    const execNote = area({ class: 'textarea', rows: 2, maxlength: 1000, placeholder: 'اختیاری' }, { 'aria-label': 'نکتهٔ اجرایی' }, ex?.executionNote ?? '');
    const audienceChips = el('div', { class: 'exb-fmtchips', role: 'group', 'aria-label': 'مخاطب تمرین' },
      ...Object.entries(AUDIENCE_LABELS).map(([k, label]) =>
        el('button', {
          type: 'button',
          class: `exb-fmtchip${audienceSel.has(k) ? ' is-active' : ''}`,
          'aria-pressed': String(audienceSel.has(k)),
          onclick: (e) => {
            const btn = e.currentTarget;
            const on = audienceSel.has(k);
            if (on) audienceSel.delete(k); else audienceSel.add(k);
            btn.classList.toggle('is-active', !on);
            btn.setAttribute('aria-pressed', String(!on));
          }
        }, label)
      )
    );
    const link = isEdit
      ? el('input', { class: 'input', dir: 'ltr', maxlength: 500, placeholder: 'https://example.com/game — اختیاری', value: ex.externalUrl ?? '' })
      : el('input', { class: 'input', dir: 'ltr', maxlength: 500, placeholder: 'https://example.com/game — لینک بازی/تمرین آنلاین (اختیاری)', 'aria-label': 'لینک بازی یا تمرین آنلاین' });
    let fmtValue = 'worksheet';
    const fmtChips = isEdit ? null : el(
      'div',
      { class: 'exb-fmtchips', role: 'radiogroup', 'aria-label': 'نوع کارت' },
      ...Object.entries(FORMAT_LABELS).map(([k, label]) =>
        el(
          'button',
          {
            type: 'button',
            class: `exb-fmtchip${k === fmtValue ? ' is-active' : ''}`,
            role: 'radio',
            'aria-checked': String(k === fmtValue),
            title: 'در طرح درمان به کارتِ «' + label + '» تبدیل می‌شود',
            onclick: (e) => {
              fmtValue = k;
              e.currentTarget.parentElement.querySelectorAll('.exb-fmtchip').forEach((c) => {
                c.classList.remove('is-active');
                c.setAttribute('aria-checked', 'false');
              });
              e.currentTarget.classList.add('is-active');
              e.currentTarget.setAttribute('aria-checked', 'true');
            }
          },
          icon(FORMAT_ICONS[k] ?? 'file', 15),
          label
        )
      )
    );
    const fmt = isEdit
      ? el(
          'select',
          { class: 'select' },
          ...Object.entries(FORMAT_LABELS).map(([value, label]) =>
            el('option', { value, selected: ex.format === value }, label)
          )
        )
      : null;
    const pub = isEdit
      ? el(
          'select',
          { class: 'select' },
          el('option', { value: '1', selected: ex.published ? 'selected' : undefined }, 'منتشرشده — در بات دیده می‌شود'),
          el('option', { value: '0', selected: !ex.published ? 'selected' : undefined }, 'پیش‌نویس — فقط پنل')
        )
      : null;
    const visSel = el(
      'select',
      { class: 'select', 'aria-label': 'دید کارت' },
      el('option', { value: 'public', selected: isEdit ? (ex.visibility !== 'private' ? 'selected' : undefined) : 'selected' }, 'عمومی — همهٔ همکاران'),
      el('option', { value: 'private', selected: isEdit && ex.visibility === 'private' ? 'selected' : undefined }, 'خصوصی — فقط من و مدیر')
    );
    const myStaffId = session.user?.staffId ?? '';
    const activeStaff = staffList.filter((s) => s.active === undefined || s.active === 1 || s.active === true);
    const ownerSel = activeStaff.length > 0
      ? el(
          'select',
          { class: 'select' },
          ...activeStaff.map((s) => el('option', { value: s.id, selected: s.id === myStaffId ? 'selected' : undefined }, s.fullName))
        )
      : el('select', { class: 'select' }, el('option', { value: myStaffId, selected: 'selected' }, session.user?.displayName ?? '—'));
    let coOptions = activeStaff.filter((s) => s.id && s.id !== (isEdit ? ex.createdBy : myStaffId));
    if (isEdit && ex.coCreatedBy && !coOptions.some((s) => s.id === ex.coCreatedBy)) {
      const known = staffList.find((s) => s.id === ex.coCreatedBy);
      coOptions.unshift({ id: ex.coCreatedBy, fullName: known?.fullName ?? ex.coCreatedBy });
    }
    const coSel = el(
      'select',
      { class: 'select' },
      el('option', { value: '', selected: isEdit && !ex.coCreatedBy }, '— بدون هم‌ساز (امتیاز کامل)'),
      ...coOptions.map((s) => el('option', { value: s.id, selected: isEdit && s.id === ex.coCreatedBy }, s.fullName))
    );
    const canOwn = isEdit && (ex.createdBy === session.user?.staffId || session.user?.role === 'manager');
    const isManager = session.user?.role === 'manager';
    let closeEdit = null;
    let reassignToggle = null;
    let reassignPanel = null;
    let creatorChip = null;
    let currentOwnerName = '';
    if (isEdit) {
      currentOwnerName = staffList.find((s) => s.id === ex.createdBy)?.fullName ?? 'نامشخص';
      creatorChip = el(
        'span',
        { class: `staff-chip exb-owner ${hueClass(ex.createdBy)}`, title: `سازندهٔ فعلی: ${currentOwnerName}` },
        hueDot(ex.createdBy, 9),
        `سازندهٔ فعلی: ${currentOwnerName}`
      );
    }
    if (isEdit && isManager) {
      const targets = staffList.filter(
        (s) => s.id !== ex.createdBy && (s.active === undefined || s.active === 1 || s.active === true)
      );
      const reSel = el(
        'select',
        { class: 'select' },
        ...targets.map((s) => el('option', { value: s.id }, s.fullName))
      );
      const reReason = el('input', {
        class: 'input',
        maxlength: 200,
        placeholder: 'دلیل انتقال (اختیاری — در تاریخ حسابرسی ثبت می‌شود)'
      });
      const reConfirm = el('button', { class: 'btn btn--primary btn--sm', type: 'button' }, 'ثبت انتقال مالکیت');
      reConfirm.addEventListener('click', async () => {
        if (!reSel.value) {
          toast('اول همکار مقصد را انتخاب کنید', 'warning');
          reSel.focus();
          return;
        }
        reConfirm.disabled = true;
        try {
          const res = await api.post(`/api/exercises/${ex.id}/reassign`, {
            staffId: reSel.value,
            reason: reReason.value.trim() || undefined
          });
          if (res?.unchanged === true) {
            toast('سازندهٔ تمرین از قبل همین شخص است', 'info');
            reassignPanel.hidden = true;
            return;
          }
          toast(`مالکیت کارت به ${staffNames.get(reSel.value) ?? reSel.value} منتقل شد`, 'success');
          closeEdit?.();
          ctl.patch(res.data);
        } catch (err) {
          toastError(err);
        } finally {
          reConfirm.disabled = false;
        }
      });
      reassignToggle = el(
        'button',
        {
          class: 'btn btn--ghost btn--sm',
          type: 'button',
          'aria-expanded': 'false',
          onclick: () => {
            const willOpen = reassignPanel.hidden;
            reassignPanel.hidden = !willOpen;
            reassignToggle.setAttribute('aria-expanded', String(willOpen));
            if (willOpen && reSel.value === '') reSel.focus();
          }
        },
        icon('users', 14),
        'انتقال مالکیت به همکار…'
      );
      reassignPanel = el(
        'div',
        { class: 'exb-reassign', hidden: true },
        targets.length > 0
          ? [
              el(
                'div',
                { class: 'exb-reassign__row' },
                el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'همکار مقصد'), reSel),
                el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'دلیل (اختیاری)'), reReason)
              ),
              el(
                'div',
                { class: 'exb-reassign__act' },
                reConfirm,
                el('span', { class: 'cell-sub' }, 'امتیاز تولید محتوا از این پس به نام همکار مقصد ثبت می‌شود')
              )
            ]
          : [el('span', { class: 'cell-sub' }, 'همکار فعالی برای انتقال مالکیت وجود ندارد')]
      );
    }
    const freeTagPicker = buildFreeTagPicker(tags, tagSel);
    const taxonomyPicker = buildTaxonomyPicker({ tree: TAX_TREE, focusSel, tagSel });
    let progressLine = null;
    let dropzoneWrap = null;
    if (!isEdit) {
      let chips = null;
      dropzoneWrap = buildDropzone((list) => {
        for (const file of list) {
          try {
            validateLocalFile(file);
          } catch (err) {
            toastError(err);
            continue;
          }
          if (picked.length >= LIMITS.maxFilesPerUpload) {
            toast(`حداکثر ${fa(LIMITS.maxFilesPerUpload)} فایل در هر بار بارگذاری`, 'warning');
            break;
          }
          picked.push(file);
        }
        if (picked.length > 0 && !title.value.trim()) {
          title.value = (picked[0].name || '').replace(/\.[^.]+$/, '');
        }
        chips.refresh();
      });
      chips = buildPickedChips(picked);
      dropzoneWrap.append(chips);
      progressLine = el('div', { class: 'exb-progress', style: { display: 'none' } });
      dropzoneWrap.append(progressLine);
    }
    const taxSection = formSection(2, 'طبقه‌بندی کارت — درخت واحد', isEdit
      ? 'هم‌زمان در چهار ستون: پردازش اطلاعات، کارکردهای اجرایی، اختلال‌ها و پایه تحصیلی — انتخاب خانواده یعنی همهٔ برچسب‌های عضو'
      : 'هم‌زمان در چهار ستون: پردازش اطلاعات، کارکردهای اجرایی، اختلال‌ها و پایه تحصیلی — انتخاب خانواده یعنی همهٔ برچسب‌های عضو؛ کارتِ طبقه‌بندی‌شده در طرح درمان و پیکر هدفمند پیدا می‌شود', [
      el('div', { class: 'field span-2' }, taxonomyPicker.el),
      el('div', { class: 'field span-2 exb-taxfree' }, el('div', { class: 'field__label' }, 'برچسب دلخواه — جستجوی سریع (عضو درخت نیست)'), freeTagPicker)
    ]);
    const contentTail = [
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'مدت تقریبی اجرا (دقیقه — اختیاری)'), duration),
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'وسایل مورد نیاز (اختیاری)'), materials),
      el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'روش اجرا (اختیاری)'), method),
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'ساده‌تر کردن تمرین (اختیاری)'), easier),
      el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'دشوارتر کردن تمرین (اختیاری)'), harder),
      el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'نکتهٔ اجرایی (اختیاری)'), execNote)
    ];
    const bodyEl = el(
      'div',
      { class: 'exb-form' },
      isEdit
        ? formSection(1, 'هویت کارت', 'عنوان، نوع کارت و وضعیت انتشار', [
            el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'عنوان کارت', el('span', { class: 'req' }, ' *')), title),
            el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'نوع کارت (در طرح درمان)'), fmt),
            el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'انتشار'), pub),
            canOwn ? el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'دید'), visSel) : null,
            el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'هم‌ساز کارت (سازندهٔ دوم)'), coSel,
              el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } },
                'اختیاری — با انتخاب همکار، امتیاز تولید محتوا بین سازندهٔ اصلی و او نصف می‌شود')),
            el('div', { class: 'field span-2' },
              el('label', { class: 'field__label' }, 'سازندهٔ کارت'),
              el('div', { class: 'exb-ownerfield__row' }, creatorChip, reassignToggle),
              reassignPanel,
              el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } },
                `امتیاز تولید محتوا به نام ${currentOwnerName} ثبت می‌شود — ویرایش عادی مالکیت را تغییر نمی‌دهد`))
          ])
        : formSection(1, 'هویت کارت', 'عنوان و نوع کارت — هر کارت در طرح درمان به یک کارت جلسه تبدیل می‌شود', [
            el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'عنوان کارت', el('span', { class: 'req' }, ' *')), title,
              el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'عنوان تمرین را کوتاه و مشخص بنویس — اگر خالی بماند، از نام اولین فایل پر می‌شود')),
            el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'نوع کارت (در طرح درمان)'), fmtChips),
            el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'سازندهٔ کارت — امتیاز به نام او'), ownerSel,
              el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'روی دستگاه مشترک، نام واقعی سازنده را انتخاب کنید')),
            el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'هم‌ساز کارت (سازندهٔ دوم)'), coSel,
              el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'اختیاری — با انتخاب همکار، امتیاز تولید محتوا بین دو نفر نصف می‌شود')),
            el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'دید'), visSel,
              el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'خصوصی: در بانک تمرین‌ها و انتخابگر فقط شما و مدیر می‌بینید؛ بات/خانواده هرگز'))
          ]),
      taxSection,
      formSection(3, 'محتوای تمرین', isEdit
        ? 'لینک آنلاین، مخاطب و شناسنامهٔ اجرا — بخش‌های اختیاری در شناسنامه فقط اگر محتوا داشته باشند نمایش داده می‌شوند'
        : 'فایل، لینک آنلاین، مخاطب و شناسنامهٔ اجرا — بخش‌های اختیاری در شناسنامه فقط اگر محتوا داشته باشند نمایش داده می‌شوند', [
        ...(isEdit ? [
          el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'لینک بازی/تمرین آنلاین (اختیاری)'), link,
            el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'لینک بازی روی سرویس بیرونی — در پیام بلهٔ خانواده و پروفایل با دکمهٔ بازی باز می‌شود — برای خالی‌کردن، خالی بگذارید')),
          el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'توضیح برای خانواده'), desc),
          el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'مخاطب تمرین (اختیاری)'), audienceChips)
        ] : [
          el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'فایل‌های تمرین (اختیاری — تصویر/PDF/سند، حداکثر ۱۰ فایل)'), dropzoneWrap),
          el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'لینک بازی/تمرین آنلاین (اختیاری)'), link,
            el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'روی کارت‌های بازی — در پیام بلهٔ خانواده و پروفایل با دکمهٔ بازی باز می‌شود')),
          el('div', { class: 'field' }, el('label', { class: 'field__label' }, 'توضیح برای خانواده (اختیاری)'), desc),
          el('div', { class: 'field span-2' }, el('label', { class: 'field__label' }, 'مخاطب تمرین (اختیاری)'), audienceChips,
            el('div', { class: 'cell-sub', style: { marginTop: 'var(--sp-1)' } }, 'مخاطب را فقط در صورت تناسب واقعی انتخاب کن — بدون مقدار، فیلتر مخاطب نمایش داده نمی‌شود'))
        ]),
        ...contentTail
      ])
    );
    const saveBtn = el('button', { class: 'btn btn--primary', ...(isEdit ? {} : { type: 'button' }), onclick: onSave }, isEdit ? 'ذخیره' : 'افزودن کارت');
    async function onSave(e) {
      const btn = e.currentTarget;
      if (!isEdit && btn.disabled) return;
      if (title.value.trim().length < 2) {
        toast('عنوان کارت حداقل ۲ نویسه است', 'warning');
        title.focus();
        return;
      }
      if (isEdit && btn.disabled) return;
      btn.disabled = true;
      try {
        const core = {
          title: title.value.trim(),
          description: desc.value.trim() || null,
          external_url: link.value.trim() || null,
          tag_ids: [...tagSel],
          focus: [...focusSel],
          audience: [...audienceSel],
          duration_minutes: duration.value ? Number(duration.value) : null,
          method: method.value.trim() || null,
          materials: materials.value.trim() || null,
          easier: easier.value.trim() || null,
          harder: harder.value.trim() || null,
          execution_note: execNote.value.trim() || null,
          co_created_by: coSel.value || null
        };
        if (isEdit) {
          const patch = { ...core, format: fmt.value, published: pub.value === '1' };
          if (canOwn) patch.visibility = visSel.value;
          const res = await api.patch(`/api/exercises/${ex.id}`, patch);
          toast('کارت به‌روزرسانی شد', 'success');
          closeEdit?.();
          ctl.patch(res.data);
          syncCounts();
        } else {
          const created = await api.post('/api/exercises', {
            ...core,
            format: fmtValue,
            published: true,
            visibility: visSel.value,
            owner_staff_id: ownerSel.value || null
          });
          const newId = created?.data?.id;
          let uploadFailed = false;
          if (picked.length > 0 && newId) {
            try {
              progressLine.style.display = '';
              await uploadFiles(newId, picked, (i, tot, name, pct) => {
                progressLine.textContent = `در حال بارگذاری ${fa(i)} از ${fa(tot)} — ${name} (${fa(pct)}٪)`;
              });
            } catch (err) {
              uploadFailed = true;
              toastError(new Error(`کارت ثبت شد اما بارگذاری فایل‌ها ناموفق بود — از دکمهٔ «فایل‌ها» دوباره تلاش کنید (${err.message})`));
            }
          }
          if (!uploadFailed) toast('کارت آماده ساخته شد', 'success');
          close();
          state.page = 1;
          syncCounts();
          ctl.quietSync();
        }
      } catch (err) {
        toastError(err);
      } finally {
        btn.disabled = false;
      }
    }
    openModal({
      title: isEdit ? 'ویرایش کارت آماده' : 'کارت آمادهٔ جدید',
      body: isEdit ? (close) => { closeEdit = close; return bodyEl; } : bodyEl,
      wide: true,
      actions: [
        (close) => el('button', { class: 'btn btn--ghost', onclick: close }, 'انصراف'),
        () => saveBtn
      ]
    });
  }

  async function openCreateModal() {
    return openExerciseModal('create');
  }

  async function openEditModal(ex) {
    return openExerciseModal('edit', ex);
  }
