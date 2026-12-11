(function () {
  if (window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches) {
    document.getElementById('install-guide').classList.add('hid');
  }
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }
})();
