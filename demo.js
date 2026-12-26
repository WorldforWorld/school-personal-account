// Вымышленные данные. Дата демонстрации фиксирована, суммы указаны в копейках.
const demo = {
  today: '2026-12-25',
  student: 'Анна Ковалёва',
  groups: {
    cut: {
      title: 'Кройка и шитьё', code: 'КИШ-26', image: 'assets/cutting.webp',
      teacher: 'Елена Соколова', days: 'Сб', time: '10:00–16:00',
      scheduled: ['2026-12-26','2027-01-09','2027-01-16','2027-01-23','2027-01-30'],
      remaining: 3, total: 4, tariff: 175000
    },
    form: {
      title: 'Моделирование одежды', code: 'КЖО-12', image: 'assets/dress.webp',
      teacher: 'Мария Петрова', days: 'Вт, Чт', time: '18:00–21:00',
      scheduled: ['2026-12-29','2027-01-12','2027-01-14','2027-01-19','2027-01-21','2027-01-26','2027-01-28'],
      remaining: 4, total: 8, tariff: 87500
    },
    base: {
      title: 'Основы шитья', code: 'КИШ-18', image: 'assets/denim.webp',
      teacher: 'Елена Соколова', days: 'Пн, Ср', time: '10:00–14:00',
      completed: '2026-10-28'
    }
  },
  accounts: {
    general: { title: 'Общий баланс', amount: 350000, groups: [] },
    sew: { title: 'Кройка и шитьё', amount: 525000, groups: ['cut', 'base'] },
    model: { title: 'Моделирование одежды', amount: 262500, groups: ['form'] }
  },
  // В истории явно разделены проведённые операции и стоимость из старого журнала.
  visits: [
    { date: '2026-12-24', group: 'form', status: 'present', account: 'model', charge: 87500 },
    { date: '2026-12-22', group: 'form', status: 'absent' },
    { date: '2026-12-19', group: 'cut', status: 'present', account: 'sew', charge: 175000 },
    { date: '2026-12-17', group: 'form', status: 'present', account: 'model', charge: 87500 },
    { date: '2026-12-15', group: 'form', status: 'excused' },
    { date: '2026-12-12', group: 'cut', status: 'cancelled', message: 'Школа отменила занятие. Следующая встреча по расписанию.' },
    { date: '2026-12-10', group: 'form', status: 'present', account: 'model', charge: 87500 },
    { date: '2026-12-08', group: 'form', status: 'late' },
    { date: '2026-12-05', group: 'cut', status: 'present', account: 'sew', charge: 175000 },
    { date: '2026-12-03', group: 'form', status: 'present', account: 'model', charge: 87500 },
    { date: '2026-12-01', group: 'form', status: 'absent' },
    { date: '2026-11-28', group: 'cut', status: 'present', legacyCost: 175000 },
    { date: '2026-11-26', group: 'form', status: 'present', legacyCost: 87500 },
    { date: '2026-11-24', group: 'form', status: 'excused' },
    { date: '2026-11-21', group: 'cut', status: 'present', legacyCost: 175000 },
    { date: '2026-10-28', group: 'base', status: 'present', legacyCost: 87500 },
    { date: '2026-10-26', group: 'base', status: 'present', legacyCost: 87500 },
    { date: '2026-10-21', group: 'base', status: 'absent' },
    { date: '2026-10-19', group: 'base', status: 'present', legacyCost: 87500 }
  ],
  payments: [
    { date: '2026-12-18', account: 'sew', amount: 700000 },
    { date: '2026-12-02', account: 'model', amount: 612500 }
  ]
};

// Другие состояния открываются из профиля или по ссылке с ?example=...
const examples = {
  full: 'Две группы и несколько счетов',
  one: 'Одна группа и долг',
  archive: 'Обучение завершено'
};
const exampleParam = new URLSearchParams(location.search).get('example');
const example = Object.hasOwn(examples, exampleParam) ? exampleParam : 'full';
if (example !== 'full') {
  const { groups, accounts } = demo;
  const group = example === 'one' ? 'form' : 'base';
  demo.groups = { [group]: groups[group] };
  demo.visits = demo.visits.filter(v => v.group === group);
  demo.accounts = { general: { ...accounts.general, amount: 0 } };
  demo.payments = [];
  if (example === 'one') {
    demo.accounts.model = { ...accounts.model, amount: -87500 };
    demo.payments.push({ date: '2026-12-02', account: 'model', amount: 262500 });
    demo.visits[0].onCredit = true;
  }
}
for (const group of Object.values(demo.groups)) group.next = group.scheduled?.[0];
