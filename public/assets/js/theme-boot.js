(function () {
  try {
    // گیت ۶۲ hallmark: نشان‌گذاری «اسکریپت هست» — پنهانی‌های اولیه (.sidebar کشو) فقط زیر html.js معنا دارند
    document.documentElement.classList.add('js');
    var saved = localStorage.getItem('cs.theme');
    var sys = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = saved || sys;
  } catch (e) {}
})();
