// بيانات تجريبية معلّمة — كلها قابلة للحذف والتعديل من التطبيق
import { todayISO, uid } from './store.js';

export function buildSeed() {
  const m = (id, name, roles, responsibilities, delivers, kind) => ({
    id, name, kind: kind || 'member', demo: kind !== 'owner',
    roles, responsibilities, delivers,
    createdAt: new Date().toISOString()
  });

  const members = [
    m('m-owner', 'هيام (المالكة)', [
      { title: 'المالكة — اعتماد التسليم والأسعار', dept: 'ops' }
    ], ['اعتماد التسليم قبل ما يروح للعميل', 'تسعير الباكدجات', 'قرارات المبيعات'], [
      { what: 'اعتماد الباكدج والعروض', to: 'كل الفريق' }
    ], 'owner'),
    m('m-ops', 'مسؤول التشغيل (دور تجريبي)', [
      { title: 'تشغيل — متابعة التسليم والمواعيد', dept: 'ops' },
      { title: 'مسؤول جودة التسليم', dept: 'production' }
    ], ['متابعة مواعيد التسليم', 'توزيع الشغل على المنفذين', 'تحديث حالة كل مشروع'], [
      { what: 'جدول التسليم الأسبوعي', to: 'المالكة' }
    ]),
    m('m-prod', 'المنفّذ (دور تجريبي)', [
      { title: 'إنتاج وتنفيذ — تصميم ومحتوى', dept: 'production' }
    ], ['تصميم بوستات وريلز', 'كتابة كابشن بالمصري', 'تنفيذ باكدجات المحتوى الشهرية'], [
      { what: 'ملفات التصميم والكابشن', to: 'مسؤول التشغيل' }
    ]),
    m('m-sales', 'التسويق والمبيعات (دور تجريبي)', [
      { title: 'تسويق ومبيعات — عملاء محتملين وعروض', dept: 'sales' },
      { title: 'مسؤول إعلانات دوبيزل وبيزنس سوق', dept: 'sales' }
    ], ['متابعة العملاء المحتملين', 'تجهيز عروض الأسعار', 'متابعة إعلانات دوبيزل وبيزنس سوق'], [
      { what: 'عرض سعر جاهز', to: 'المالكة للاعتماد' }
    ]),
    m('m-support', 'خدمة العملاء (دور تجريبي)', [
      { title: 'خدمة عملاء — ردود ومتابعة', dept: 'support' }
    ], ['الرد على استفسارات واتساب', 'متابعة طلبات التطبيقات', 'تجميع أسئلة العملاء المتكررة'], [
      { what: 'ملخص استفسارات الأسبوع', to: 'مسؤول التشغيل' }
    ])
  ];

  const tasks = [
    {
      id: 't-1', title: 'باكت محتوى شهر ديسمبر — قهوة ستريت', project: 'باكت محتوى شهري — قهوة ستريت',
      ownerId: 'm-prod', due: todayISO(1), status: 'قيد التنفيذ',
      output: '١٢ بوست + ٤ ريلز + خطة نشر', needsOwner: false,
      notes: 'العميل طالب ألوان الشتاء', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), handoffs: []
    },
    {
      id: 't-2', title: 'تصميم ٥ بوستات — عيادة النور', project: 'تطبيق حجز — عيادة النور',
      ownerId: 'm-prod', due: todayISO(-2), status: 'بانتظار المراجعة',
      output: '٥ صور 1080×1350', needsOwner: true,
      notes: 'محتاجة مراجعة المالكة قبل التسليم', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), handoffs: []
    },
    {
      id: 't-3', title: 'تجهيز عرض سعر — محل رنا', project: 'باكدج محتوى — محل رنا',
      ownerId: 'm-sales', due: todayISO(0), status: 'جديدة',
      output: 'عرض سعر PDF بند واحد لكل خدمة', needsOwner: true,
      notes: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), handoffs: []
    },
    {
      id: 't-4', title: 'متابعة عميل محتمل — مطعم بحري', project: 'مبيعات',
      ownerId: 'm-sales', due: todayISO(2), status: 'قيد التنفيذ',
      output: 'مكالمة متابعة + تسجيل النتيجة', needsOwner: false,
      notes: 'آخر تواصل من ٤ أيام', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), handoffs: []
    },
    {
      id: 't-5', title: 'تسليم تطبيق الحجز — عيادة النور', project: 'تطبيق حجز — عيادة النور',
      ownerId: 'm-ops', due: todayISO(-1), status: 'قيد التنفيذ',
      output: 'رابط التطبيق + جلسة تدريب ٢٠ دقيقة', needsOwner: false,
      notes: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), handoffs: []
    },
    {
      id: 't-6', title: 'رد على استفسارات إعلان دوبيزل', project: 'مبيعات',
      ownerId: 'm-support', due: todayISO(0), status: 'جديدة',
      output: 'رد على كل رسالة + تصنيف العميل', needsOwner: false,
      notes: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), handoffs: []
    },
    {
      id: 't-7', title: 'مراجعة باكدج رمضان قبل النشر', project: 'باكدجات محتوى',
      ownerId: 'm-owner', due: todayISO(0), status: 'بانتظار المراجعة',
      output: 'قرار: ينشر / تعديل السعر / تأجيل', needsOwner: true,
      notes: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), handoffs: []
    },
    {
      id: 't-8', title: 'تقرير أداء نوفمبر للتطبيقات الستة', project: 'تطبيقات إدارة المحلات',
      ownerId: 'm-ops', due: todayISO(-4), status: 'قيد التنفيذ',
      output: 'تقرير صفحة واحدة + توصيات', needsOwner: false,
      notes: 'متأخرة — محتاجة قرار بالتكملة أو الإلغاء', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), handoffs: []
    }
  ];

  // سجل تسليم واحد كمثال يوضح الشكل
  tasks[1].handoffs.push({
    id: uid('h'), at: new Date(Date.now() - 3600 * 1000 * 20).toISOString(),
    fromOwnerId: 'm-prod', toOwnerId: 'm-owner', fromStatus: 'قيد التنفيذ', toStatus: 'بانتظار المراجعة',
    note: 'الملفات جاهزة في فولدر العميل — محتاجة اعتماد قبل التسليم'
  });

  const leads = [
    { id: 'l-1', name: 'أ. منى', business: 'كافيه في سموحة', stage: 'عرض سعر', lastContact: todayISO(-2), nextAction: 'تتصل تسأل عن العرض', nextActionDate: todayISO(1), value: '٢٤٠٠ ج/شهر' },
    { id: 'l-2', name: 'أ. أحمد', business: 'محل موبايلات', stage: 'تم التواصل', lastContact: todayISO(-5), nextAction: 'تبعت عينة تصميم', nextActionDate: todayISO(0), value: '١٤٩ ج باكدج' },
    { id: 'l-3', name: 'د. سارة', business: 'عيادة أسنان', stage: 'عميل', lastContact: todayISO(-1), nextAction: 'متابعة تسليم البوستات', nextActionDate: todayISO(3), value: '٢٠٠٠ ج/شهر' },
    { id: 'l-4', name: 'أ. خالد', business: 'مطعم بحري', stage: 'تفاوض', lastContact: todayISO(-4), nextAction: 'تأكيد السعر النهائي', nextActionDate: todayISO(2), value: '٣٠٠٠ ج/شهر' },
    { id: 'l-5', name: 'أ. هدى', business: 'حضانة', stage: 'جديد', lastContact: '', nextAction: 'أول رسالة تعريفية', nextActionDate: todayISO(1), value: 'غير محدد' }
  ];

  const projects = [
    { id: 'p-1', name: 'باكت محتوى شهري — قهوة ستريت', client: 'قهوة ستريت', portal: true },
    { id: 'p-2', name: 'تطبيق حجز — عيادة النور', client: 'عيادة النور', portal: true },
    { id: 'p-3', name: 'باكدج محتوى — محل رنا', client: 'محل رنا', portal: false }
  ];

  return {
    version: 1,
    meta: { seededAt: new Date().toISOString(), demo: true },
    settings: { orgName: 'نكست ديجيتال', ownerName: 'هيام' },
    members, tasks, leads, projects,
    handoffs: []
  };
}

export function emptyState() {
  return {
    version: 1,
    meta: { seededAt: new Date().toISOString(), demo: false },
    settings: { orgName: 'نكست ديجيتال', ownerName: 'هيام' },
    members: [{
      id: 'm-owner', name: 'هيام (المالكة)', kind: 'owner', demo: false,
      roles: [{ title: 'المالكة', dept: 'ops' }], responsibilities: [], delivers: [],
      createdAt: new Date().toISOString()
    }],
    tasks: [], leads: [], projects: [], handoffs: []
  };
}
