'use strict';

const dayNames = {
  'Пн':'понедельник','Вт':'вторник','Ср':'среда','Чт':'четверг','Пт':'пятница','Сб':'суббота','Вс':'воскресенье'
};

function weekdays(group) {
  return capitalize(group.days.split(', ').map(day => dayNames[day]).join(', '));
}

function attendanceItems(id) {
  const ids = id==='all' ? Object.keys(groups) : [id];
  const planned = ids.flatMap(group => (groups[group].scheduled || []).map(date => ({ date, group, status:'planned' })));
  const past = visits.filter(v=>ids.includes(v.group));
  return [...past,...planned].sort((a,b) => a.date.localeCompare(b.date));
}

function attendanceTile(item) {
  const {date,group,status} = item;
  const weekday = capitalize(dateText(date,{weekday:'short'}));
  const short = dateText(date,{day:'2-digit', month:'2-digit'});
  if (status==='today') {
    return `<span class="day-tile today-tile" aria-current="date">${icon('CalendarDays',16)}Сегодня</span>`;
  }
  const key = item.onCredit ? 'credit' : status;
  const [title,symbol] = marks[key];
  const detail = status==='planned' ? `planned:${group}:${date}` : `visit:${visits.indexOf(item)}`;
  const label = `${dateText(date)}, ${groups[group].title}, ${groups[group].code} · ${title}`;
  return `<button class="day-tile ${key}" data-open="${detail}" title="${label}" aria-label="${label}" aria-haspopup="dialog">
    <span>${weekday}${icon(symbol,14)}</span><time datetime="${date}">${short}</time>
  </button>`;
}

function daysGrid(items, withToday) {
  if (!items.length) return empty('За этот месяц занятий нет');
  const keys = [...new Set(items.map(item=>item.onCredit?'credit':item.status))];
  const dates = [...items];
  if (withToday && !dates.some(v=>v.date===today)) {
    const index = dates.findIndex(v=>v.date>today);
    dates.splice(index<0 ? dates.length : index,0,{date:today,status:'today'});
  }
  return `<div class="day-tiles">${dates.map(attendanceTile).join('')}</div>
    <div class="day-legend">${keys.map(key =>
      `<span class="${key}">${icon(marks[key][1],14)}${marks[key][0]}</span>`).join('')}</div>`;
}

function attendanceCalendar(id, requestedMonth, selectable = false) {
  const items = attendanceItems(id);
  const periods = [...new Set(items.map(item=>item.date.slice(0,7)))];
  if (!periods.length) return empty('Занятий пока нет');
  const current = today.slice(0,7);
  const month = periods.includes(requestedMonth) ? requestedMonth : periods.includes(current) ? current : periods.at(-1);
  const index = periods.indexOf(month);
  const monthLabel = capitalize(dateText(month+'-01',{month:'long',year:'numeric'}).replace(' г.',''));
  const title = selectable
    ? options('calendar', {
        all: 'Все группы',
        ...Object.fromEntries(Object.entries(groups).map(([key,g]) =>
          [key, `${g.title} · ${g.code}${g.completed?' (архив)':''}`]))
      }, 'Группа в календаре', id)
    : '<h3>Дни посещений</h3>';
  return `<div class="attendance ${selectable?'combined':''}" data-calendar="${id}" data-month="${month}">
    <div class="day-heading">
      ${title}
      <div class="day-month">
        <button class="icon-btn" data-to-month="${periods[index-1]||''}" ${index===0?'disabled':''} aria-label="Предыдущий месяц">${icon('ChevronLeft',18)}</button>
        <span aria-live="polite">${monthLabel}</span>
        <button class="icon-btn" data-to-month="${periods[index+1]||''}" ${index===periods.length-1?'disabled':''} aria-label="Следующий месяц">${icon('ChevronRight',18)}</button>
      </div>
    </div>
    ${daysGrid(items.filter(item=>item.date.startsWith(month)),month===current)}
  </div>`;
}

function changeCalendar(control) {
  const calendar = control.closest('.attendance');
  const id = control.value || calendar.dataset.calendar;
  const month = control.dataset.toMonth || calendar.dataset.month;
  const selectable = calendar.classList.contains('combined');
  const parent = calendar.parentElement;
  const direction = control.dataset.toMonth && month > calendar.dataset.month ? 1 : 0;
  calendar.outerHTML = attendanceCalendar(id,month,selectable);
  const updated = parent.querySelector('.attendance');
  const focus = control.matches('.picker') ? updated.querySelector('.picker') : updated.querySelectorAll('button[data-to-month]')[direction];
  focus?.focus({preventScroll:true});
}

document.addEventListener('click',event=>{
  const arrow = event.target.closest('button[data-to-month]');
  if (arrow && !arrow.disabled) changeCalendar(arrow);
});
