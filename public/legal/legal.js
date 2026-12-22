(() => {
  const langs = ['en', 'tr', 'ar'];
  const requested = new URLSearchParams(location.search).get('lang');
  const initial = langs.includes(requested) ? requested : (langs.includes(navigator.language.slice(0, 2)) ? navigator.language.slice(0, 2) : 'en');
  function selectLanguage(lang, updateUrl) {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-language]').forEach(el => { el.hidden = el.dataset.language !== lang; });
    document.querySelectorAll('[data-lang]').forEach(el => { el.setAttribute('aria-pressed', String(el.dataset.lang === lang)); });
    document.querySelectorAll('[data-other]').forEach(el => {
      const url = new URL(el.getAttribute('href').split('?')[0], location.href);
      url.searchParams.set('lang', lang);
      el.href = url.href;
    });
    if (updateUrl) {
      const url = new URL(location.href);
      url.searchParams.set('lang', lang);
      history.replaceState(null, '', url);
    }
  }
  document.querySelectorAll('[data-lang]').forEach(el => el.addEventListener('click', () => selectLanguage(el.dataset.lang, true)));
  selectLanguage(initial, false);
})();
