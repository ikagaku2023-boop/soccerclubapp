function openClinicCalendar(host) {
  const storageKey = 'clinic-calendar-v1';
  const dateKey = date => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
  const today = new Date();
  let selectedDate = dateKey(today);
  let month = new Date(today.getFullYear(), today.getMonth(), 1);
  let editingId = null;
  let plans = [];

  host.innerHTML = `
    <div class="plan-panel">
      <p>受診予約やお薬の予定を、この端末に記録できます。</p>
      <div class="plan-toolbar">
        <button type="button" data-month="-1" aria-label="前の月">‹</button>
        <strong class="plan-month" aria-live="polite"></strong>
        <button type="button" data-month="1" aria-label="次の月">›</button>
      </div>
      <div class="plan-grid"></div>
      <h3 class="plan-day"></h3>
      <div class="plan-list"></div>
      <form class="plan-form">
        <h3 class="plan-form-title">予定を追加</h3>
        <label>種類<select name="category"><option>受診予約</option><option>お薬</option><option>その他</option></select></label>
        <label>予定名<input name="title" maxlength="80" required placeholder="例：皮膚科の再診"></label>
        <label>時刻（任意）<input name="time" type="time"></label>
        <label>メモ（任意）<textarea name="note" rows="2" maxlength="500"></textarea></label>
        <div class="plan-actions">
          <button class="plan-save" type="submit">保存</button>
          <button class="plan-cancel" type="button" hidden>編集をやめる</button>
        </div>
      </form>
      <p class="plan-status" role="status"></p>
    </div>`;

  const form = host.querySelector('.plan-form');
  const status = host.querySelector('.plan-status');
  const list = host.querySelector('.plan-list');
  const calendar = host.querySelector('.plan-grid');
  const formTitle = host.querySelector('.plan-form-title');
  const cancel = host.querySelector('.plan-cancel');
  try {
    plans = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!Array.isArray(plans)) throw new Error('Invalid calendar');
  } catch {
    form.querySelector('button[type="submit"]').disabled = true;
    status.textContent = '保存した予定を読み込めません。このブラウザの保存設定をご確認ください。';
    plans = [];
  }

  function savePlans(nextPlans) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextPlans));
      plans = nextPlans;
      return true;
    } catch {
      status.textContent = '保存できませんでした。このブラウザの保存設定をご確認ください。';
      return false;
    }
  }

  function resetForm() {
    editingId = null;
    form.reset();
    formTitle.textContent = '予定を追加';
    cancel.hidden = true;
  }

  function renderCalendar() {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    host.querySelector('.plan-month').textContent = `${year}年${monthIndex + 1}月`;
    calendar.innerHTML = [...'日月火水木金土'].map(day => `<span class="plan-weekday">${day}</span>`).join('');
    for (let i = 0; i < month.getDay(); i++) calendar.append(document.createElement('span'));
    const lastDay = new Date(year, monthIndex + 1, 0).getDate();

    for (let day = 1; day <= lastDay; day++) {
      const date = dateKey(new Date(year, monthIndex, day));
      const hasPlans = plans.some(plan => plan.date === date);
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = day;
      button.setAttribute('aria-pressed', date === selectedDate);
      button.setAttribute('aria-label', `${monthIndex + 1}月${day}日${hasPlans ? '、予定あり' : ''}`);
      if (date === dateKey(today)) button.setAttribute('aria-current', 'date');
      if (hasPlans) button.dataset.planned = '';
      button.onclick = () => {
        if (selectedDate !== date) resetForm();
        selectedDate = date;
        calendar.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        renderPlans();
      };
      calendar.append(button);
    }
  }

  function renderPlans() {
    const [, selectedMonth, day] = selectedDate.split('-');
    host.querySelector('.plan-day').textContent = `${Number(selectedMonth)}月${Number(day)}日の予定`;
    list.replaceChildren();
    const dailyPlans = plans.filter(plan => plan.date === selectedDate)
      .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
    if (!dailyPlans.length) list.textContent = 'この日の予定はありません。';

    for (const plan of dailyPlans) {
      const row = document.createElement('div');
      row.className = 'plan-row';
      row.innerHTML = '<strong></strong><p class="plan-note"></p><div class="plan-actions"><button type="button">編集</button><button type="button">削除</button></div>';
      row.querySelector('strong').textContent = [plan.time, plan.category, plan.title].filter(Boolean).join('　');
      const note = row.querySelector('.plan-note');
      note.textContent = plan.note;
      note.hidden = !plan.note;
      const [edit, remove] = row.querySelectorAll('button');
      edit.onclick = () => {
        editingId = plan.id;
        for (const field of ['category', 'title', 'time', 'note']) form.elements[field].value = plan[field];
        formTitle.textContent = '予定を編集';
        cancel.hidden = false;
        form.elements.title.focus();
      };
      remove.onclick = () => {
        if (!window.confirm('この予定を削除しますか？')) return;
        if (!savePlans(plans.filter(item => item.id !== plan.id))) return;
        if (editingId === plan.id) resetForm();
        renderCalendar();
        renderPlans();
        status.textContent = '予定を削除しました。';
      };
      list.append(row);
    }
  }

  host.querySelectorAll('[data-month]').forEach(button => {
    button.onclick = () => {
      month = new Date(month.getFullYear(), month.getMonth() + Number(button.dataset.month), 1);
      selectedDate = dateKey(month);
      resetForm();
      renderCalendar();
      renderPlans();
    };
  });

  cancel.onclick = resetForm;
  form.onsubmit = event => {
    event.preventDefault();
    const fields = new FormData(form);
    const title = fields.get('title').trim();
    if (!title) {
      status.textContent = '予定名を入力してください。';
      form.elements.title.focus();
      return;
    }
    const plan = {
      id: editingId || crypto.randomUUID(),
      date: selectedDate,
      category: fields.get('category'),
      title,
      time: fields.get('time'),
      note: fields.get('note').trim()
    };
    const nextPlans = editingId ? plans.map(item => item.id === editingId ? plan : item) : [...plans, plan];
    if (!savePlans(nextPlans)) return;
    resetForm();
    renderCalendar();
    renderPlans();
    status.textContent = '予定を保存しました。';
  };

  renderCalendar();
  renderPlans();
}
