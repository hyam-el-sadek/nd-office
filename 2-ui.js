// واجهة 2D: لوحة المهام، اليوم، العملاء، الفريق، الإعدادات، والنوافذ
import { DEPTS, STATUSES, STAGES, STATUS_COLOR, memberDept, memberById, memberName, fmtDate, todayISO, openTasksFor, activityForMember, stats } from './store.js';

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function canEdit(app) {
  return app.role.kind === 'owner';
}

export function visibleTasks(app) {
  const st = app.state;
  if (app.role.kind === 'owner') return st.tasks;
  if (app.role.kind === 'member') return st.tasks.filter(t => t.ownerId === app.role.memberId);
  if (app.role.kind === 'client') {
    const p = st.projects.find(x => x.id === app.role.projectId);
    if (!p) return [];
    return st.tasks.filter(t => t.project === p.name);
  }
  return [];
}

function lateBadge(t) {
  return dueClass(t) === 'late' ? '<span class="due late">متأخرة</span>' : '';
}

function dueClass(t) {
  if (t.status === 'مكتملة') return '';
  const today = todayISO();
  if (t.due && t.due < today) return 'late';
  if (t.due === today) return 'today';
  return '';
}

function memberChip(app, id) {
  const m = memberById(app.state, id);
  if (!m) return '<span class="owner-chip none">غير مسند</span>';
  const d = DEPTS[memberDept(m)];
  return `<span class="owner-chip" style="--c:${d.color}">${esc(m.name)}</span>`;
}

function statusChip(t) {
  return `<span class="status-chip" style="--c:${STATUS_COLOR[t.status] || '#666'}">${esc(t.status)}</span>`;
}

// ---------- المكتب ----------
export function renderOfficeStats(app) {
  const s = stats(app.state);
  const box = document.getElementById('officeStats');
  if (!box) return;
  box.innerHTML = `
    <div class="stat"><b>${s.open}</b><span>مهمة مفتوحة</span></div>
    <div class="stat late"><b>${s.overdue}</b><span>متأخرة</span></div>
    <div class="stat"><b>${s.dueToday}</b><span>مطلوبة اليوم</span></div>
    <div class="stat review"><b>${s.review}</b><span>بانتظار المراجعة</span></div>
    <div class="stat done"><b>${s.done}</b><span>مكتملة</span></div>`;
}

// ---------- لوحة المهام ----------
export function renderBoard(app) {
  const box = document.getElementById('view-board');
  if (!box) return;
  const tasks = visibleTasks(app);
  const editable = canEdit(app) || app.role.kind === 'member';
  const cols = STATUSES.map(st => {
    const list = tasks.filter(t => t.status === st);
    const cards = list.map(t => `
      <article class="task-card ${dueClass(t)}" data-act="open-task" data-id="${t.id}">
        <div class="tc-top">
          ${statusChip(t)}
          ${t.due ? `<span class="due ${dueClass(t)}">${esc(fmtDate(t.due))}</span>` : ''}
        </div>
        <h4>${esc(t.title)}</h4>
        <p class="tc-proj">${esc(t.project || 'بدون مشروع')}</p>
        ${t.output ? `<p class="tc-out">المخرج: ${esc(t.output)}</p>` : ''}
        <div class="tc-foot">${memberChip(app, t.ownerId)}</div>
      </article>`).join('');
    return `
      <div class="col" data-col="${esc(st)}">
        <header><span class="dot" style="background:${STATUS_COLOR[st]}"></span>${esc(st)} <b>${list.length}</b></header>
        <div class="col-body">${cards || '<p class="empty">مفيش مهام هنا</p>'}</div>
      </div>`;
  }).join('');

  box.innerHTML = `
    <div class="view-head">
      <div>
        <h2>لوحة المهام</h2>
        <p class="muted">${app.role.kind === 'client' ? 'انت شايف مهام مشروعك بس' : 'كل مهمة لها مسؤول واحد عن التسليم'}</p>
      </div>
      ${editable ? '<button class="btn primary" data-act="new-task">+ مهمة جديدة</button>' : ''}
    </div>
    <div class="board">${cols}</div>`;
}

// ---------- اليوم ----------
export function renderToday(app) {
  const box = document.getElementById('view-today');
  if (!box) return;
  const tasks = visibleTasks(app);
  const today = todayISO();
  const open = tasks.filter(t => t.status !== 'مكتملة');
  const overdue = open.filter(t => t.due && t.due < today);
  const dueToday = open.filter(t => t.due === today);
  const waiting = tasks.filter(t => t.status === 'بانتظار المراجعة' || t.needsOwner);

  const row = (t) => `
    <li data-act="open-task" data-id="${t.id}">
      <div class="tl-main">
        <strong>${esc(t.title)}</strong>
        <span class="muted">${esc(t.project || 'بدون مشروع')} · ${esc(memberName(app.state, t.ownerId))}</span>
      </div>
      <div class="tl-side">
        ${statusChip(t)}
        ${t.due ? `<span class="due ${dueClass(t)}">${esc(fmtDate(t.due))}</span>` : ''}
      </div>
    </li>`;

  box.innerHTML = `
    <div class="view-head"><div><h2>لوحة اليوم</h2><p class="muted">${esc(fmtDate(today))} — اللي متأخر، اللي مطلوب النهارده، واللي مستني قرارك</p></div></div>
    <div class="today-grid">
      <section class="panel">
        <h3 class="p-late">متأخر (${overdue.length})</h3>
        <ul class="task-list">${overdue.map(row).join('') || '<li class="empty">مفيش حاجة متأخرة 👌</li>'}</ul>
      </section>
      <section class="panel">
        <h3 class="p-today">مطلوب النهارده (${dueToday.length})</h3>
        <ul class="task-list">${dueToday.map(row).join('') || '<li class="empty">مفيش حاجة مستحقة النهارده</li>'}</ul>
      </section>
      <section class="panel">
        <h3 class="p-review">مستني قرارك (${waiting.length})</h3>
        <ul class="task-list">
          ${waiting.map(t => `
            <li>
              <div class="tl-main">
                <strong>${esc(t.title)}</strong>
                <span class="muted">${esc(memberName(app.state, t.ownerId))} · ${esc(t.output || 'بدون مخرج محدد')}</span>
              </div>
              <div class="tl-side">
                ${app.role.kind === 'owner' ? `
                  <button class="btn tiny ok" data-act="approve" data-id="${t.id}">اعتماد</button>
                  <button class="btn tiny warn" data-act="sendback" data-id="${t.id}">رجّع للتنفيذ</button>` : statusChip(t)}
              </div>
            </li>`).join('') || '<li class="empty">مفيش حاجة مستنية قرارك</li>'}
        </ul>
      </section>
    </div>`;
}

// ---------- العملاء المحتملون ----------
export function renderLeads(app) {
  const box = document.getElementById('view-leads');
  if (!box) return;
  if (app.role.kind !== 'owner') {
    box.innerHTML = `<div class="view-head"><div><h2>العملاء المحتملون</h2></div></div>
      <p class="panel muted">سجل العملاء المحتملين متاح للمالكة بس.</p>`;
    return;
  }
  const leads = app.state.leads;
  const rows = leads.map(l => `
    <tr data-act="open-lead" data-id="${l.id}">
      <td><strong>${esc(l.name)}</strong><div class="muted small">${esc(l.business || '')}</div></td>
      <td><span class="stage" data-stage="${esc(l.stage)}">${esc(l.stage)}</span></td>
      <td>${l.lastContact ? esc(fmtDate(l.lastContact)) : '<span class="muted">لسه</span>'}</td>
      <td>${esc(l.nextAction || '—')}<div class="muted small">${l.nextActionDate ? esc(fmtDate(l.nextActionDate)) : ''}</div></td>
      <td>${esc(l.value || '—')}</td>
    </tr>`).join('');
  box.innerHTML = `
    <div class="view-head">
      <div><h2>سجل العملاء المحتملين</h2><p class="muted">المرحلة، آخر تواصل، والإجراء الجاي بموعده</p></div>
      <button class="btn primary" data-act="new-lead">+ عميل محتمل</button>
    </div>
    <div class="panel table-wrap">
      <table class="leads-table">
        <thead><tr><th>الاسم</th><th>المرحلة</th><th>آخر تواصل</th><th>الإجراء الجاي</th><th>القيمة</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="5" class="empty">مفيش عملاء مسجلين</td></tr>'}</tbody>
      </table>
    </div>`;
}

// ---------- الفريق ----------
export function renderTeam(app) {
  const box = document.getElementById('view-team');
  if (!box) return;
  const st = app.state;
  const cards = st.members.map(m => {
    const open = openTasksFor(st, m.id);
    const last = activityForMember(st, m.id);
    return `
      <article class="member-card" data-act="open-member" data-id="${m.id}">
        <div class="mc-head">
          <div class="avatar" style="--c:${DEPTS[memberDept(m)].color}">${esc(m.name.trim().charAt(0))}</div>
          <div>
            <h3>${esc(m.name)}</h3>
            <p class="muted small">${(m.roles || []).map(r => esc(r.title)).join(' · ')}</p>
          </div>
          ${m.demo ? '<span class="chip demo-chip">دور تجريبي</span>' : ''}
        </div>
        <div class="mc-roles">${(m.roles || []).map(r => `<span class="dept-chip" style="--c:${DEPTS[r.dept].color}">${esc(DEPTS[r.dept].name)}</span>`).join('')}</div>
        <p class="mc-tasks"><b>${open.length}</b> مهمة مفتوحة · آخر تحديث ${last ? esc(fmtDate(last.slice(0, 10))) : '—'}</p>
        <ul class="mc-list">${(m.responsibilities || []).slice(0, 3).map(r => `<li>${esc(r)}</li>`).join('') || '<li class="muted">مفيش مسؤوليات مكتوبة</li>'}</ul>
      </article>`;
  }).join('');

  box.innerHTML = `
    <div class="view-head">
      <div><h2>الفريق</h2><p class="muted">كل شخص ممكن ياخد أكتر من دور. الأدوار المعلّمة «تجريبي» مؤقتة — عدّلها أو احذفها.</p></div>
      ${canEdit(app) ? '<button class="btn primary" data-act="new-member">+ عضو</button>' : ''}
    </div>
    <div class="team-grid">${cards || '<p class="empty">مفيش أعضاء</p>'}</div>`;
}

// ---------- الإعدادات ----------
export function renderSettings(app) {
  const box = document.getElementById('view-settings');
  if (!box) return;
  if (app.role.kind !== 'owner') {
    box.innerHTML = `<div class="view-head"><div><h2>الإعدادات</h2></div></div><p class="panel muted">الإعدادات متاحة للمالكة بس.</p>`;
    return;
  }
  const st = app.state;
  box.innerHTML = `
    <div class="view-head"><div><h2>الإعدادات والبيانات</h2><p class="muted">كل حاجة محفوظة على جهازك (localStorage) — مفيش سيرفر</p></div></div>
    <div class="settings-grid">
      <section class="panel">
        <h3>المقر</h3>
        <label class="field"><span>اسم الشركة</span><input id="setOrg" value="${esc(st.settings.orgName)}"></label>
        <label class="field"><span>اسم المالكة</span><input id="setOwner" value="${esc(st.settings.ownerName)}"></label>
        <button class="btn" data-act="save-settings">حفظ</button>
      </section>

      <section class="panel">
        <h3>البيانات</h3>
        <p class="muted small">تصدير JSON فيه كل الأعضاء والمهام والعملاء وسجل التسليم.</p>
        <div class="row-btns">
          <button class="btn" data-act="export">⬇ تصدير JSON</button>
          <button class="btn" data-act="import">⬆ استيراد JSON</button>
          <input type="file" id="importFile" accept="application/json" hidden>
        </div>
        <div class="row-btns">
          <button class="btn" data-act="reseed">إرجاع البيانات التجريبية</button>
          <button class="btn danger" data-act="clear-all">مسح كل البيانات</button>
        </div>
        <p class="muted small">آخر حفظ: ${st.meta && st.meta.savedAt ? esc(new Date(st.meta.savedAt).toLocaleString('ar-EG')) : '—'}</p>
      </section>

      <section class="panel">
        <h3>الصلاحيات (عرض تجريبي)</h3>
        <ul class="plain">
          <li><b>المالكة:</b> تدير كل حاجة — الأعضاء، المهام، الأسعار، والعملاء.</li>
          <li><b>الفريق:</b> يشوف مهامه هو بس ويغيّر حالتها.</li>
          <li><b>بوابة عميل:</b> تشوف مهام مشروعها وحالتها بس، من غير ملاحظات داخلية.</li>
        </ul>
        <p class="muted small">تبديل الدور من فوق للعرض بس — مفيش تسجيل دخول حقيقي في النسخة دي.</p>
      </section>

      <section class="panel">
        <h3>الأدوات</h3>
        <ul class="integrations">
          ${['Google Sheets', 'واتساب', 'إعلانات دوبيزل', 'بيزنس سوق', 'Google Calendar'].map(n => `
            <li><span>${esc(n)}</span><span class="off">غير متصل</span></li>`).join('')}
        </ul>
        <p class="muted small">مفيش ربط فعلي في النسخة دي. مفيش حاجة بتتبعت أو بتتزامن لوحدها، ومفيش مساعد AI بينفّذ خطوات مكانك.</p>
      </section>
    </div>`;
}

// ---------- درج الشخص ----------
export function openMember(app, id) {
  const st = app.state;
  const m = memberById(st, id);
  const drawer = document.getElementById('drawer');
  if (!m) return;
  const tasks = st.tasks.filter(t => t.ownerId === m.id);
  const open = tasks.filter(t => t.status !== 'مكتملة');
  const last = activityForMember(st, m.id);
  const isOwner = app.role.kind === 'owner';

  drawer.innerHTML = `
    <button class="drawer-close" data-act="close-drawer" aria-label="إغلاق">×</button>
    <div class="drawer-head">
      <div class="avatar big" style="--c:${DEPTS[memberDept(m)].color}">${esc(m.name.trim().charAt(0))}</div>
      <div>
        <h3>${esc(m.name)} ${m.demo ? '<span class="chip demo-chip">دور تجريبي</span>' : ''}</h3>
        <p class="muted small">${(m.roles || []).map(r => esc(r.title)).join(' · ')}</p>
      </div>
    </div>
    <div class="drawer-body">
      <div class="drawer-sec">
        <h4>الأقسام</h4>
        <div class="mc-roles">${(m.roles || []).map(r => `<span class="dept-chip" style="--c:${DEPTS[r.dept].color}">${esc(DEPTS[r.dept].name)}</span>`).join('') || '<span class="muted">—</span>'}</div>
      </div>
      <div class="drawer-sec">
        <h4>المسؤوليات</h4>
        <ul class="plain">${(m.responsibilities || []).map(r => `<li>${esc(r)}</li>`).join('') || '<li class="muted">لسه مفيش</li>'}</ul>
      </div>
      <div class="drawer-sec">
        <h4>بيسلّم إيه ولمين</h4>
        <ul class="plain">${(m.delivers || []).map(d => `<li>${esc(d.what)} → <b>${esc(d.to)}</b></li>`).join('') || '<li class="muted">لسه مفيش</li>'}</ul>
      </div>
      <div class="drawer-sec">
        <h4>المهام الحالية (${open.length})</h4>
        <ul class="task-list compact">
          ${open.map(t => `<li data-act="open-task" data-id="${t.id}">
            <div class="tl-main"><strong>${esc(t.title)}</strong><span class="muted small">${esc(t.project || '')}</span></div>
            <div class="tl-side">${statusChip(t)}${t.due ? `<span class="due ${dueClass(t)}">${esc(fmtDate(t.due))}</span>${lateBadge(t)}` : ''}</div>
          </li>`).join('') || '<li class="empty">مفيش مهام مفتوحة</li>'}
        </ul>
      </div>
      <div class="drawer-sec">
        <h4>آخر تحديث</h4>
        <p class="muted small">${last ? esc(new Date(last).toLocaleString('ar-EG')) : 'مفيش نشاط مسجل'}</p>
      </div>
    </div>
    ${isOwner ? `<div class="drawer-foot">
      <button class="btn" data-act="edit-member" data-id="${m.id}">تعديل العضو</button>
      <button class="btn primary" data-act="new-task" data-owner="${m.id}">إسناد مهمة</button>
    </div>` : ''}`;
  drawer.hidden = false;
  drawer.classList.add('open');
  if (app.office) app.office.focusMember(m.id);
}

export function closeDrawer(app) {
  const drawer = document.getElementById('drawer');
  drawer.classList.remove('open');
  drawer.hidden = true;
}

// ---------- درج القسم ----------
export function openDept(app, deptId) {
  const st = app.state;
  const drawer = document.getElementById('drawer');
  const dept = DEPTS[deptId];
  const members = st.members.filter(m => (m.roles || []).some(r => r.dept === deptId));
  const tasks = visibleTasks(app).filter(t => {
    const m = memberById(st, t.ownerId);
    return m && (m.roles || []).some(r => r.dept === deptId);
  });
  const open = tasks.filter(t => t.status !== 'مكتملة');

  drawer.innerHTML = `
    <button class="drawer-close" data-act="close-drawer">×</button>
    <div class="drawer-head">
      <div class="avatar big" style="--c:${dept.color}">${esc(dept.name.charAt(0))}</div>
      <div><h3>${esc(dept.name)}</h3><p class="muted small">${members.length} عضو · ${open.length} مهمة مفتوحة</p></div>
    </div>
    <div class="drawer-body">
      <div class="drawer-sec">
        <h4>الأعضاء</h4>
        <ul class="plain">${members.map(m => `<li data-act="open-member" data-id="${m.id}" class="link">${esc(m.name)}</li>`).join('') || '<li class="muted">مفيش أعضاء في القسم</li>'}</ul>
      </div>
      <div class="drawer-sec">
        <h4>المهام المفتوحة</h4>
        <ul class="task-list compact">
          ${open.map(t => `<li data-act="open-task" data-id="${t.id}">
            <div class="tl-main"><strong>${esc(t.title)}</strong><span class="muted small">${esc(memberName(st, t.ownerId))}</span></div>
            <div class="tl-side">${statusChip(t)}</div></li>`).join('') || '<li class="empty">مفيش مهام</li>'}
        </ul>
      </div>
    </div>
    ${canEdit(app) ? `<div class="drawer-foot"><button class="btn primary" data-act="new-task">إسناد مهمة للقسم</button></div>` : ''}`;
  drawer.hidden = false;
  drawer.classList.add('open');
  if (app.office) app.office.focusZone(deptId);
}

// ---------- نافذة المهمة ----------
export function openTask(app, taskId, defaults) {
  const st = app.state;
  const t = taskId ? st.tasks.find(x => x.id === taskId) : null;
  const root = document.getElementById('modalRoot');
  const ownerOptions = st.members.map(m => `<option value="${m.id}" ${(t && t.ownerId === m.id) || (!t && defaults && defaults.ownerId === m.id) ? 'selected' : ''}>${esc(m.name)}</option>`).join('');
  const projectNames = [...new Set([...st.projects.map(p => p.name), ...st.tasks.map(x => x.project).filter(Boolean)])];
  const editable = canEdit(app) || app.role.kind === 'member';
  const handoffs = (t && t.handoffs ? t.handoffs.slice().reverse() : []);

  root.innerHTML = `
    <div class="modal-back" data-act="close-modal"></div>
    <div class="modal" role="dialog" aria-modal="true">
      <header class="modal-head">
        <h3>${t ? 'تفاصيل المهمة' : 'مهمة جديدة'}</h3>
        <button class="btn ghost" data-act="close-modal">×</button>
      </header>
      <div class="modal-body">
        <label class="field"><span>عنوان المهمة</span><input id="tTitle" value="${esc(t ? t.title : '')}" ${editable ? '' : 'disabled'}></label>
        <div class="two">
          <label class="field"><span>المشروع</span>
            <input id="tProject" list="projList" value="${esc(t ? t.project : (defaults && defaults.project) || '')}" ${editable ? '' : 'disabled'}>
            <datalist id="projList">${projectNames.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
          </label>
          <label class="field"><span>المسؤول عن التسليم</span>
            <select id="tOwner" ${editable ? '' : 'disabled'}>${ownerOptions}</select>
          </label>
        </div>
        <div class="two">
          <label class="field"><span>الموعد</span><input type="date" id="tDue" value="${esc(t ? t.due : todayISO(1))}" ${editable ? '' : 'disabled'}></label>
          <label class="field"><span>الحالة</span>
            <select id="tStatus" ${editable ? '' : 'disabled'}>${STATUSES.map(s => `<option ${t && t.status === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
          </label>
        </div>
        <label class="field"><span>المخرج المطلوب</span><input id="tOutput" value="${esc(t ? t.output : '')}" placeholder="مثال: ١٢ بوست + خطة نشر" ${editable ? '' : 'disabled'}></label>
        <label class="field"><span>ملاحظات</span><textarea id="tNotes" rows="2" ${editable ? '' : 'disabled'}>${esc(t ? t.notes : '')}</textarea></label>
        <label class="check"><input type="checkbox" id="tNeedsOwner" ${t && t.needsOwner ? 'checked' : ''} ${editable ? '' : 'disabled'}> محتاجة قرار من المالكة</label>

        ${t ? `
        <div class="handoff-box">
          <h4>تسجيل تسليم / نقل</h4>
          <p class="muted small">لو نقلت المهمة، بيتسجل مين سلّم، إيه اللي اتسلّم، ومين عليه الخطوة الجاية.</p>
          <label class="field"><span>ملاحظة التسليم</span><input id="hNote" placeholder="مثال: الملفات جاهزة في فولدر العميل"></label>
          <div class="row-btns">
            <button class="btn tiny" data-act="move" data-id="${t.id}" data-to="بانتظار المراجعة">انقل للمراجعة</button>
            <button class="btn tiny ok" data-act="move" data-id="${t.id}" data-to="مكتملة">اعتماد واكتمال</button>
            <button class="btn tiny warn" data-act="move" data-id="${t.id}" data-to="قيد التنفيذ">رجّع للتنفيذ</button>
          </div>
        </div>
        <div class="history">
          <h4>سجل التسليم (${handoffs.length})</h4>
          ${handoffs.map(h => `
            <div class="h-item">
              <div class="h-dot"></div>
              <div>
                <p><b>${esc(memberName(st, h.fromOwnerId))}</b> → <b>${esc(memberName(st, h.toOwnerId))}</b></p>
                <p class="muted small">${esc(h.fromStatus)} → ${esc(h.toStatus)} · ${esc(new Date(h.at).toLocaleString('ar-EG'))}</p>
                ${h.note ? `<p class="h-note">${esc(h.note)}</p>` : ''}
              </div>
            </div>`).join('') || '<p class="muted small">لسه مفيش نقل مسجل</p>'}
        </div>` : ''}
      </div>
      <footer class="modal-foot">
        ${t && canEdit(app) ? `<button class="btn danger ghost" data-act="delete-task" data-id="${t.id}">حذف</button>` : ''}
        <button class="btn" data-act="close-modal">إغلاق</button>
        ${editable ? `<button class="btn primary" data-act="save-task" data-id="${t ? t.id : ''}">حفظ</button>` : ''}
      </footer>
    </div>`;
}

// ---------- نموذج العضو ----------
export function openMemberForm(app, memberId) {
  const st = app.state;
  const m = memberId ? memberById(st, memberId) : null;
  const root = document.getElementById('modalRoot');
  const roles = m ? m.roles.slice() : [{ title: '', dept: 'ops' }];
  const roleRows = (rs) => rs.map((r, i) => `
    <div class="role-row" data-i="${i}">
      <input class="role-title" value="${esc(r.title)}" placeholder="المسمى (مثال: تشغيل — متابعة التسليم)">
      <select class="role-dept">${Object.keys(DEPTS).map(d => `<option value="${d}" ${r.dept === d ? 'selected' : ''}>${esc(DEPTS[d].name)}</option>`).join('')}</select>
      <button class="btn tiny ghost" data-act="del-role">×</button>
    </div>`).join('');

  root.innerHTML = `
    <div class="modal-back" data-act="close-modal"></div>
    <div class="modal" role="dialog" aria-modal="true">
      <header class="modal-head"><h3>${m ? 'تعديل عضو' : 'عضو جديد'}</h3><button class="btn ghost" data-act="close-modal">×</button></header>
      <div class="modal-body">
        <label class="field"><span>الاسم</span><input id="mName" value="${esc(m ? m.name : '')}"></label>
        <label class="check"><input type="checkbox" id="mDemo" ${!m || m.demo ? 'checked' : ''}> دور تجريبي (مؤقت)</label>
        <div class="drawer-sec">
          <h4>الأدوار (ممكن أكتر من دور)</h4>
          <div id="roleList">${roleRows(roles)}</div>
          <button class="btn tiny" data-act="add-role">+ دور</button>
        </div>
        <label class="field"><span>المسؤوليات (سطر لكل واحدة)</span><textarea id="mResp" rows="3">${esc((m ? m.responsibilities : []).join('\n'))}</textarea></label>
        <label class="field"><span>بيسلّم إيه ولمين (سطر: اللي بيسلّمه → لمين)</span><textarea id="mDeliv" rows="2">${esc((m ? (m.delivers || []).map(d => d.what + ' → ' + d.to) : []).join('\n'))}</textarea></label>
      </div>
      <footer class="modal-foot">
        ${m && m.kind !== 'owner' ? `<button class="btn danger ghost" data-act="delete-member" data-id="${m.id}">حذف العضو</button>` : ''}
        <button class="btn" data-act="close-modal">إغلاق</button>
        <button class="btn primary" data-act="save-member" data-id="${m ? m.id : ''}">حفظ</button>
      </footer>
    </div>`;
}

// ---------- نموذج العميل المحتمل ----------
export function openLeadForm(app, leadId) {
  const st = app.state;
  const l = leadId ? st.leads.find(x => x.id === leadId) : null;
  const root = document.getElementById('modalRoot');
  root.innerHTML = `
    <div class="modal-back" data-act="close-modal"></div>
    <div class="modal" role="dialog" aria-modal="true">
      <header class="modal-head"><h3>${l ? 'تعديل عميل محتمل' : 'عميل محتمل جديد'}</h3><button class="btn ghost" data-act="close-modal">×</button></header>
      <div class="modal-body">
        <div class="two">
          <label class="field"><span>الاسم</span><input id="lName" value="${esc(l ? l.name : '')}"></label>
          <label class="field"><span>النشاط</span><input id="lBiz" value="${esc(l ? l.business : '')}" placeholder="مثال: كافيه في سموحة"></label>
        </div>
        <div class="two">
          <label class="field"><span>المرحلة</span><select id="lStage">${STAGES.map(s => `<option ${l && l.stage === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
          <label class="field"><span>آخر تواصل</span><input type="date" id="lLast" value="${esc(l ? l.lastContact : '')}"></label>
        </div>
        <label class="field"><span>الإجراء الجاي</span><input id="lNext" value="${esc(l ? l.nextAction : '')}" placeholder="مثال: تتصل تسأل عن العرض"></label>
        <div class="two">
          <label class="field"><span>موعد الإجراء الجاي</span><input type="date" id="lNextDate" value="${esc(l ? l.nextActionDate : '')}"></label>
          <label class="field"><span>القيمة المتوقعة</span><input id="lValue" value="${esc(l ? l.value : '')}" placeholder="مثال: ٢٠٠٠ ج/شهر"></label>
        </div>
      </div>
      <footer class="modal-foot">
        ${l ? `<button class="btn danger ghost" data-act="delete-lead" data-id="${l.id}">حذف</button>` : ''}
        <button class="btn" data-act="close-modal">إغلاق</button>
        <button class="btn primary" data-act="save-lead" data-id="${l ? l.id : ''}">حفظ</button>
      </footer>
    </div>`;
}

export function closeModal() {
  document.getElementById('modalRoot').innerHTML = '';
}

export function toast(msg, tone) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show' + (tone ? ' ' + tone : '');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.className = 'toast'; }, 2600);
}

export function renderRoleSelect(app) {
  const sel = document.getElementById('roleSelect');
  const st = app.state;
  const opts = [`<option value="owner">المالكة (كل الصلاحيات)</option>`];
  st.members.filter(m => m.kind !== 'owner').forEach(m => {
    opts.push(`<option value="member:${m.id}">فريق — ${esc(m.name)}</option>`);
  });
  st.projects.filter(p => p.portal).forEach(p => {
    opts.push(`<option value="client:${p.id}">بوابة عميل — ${esc(p.client)}</option>`);
  });
  sel.innerHTML = opts.join('');
  const v = app.role.kind === 'owner' ? 'owner'
    : app.role.kind === 'member' ? 'member:' + app.role.memberId
    : 'client:' + app.role.projectId;
  sel.value = v;
}

export function renderAll(app) {
  renderRoleSelect(app);
  renderOfficeStats(app);
  renderBoard(app);
  renderToday(app);
  renderLeads(app);
  renderTeam(app);
  renderSettings(app);
  const chip = document.getElementById('demoChip');
  const isDemo = app.state.meta && app.state.meta.demo;
  chip.hidden = !isDemo;
  const org = document.getElementById('orgName');
  org.textContent = app.state.settings.orgName;
}
