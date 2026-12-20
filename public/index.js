// Navigation shared by the original sample and community pages.
const links = [
  ['Explain a report','/'],
  ['Test library','/pages/html/results.html'],
  ['Health tips','/pages/html/community.html'],
  ['Plan a visit','/formValidation/038_Haris.html']
];
function navigation() {
  const nav = document.createElement('nav');
  for (const [label, url] of links) {
    const a = document.createElement('a');
    a.href = url;
    a.textContent = label;
    if (url === location.pathname) a.setAttribute('aria-current','page');
    nav.append(a);
  }
  return nav;
}
const topBar = document.createElement('header');
topBar.className = 'top';
topBar.innerHTML = '<div class="bar"><a class="brand" href="/"><img src="/assets/brand.svg" width="39" height="39" alt="">MedExplain<span>Rural</span></a></div>';
topBar.firstElementChild.append(navigation());
document.getElementById('sidebar-mount').replaceWith(topBar);
const footer = document.getElementById('footer-mount');
footer.className = 'bottom';
footer.removeAttribute('id');
footer.innerHTML = '<p>For education only. Discuss real results with a health worker.</p><a href="/">Explain your report →</a>';

window.MedExplainLazyCheck = () => {
  for (const image of document.querySelectorAll('img[data-src]')) {
    image.loading = 'lazy';
    image.src = image.dataset.src;
    image.removeAttribute('data-src');
  }
};
