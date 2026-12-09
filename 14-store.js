// تخزين البيانات: localStorage + تصدير/استيراد JSON
export const STATUSES = ['جديدة', 'قيد التنفيذ', 'بانتظار المراجعة', 'مكتملة'];
export const STAGES = ['جديد', 'تم التواصل', 'عرض سعر', 'تفاوض', 'عميل', 'مرفوض'];

export const DEPTS = {
  ops:        { name: 'الإدارة والتشغيل', color: '#3E8E7E' },
  production: { name: 'الإنتاج والتنفيذ', color: '#6C5CE7' },
  sales:      { name: 'التسويق والمبيعات', color: '#D9534F' },
  support:    { name: 'خدمة العملاء',    color: '#2F80ED' },
  reception:  { name: 'الاستقبال',        color: '#C9A227' },
  meeting:    { name: 'غرفة الاجتماعات',  color: '#8C7B5B' }
};

export const STATUS_COLOR = {
  'جديدة': '#2F80ED',
  'قيد التنفيذ': '#C9A227',
  'بانتظار المراجعة': '#8E7CFF',
  'مكتملة': '#3E8E7E'
};

const KEY = 'nd_office_v1';

export function uid(prefix) {
  return prefix + '-' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
}

export function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function fmtDate(iso) {
  if (!iso) return 'بدون موعد';
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  return `${d} ${months[m - 1]}`;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !Array.isArray(s.members)) return null;
    return migrate(s);
  } catch (e) {
    return null;
  }
}

export function save(state) {
  state.meta = state.meta || {};
  state.meta.savedAt = new Date().toISOString();
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    return false;
  }
}

export function clearSaved() {
  try { localStorage.removeItem(KEY); } catch (e) {}
}

function migrate(s) {
  s.tasks = s.tasks || [];
  s.leads = s.leads || [];
  s.projects = s.projects || [];
  s.handoffs = s.handoffs || [];
  s.members = s.members || [];
  s.settings = s.settings || { ownerName: 'هيام', orgName: 'نكست ديجيتال' };
  s.tasks.forEach(t => { if (!Array.isArray(t.handoffs)) t.handoffs = []; });
  return s;
}

export function memberById(state, id) {
  return state.members.find(m => m.id === id) || null;
}

export function memberDept(member) {
  return (member.roles && member.roles[0] && member.roles[0].dept) || 'ops';
}

export function memberName(state, id) {
  const m = memberById(state, id);
  return m ? m.name : 'غير مسند';
}

// نقل مهمة مع تسجيل التسليم: مين سلّم، إيه اللي اتسلّم، ومين عليه الخطوة الجاية
export function moveTask(state, taskId, patch, note) {
  const t = state.tasks.find(x => x.id === taskId);
  if (!t) return null;
  const prevStatus = t.status;
  const prevOwner = t.ownerId;
  Object.assign(t, patch);
  t.updatedAt = new Date().toISOString();
  const changed = prevStatus !== t.status || prevOwner !== t.ownerId;
  if (changed) {
    const rec = {
      id: uid('h'),
      at: new Date().toISOString(),
      fromOwnerId: prevOwner,
      toOwnerId: t.ownerId,
      fromStatus: prevStatus,
      toStatus: t.status,
      note: note || ''
    };
    t.handoffs = t.handoffs || [];
    t.handoffs.push(rec);
    state.handoffs.push({ ...rec, taskId });
  }
  return t;
}

export function activityForMember(state, memberId) {
  let latest = null;
  state.tasks.forEach(t => {
    if (t.ownerId !== memberId) return;
    const at = t.updatedAt || t.createdAt;
    if (at && (!latest || at > latest)) latest = at;
  });
  return latest;
}

export function openTasksFor(state, memberId) {
  return state.tasks.filter(t => t.ownerId === memberId && t.status !== 'مكتملة');
}

export function stats(state) {
  const today = todayISO();
  const open = state.tasks.filter(t => t.status !== 'مكتملة');
  return {
    open: open.length,
    overdue: open.filter(t => t.due && t.due < today).length,
    dueToday: open.filter(t => t.due === today).length,
    review: state.tasks.filter(t => t.status === 'بانتظار المراجعة').length,
    done: state.tasks.filter(t => t.status === 'مكتملة').length
  };
}
