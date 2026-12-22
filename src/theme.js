// Runs before the page is drawn, so dark mode never flashes white.
(() => {
  let theme;
  try { ({ theme } = JSON.parse(localStorage.getItem('hulur')) || {}); } catch { /* no saved choice */ }
  if (theme !== 'dark' && theme !== 'light') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
})();
