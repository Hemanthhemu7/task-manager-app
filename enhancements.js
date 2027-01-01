/* TaskFlow v2.0 — Pomodoro Focus Timer, Insights Strip, Keyboard Shortcuts */
(function () {
  'use strict';
  let seconds = 25 * 60;
  let timerId = null;

  function findTasks() {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || k.startsWith('tf_v2_')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k));
        if (Array.isArray(v) && v.some((x) => x && typeof x === 'object' && ('completed' in x || 'done' in x || 'title' in x))) {
          return v;
        }
      } catch {}
    }
    return [];
  }

  function formatTimer(s) {
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const sec = String(s % 60).padStart(2, '0');
    return `${m}:${sec}`;
  }

  function renderStrip() {
    let strip = document.getElementById('tfV2Strip');
    if (!strip) {
      strip = document.createElement('section');
      strip.id = 'tfV2Strip';
      strip.className = 'tf-v2-strip';
      strip.setAttribute('aria-label', 'TaskFlow v2 Productivity Insights');
      document.body.insertBefore(strip, document.body.firstChild);
    }
    const tasks = findTasks();
    const total = tasks.length;
    const done = tasks.filter((t) => t.completed || t.done || t.status === 'Completed').length;
    const rate = total ? Math.round((done / total) * 100) : 0;
    const high = tasks.filter((t) => !t.completed && !t.done && /high|critical/i.test(String(t.priority || ''))).length;

    strip.innerHTML = `
      <div class="tf-v2-card">
        <div><small>Completion Rate</small><strong>${rate}%</strong></div>
        <div><small>Done / Total</small><strong>${done}/${total}</strong></div>
      </div>
      <div class="tf-v2-card">
        <div><small>High-Priority Active</small><strong>${high}</strong></div>
        <div><small>Shortcut</small><strong style="font-size:13px">N = New</strong></div>
      </div>
      <div class="tf-v2-card">
        <div><small>Focus Timer (Pomodoro)</small><strong id="tfPomoDisplay">${formatTimer(seconds)}</strong></div>
        <div style="display:flex;gap:6px">
          <button type="button" class="tf-pomo-btn primary" id="tfPomoToggle">${timerId ? 'Pause' : 'Start'}</button>
          <button type="button" class="tf-pomo-btn" id="tfPomoReset">Reset</button>
        </div>
      </div>
    `;

    strip.querySelector('#tfPomoToggle').addEventListener('click', () => {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      } else {
        timerId = setInterval(() => {
          if (seconds > 0) {
            seconds -= 1;
            const d = document.getElementById('tfPomoDisplay');
            if (d) d.textContent = formatTimer(seconds);
          } else {
            clearInterval(timerId);
            timerId = null;
            alert('Focus session complete! Take a 5-minute break.');
          }
        }, 1000);
      }
      renderStrip();
    });

    strip.querySelector('#tfPomoReset').addEventListener('click', () => {
      if (timerId) { clearInterval(timerId); timerId = null; }
      seconds = 25 * 60;
      renderStrip();
    });
  }

  function injectFab() {
    if (document.getElementById('tfFabBar')) return;
    const bar = document.createElement('div');
    bar.id = 'tfFabBar';
    bar.className = 'tf-fab-bar';
    const themeBtn = document.createElement('button');
    themeBtn.type = 'button';
    themeBtn.className = 'tf-fab';
    themeBtn.textContent = '🌙 Theme';
    themeBtn.addEventListener('click', () => {
      const dark = document.documentElement.classList.toggle('tf-dark');
      localStorage.setItem('tf_v2_theme', dark ? 'dark' : 'light');
    });
    bar.appendChild(themeBtn);
    document.body.appendChild(bar);
    if (localStorage.getItem('tf_v2_theme') === 'dark') {
      document.documentElement.classList.add('tf-dark');
    }
  }

  function boot() {
    renderStrip();
    injectFab();
    window.addEventListener('storage', renderStrip);
    document.addEventListener('click', () => setTimeout(renderStrip, 120));
    document.addEventListener('keydown', (e) => {
      if (e.key.toLowerCase() === 'n' && !/input|textarea|select/i.test(document.activeElement?.tagName || '')) {
        const input = document.querySelector('input[type="text"], input:not([type])');
        if (input) { e.preventDefault(); input.focus(); }
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
