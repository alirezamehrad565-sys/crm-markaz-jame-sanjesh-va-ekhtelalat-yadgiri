import { api } from './api.js';
import { el, icon, openModalAsync, toast, toastError } from './ui.js';
import { buildTaxonomyPicker } from './taxonomy.js';

let treeCache = null;

async function fetchFocusTree() {
  if (treeCache) return treeCache;
  const res = await api.get('/api/exercises/meta');
  const tree = res.data?.taxonomyTree ?? [];
  treeCache = tree.filter((p) => p.source === 'focus');
  return treeCache;
}

export async function fetchStudentFocus(studentId) {
  try {
    return (await api.get(`/api/students/${studentId}/focus`)).data ?? [];
  } catch {
    return [];
  }
}

export async function focusLabels() {
  const tree = await fetchFocusTree();
  const map = {};
  for (const px of tree) {
    for (const d of px.domains ?? []) {
      map[d.key] = d.fa;
      for (const lf of d.leaves ?? []) map[lf.key] = lf.fa;
    }
  }
  return map;
}

export function openFocusEditor({ student, onSaved }) {
  openModalAsync({
    title: `هدف‌های شناختی ${student.firstName} ${student.lastName}`,
    wide: true,
    loadingText: 'در حال بارگذاری درخت هدف‌ها…',
    load: async () => {
      const tree = await fetchFocusTree();
      if (!tree || tree.length === 0) {
        shell.close();
        toast('درخت طبقه‌بندی بارگذاری نشده است', 'warning');
        return null;
      }

      const current = await fetchStudentFocus(student.id);
      const focusSel = new Set(current);
      const tagSel = new Set();

      const picker = buildTaxonomyPicker({
        tree,
        focusSel,
        tagSel,
        maxFocus: 8,
        subjectFa: 'دانش‌آموز',
        selectedNote: 'پیشنهاد کارت‌ها با هدف‌های پروفایل هم‌راستا می‌شود',
        summaryHint: 'هدف‌های شناختی دانش‌آموز را انتخاب کنید — اختیاری؛ پایهٔ پیشنهادی بر پایهٔ داده‌های کارت در «ارسال تمرین»'
      });

      return {
        title: `هدف‌های شناختی ${student.firstName} ${student.lastName}`,
        wide: true,
        body: el('div', {}, picker.el),
        actions: [
          (close) => el('button', { class: 'btn btn--ghost', type: 'button', onclick: close }, 'انصراف'),
          (close) => {
            const saveBtn = el('button', { class: 'btn btn--primary', type: 'button' }, icon('check', 14), 'ذخیره');
            saveBtn.addEventListener('click', async () => {
              saveBtn.disabled = true;
              try {
                const res = await api.put(`/api/students/${student.id}/focus`, { focus_keys: [...focusSel] });
                toast('هدف‌های شناختی ذخیره شد', 'success');
                close();
                onSaved?.(res.data ?? []);
              } catch (err) {
                toastError(err);
                saveBtn.disabled = false;
              }
            });
            return saveBtn;
          }
        ]
      };
    }
  });
}
