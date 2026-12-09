const state = document.querySelector('#state');
function sync() {
  const name = localStorage.getItem('character') === 'youkai' ? 'youkai' : 'fairy';
  state.textContent = `当前形象：${name}`;
  for (const button of document.querySelectorAll('[data-action]:not([data-action="blink"])')) button.setAttribute('aria-pressed', String(button.dataset.action === name));
}
window.addEventListener('storage', sync);
window.addEventListener('focus', sync);
sync();
document.querySelector('main').addEventListener('click', async e => {
  const action = e.target.closest('button')?.dataset.action;
  if (!action) return;
  try { await window.__TAURI__.core.invoke('panel_action', {action}); }
  catch (err) { state.textContent = `操作失败：${err}`; }
});
