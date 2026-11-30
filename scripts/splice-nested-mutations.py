# Splice out the nested mutation helpers inside renderInterventionLibrary (now hoisted to module level)
# Boundaries: from the mutation comment to the list-section comment (kept).
import pathlib

P = pathlib.Path('/home/z/my-project/public/assets/js/views/intervention-library.js')
s = P.read_text(encoding='utf-8')

start_marker = "  /* ── mutationهای گردش — همه با تأیید/قفل دکمه و toastError برای گیت‌های فارسی سرور ── */"
end_marker = "  /* ── فهرست: کارت هر مدخل + دکمه‌های گردش بر اساس وضعیت و نقش ── */"

i = s.index(start_marker)
j = s.index(end_marker)
assert i < j, "marker order"

glue = (
    "  /* mutationهای گردش سطح ماژول شدند (submitEntry/publishEntry/supersedeEntry/openReviewModal/\n"
    "     openFeedbackInbox/openVersionsModal/openEditor) تا صفحهٔ مدخل (#/library/:key) و مودال بالینی\n"
    "     همان منبع را مصرف کنند — فهرست فقط نتیجهٔ هر mutation را با replaceEntry روی کارت پچ می‌کند */\n"
    "  const runListAction = (key, entry) => runReaderAction(key, entry, { onMutate: replaceEntry });\n"
    "\n"
)

s2 = s[:i] + glue + s[j:]
P.write_text(s2, encoding='utf-8')
print(f"spliced: removed {j - i} chars, inserted {len(glue)}")
