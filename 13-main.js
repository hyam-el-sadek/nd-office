import { Office } from './office3d.js';
import { buildSeed, emptyState } from './seed.js';
import * as UI from './ui.js';
import { load, save, uid, todayISO, moveTask, memberById, DEPTS } from './store.js';

const app = {
  state: null,
  role: { kind: 'owner' },
  office: null,
  view: 'office'
};

let formRoles = [];

function persist() {
  const ok = save(app.state);
  const chip = document.getElementById('saveChip');
  if (chip) {
    chip.textContent = ok ? 'محفوظ على الجهاز' : 'الحفظ فشل (الذاكرة ممتلئة؟)';
    chip.classList.toggle('warn', !ok);
  }
}

function render() {
  UI.renderAll(app);
  if (app.office) app.office.setState(app.state);
  persist();
}

function switchView(view) {
  app.view = view;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
  document.querySelectorAll('#bottomNav button').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  if (view === 'office' && app.office) {
    app.office.resize();
    setTimeout(() => app.office.resize(), 60);
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function boot() {
  const loaded = load();
  app.state = loaded || buildSeed();
  if (!loaded) persist();

  UI.renderAll(app);

  const canvas = document.getElementById('scene');
  app.office = new Office(canvas, {
    onMember: (id) => UI.openMember(app, id),
    onDept: (id) => UI.openDept(app, id),
    onBoard: () => switchView('board')
  });
  app.office.setState(app.state);
  app.office.resize();
  window.addEventListener('resize', () => app.office && app.office.resize());

  document.querySelectorAll('#tabs button, #bottomNav button').forEach(b => {
    b.addEventListener('click', () => switchView(b.dataset.view));
  });

  document.getElementById('roleSelect').addEventListener('change', (e) => {
    const v = e.target.value;
    if (v === 'owner') app.role = { kind: 'owner' };
    else if (v.startsWith('member:')) app.role = { kind: 'member', memberId: v.slice(7) };
    else if (v.startsWith('client:')) app.role = { kind: 'client', projectId: v.slice(7) };
    UI.closeDrawer(app);
    render();
    UI.toast('الدور اتغيّر: ' + (v === 'owner' ? 'المالكة' : v.startsWith('member:') ? 'فريق' : 'بوابة عميل'));
  });

  document.addEventListener('click', onClick);
  document.getElementById('importFile').addEventListener('change', onImportFile);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { UI.closeModal(); UI.closeDrawer(app); }
  });
}

function onClick(e) {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;

  switch (act) {
    case 'open-member': UI.openMember(app, id); break;
    case 'edit-member': UI.openMemberForm(app, id); break;
    case 'new-member': formRoles = [{ title: '', dept: 'ops' }]; UI.openMemberForm(app, null); break;
    case 'delete-member': {
      if (!confirm('تحذف العضو ده؟ مهامه هتفضل موجودة من غير مسؤول.')) return;
      app.state.members = app.state.members.filter(m => m.id !== id);
      app.state.tasks.forEach(t => { if (t.ownerId === id) t.ownerId = null; });
      UI.closeModal(); UI.closeDrawer(app); render(); UI.toast('العضو اتحذف');
      break;
    }
    case 'save-member': saveMember(el.dataset.id); break;
    case 'add-role': {
      collectRoles();
      formRoles.push({ title: '', dept: 'ops' });
      renderRoleRows();
      break;
    }
    case 'del-role': {
      collectRoles();
      const row = e.target.closest('.role-row');
      const i = Number(row.dataset.i);
      if (formRoles.length > 1) formRoles.splice(i, 1);
      renderRoleRows();
      break;
    }
    case 'close-drawer': UI.closeDrawer(app); break;
    case 'close-modal': UI.closeModal(); break;

    case 'new-task': UI.openTask(app, null, { ownerId: el.dataset.owner || null, project: el.dataset.project || '' }); break;
    case 'open-task': UI.openTask(app, id); break;
    case 'save-task': saveTask(id); break;
    case 'delete-task': {
      if (!confirm('تحذف المهمة دي نهائي؟')) return;
      app.state.tasks = app.state.tasks.filter(t => t.id !== id);
      UI.closeModal(); render(); UI.toast('المهمة اتحذفت');
      break;
    }
    case 'move': {
      const to = el.dataset.to;
      const noteEl = document.getElementById('hNote');
      const note = noteEl ? noteEl.value.trim() : '';
      moveTask(app.state, id, { status: to, needsOwner: to === 'بانتظار المراجعة' }, note);
      UI.closeModal(); render();
      UI.toast('اتسجل النقل لـ «' + to + '»');
      break;
    }
    case 'approve': {
      moveTask(app.state, id, { status: 'مكتملة', needsOwner: false }, 'اعتماد من المالكة');
      render(); UI.toast('المهمة اتقفلت كمكتملة');
      break;
    }
    case 'sendback': {
      moveTask(app.state, id, { status: 'قيد التنفيذ', needsOwner: false }, 'رجعت للتنفيذ بعد المراجعة');
      render(); UI.toast('رجعت للتنفيذ');
      break;
    }

    case 'new-lead': UI.openLeadForm(app, null); break;
    case 'open-lead': UI.openLeadForm(app, id); break;
    case 'save-lead': saveLead(id); break;
    case 'delete-lead': {
      app.state.leads = app.state.leads.filter(l => l.id !== id);
      UI.closeModal(); render(); UI.toast('العميل اتحذف');
      break;
    }

    case 'save-settings': {
      app.state.settings.orgName = document.getElementById('setOrg').value.trim() || 'نكست ديجيتال';
      app.state.settings.ownerName = document.getElementById('setOwner').value.trim() || 'هيام';
      render(); UI.toast('الإعدادات اتحفظت');
      break;
    }
    case 'export': exportJSON(); break;
    case 'import': document.getElementById('importFile').click(); break;
    case 'reseed': {
      if (!confirm('ترجع البيانات التجريبية وتلغي تعديلاتك؟')) return;
      app.state = buildSeed(); render(); UI.toast('رجعت البيانات التجريبية');
      break;
    }
    case 'clear-all': {
      if (!confirm('تمسح كل البيانات (مهام، أعضاء، عملاء) وتبدأ فاضي؟')) return;
      app.state = emptyState(); render(); UI.toast('اتمسح، بدأنا من الأول');
      break;
    }
    case 'reset-view': if (app.office) app.office.resetView(); break;
    case 'focus-zone': if (app.office) app.office.focusZone(el.dataset.dept); break;
  }
}

function renderRoleRows() {
  const box = document.getElementById('roleList');
  if (!box) return;
  box.innerHTML = formRoles.map((r, i) => `
    <div class="role-row" data-i="${i}">
      <input class="role-title" value="${UI.esc(r.title)}" placeholder="المسمى (مثال: تشغيل — متابعة التسليم)">
      <select class="role-dept">${Object.keys(DEPTS).map(d => `<option value="${d}" ${r.dept === d ? 'selected' : ''}>${DEPTS[d].name}</option>`).join('')}</select>
      <button class="btn tiny ghost" data-act="del-role">×</button>
    </div>`).join('');
}

function collectRoles() {
  const rows = [...document.querySelectorAll('#roleList .role-row')];
  if (!rows.length) return;
  formRoles = rows.map(r => ({
    title: r.querySelector('.role-title').value.trim(),
    dept: r.querySelector('.role-dept').value
  }));
}

function saveMember(id) {
  collectRoles();
  const name = document.getElementById('mName').value.trim();
  if (!name) { UI.toast('اكتب الاسم الأول', 'warn'); return; }
  const demo = document.getElementById('mDemo').checked;
  const responsibilities = document.getElementById('mResp').value.split('\n').map(s => s.trim()).filter(Boolean);
  const delivers = document.getElementById('mDeliv').value.split('\n').map(s => s.trim()).filter(Boolean).map(line => {
    const parts = line.split(/→|->/);
    return { what: (parts[0] || '').trim(), to: (parts[1] || '').trim() };
  });
  const roles = formRoles.filter(r => r.title || r.dept).map(r => ({ title: r.title || DEPTS[r.dept].name, dept: r.dept }));
  if (!roles.length) roles.push({ title: 'عضو فريق', dept: 'ops' });

  if (id) {
    const m = memberById(app.state, id);
    if (m) Object.assign(m, { name, demo, roles, responsibilities, delivers });
  } else {
    app.state.members.push({
      id: uid('m'), name, kind: 'member', demo, roles, responsibilities, delivers,
      createdAt: new Date().toISOString()
    });
  }
  UI.closeModal(); render(); UI.toast('العضو اتحفظ');
}

function saveTask(id) {
  const title = document.getElementById('tTitle').value.trim();
  if (!title) { UI.toast('اكتب عنوان المهمة', 'warn'); return; }
  const patch = {
    title,
    project: document.getElementById('tProject').value.trim(),
    ownerId: document.getElementById('tOwner').value,
    due: document.getElementById('tDue').value,
    status: document.getElementById('tStatus').value,
    output: document.getElementById('tOutput').value.trim(),
    notes: document.getElementById('tNotes').value.trim(),
    needsOwner: document.getElementById('tNeedsOwner').checked
  };
  const noteEl = document.getElementById('hNote');
  const note = noteEl ? noteEl.value.trim() : '';

  if (id) {
    moveTask(app.state, id, patch, note || 'تعديل المهمة');
  } else {
    const t = Object.assign({ id: uid('t'), handoffs: [], createdAt: new Date().toISOString() }, patch);
    t.updatedAt = new Date().toISOString();
    app.state.tasks.push(t);
  }
  UI.closeModal(); render(); UI.toast('المهمة اتحفظت');
}

function saveLead(id) {
  const name = document.getElementById('lName').value.trim();
  if (!name) { UI.toast('اكتب اسم العميل', 'warn'); return; }
  const patch = {
    name,
    business: document.getElementById('lBiz').value.trim(),
    stage: document.getElementById('lStage').value,
    lastContact: document.getElementById('lLast').value,
    nextAction: document.getElementById('lNext').value.trim(),
    nextActionDate: document.getElementById('lNextDate').value,
    value: document.getElementById('lValue').value.trim()
  };
  if (id) {
    const l = app.state.leads.find(x => x.id === id);
    if (l) Object.assign(l, patch);
  } else {
    app.state.leads.push(Object.assign({ id: uid('l') }, patch));
  }
  UI.closeModal(); render(); UI.toast('العميل اتحفظ');
}

function exportJSON() {
  const data = JSON.stringify(app.state, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'next-digital-office-' + todayISO() + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  UI.toast('الملف اتصدّر');
}

function onImportFile(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed || !Array.isArray(parsed.members)) throw new Error('صيغة غير معروفة');
      parsed.tasks = parsed.tasks || [];
      parsed.leads = parsed.leads || [];
      parsed.projects = parsed.projects || [];
      parsed.handoffs = parsed.handoffs || [];
      parsed.settings = parsed.settings || { orgName: 'نكست ديجيتال', ownerName: 'هيام' };
      parsed.meta = parsed.meta || {};
      app.state = parsed;
      render(); UI.toast('البيانات اتحمّلت');
    } catch (err) {
      UI.toast('الملف مش JSON صالح', 'warn');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

boot();
window.__nd = app;
