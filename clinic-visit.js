const waitButton = document.querySelector('#wait-alert-toggle');
const waitStatus = document.querySelector('#wait-alert-status');
const waitToast = document.createElement('div');
waitToast.id = 'wait-toast';
waitToast.hidden = true;
waitToast.innerHTML = '<button type="button">閉じる</button><span role="alert"></span>';
waitToast.querySelector('button').onclick = () => { waitToast.hidden = true; };
document.body.append(waitToast);

let waitEnd = 0;
let waitTimer;
let previousWait;
let waitRun = 0;

function updateWait() {
  const remaining = Math.max(0, waitEnd - Date.now());
  const minutes = Math.ceil(remaining / 60000);
  document.querySelector('#wait-minutes').textContent = '約' + minutes;
  document.querySelector('#wait-groups').textContent = 'あと ' + Math.ceil(minutes * 4 / 25) + '組';

  // If a background tab misses a check, surface the most recent reminder.
  const threshold = [3, 5].find(value => previousWait > value * 60000 && remaining <= value * 60000);
  if (threshold && remaining > 0) {
    const message = '呼び出し予定まで約' + minutes + '分です。';
    waitToast.querySelector('span').textContent = message;
    waitToast.hidden = false;
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification('まち時間（デモ）', { body: message }); } catch { /* In-app alert remains available. */ }
    }
  }
  previousWait = remaining;
  if (!remaining) {
    clearInterval(waitTimer);
    waitEnd = 0;
    waitButton.textContent = '呼び出し前の通知を開始';
    waitStatus.textContent = 'デモの呼び出し予定時刻になりました。';
  }
}

waitButton.onclick = async () => {
  const run = ++waitRun;
  if (waitEnd) {
    clearInterval(waitTimer);
    waitEnd = 0;
    waitToast.hidden = true;
    waitButton.textContent = '呼び出し前の通知を開始';
    waitStatus.textContent = '通知を停止しました。';
    document.querySelector('#wait-minutes').textContent = '約25';
    document.querySelector('#wait-groups').textContent = 'あと 4組';
    return;
  }
  previousWait = 25 * 60000;
  waitEnd = Date.now() + previousWait;
  waitButton.textContent = '通知を停止';
  waitStatus.textContent = '通知を開始しました。このページを開いたままにしてください。';
  waitTimer = setInterval(updateWait, 1000);
  if ('Notification' in window && Notification.permission === 'default') {
    try { await Notification.requestPermission(); } catch { /* In-app alert remains available. */ }
  }
  if (run === waitRun && waitEnd) updateWait();
};

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && waitEnd) updateWait();
});

const healthQuestions = [
  {
    question:'ごはんを食べる前にするとよいのは？',
    choices:['手を洗う','靴を履き替える'],
    answer:0, explanation:'食事の前は、石けんと流水で手を洗いましょう。',
    source:'https://www.maff.go.jp/j/syouan/seisaku/foodpoisoning/handwash.html'
  },
  {
    question:'お薬手帳には何を書きますか？',
    choices:['今日の天気','使っているお薬の名前'],
    answer:1, explanation:'使っている薬を記録しておくと、診察や薬局で薬の情報を伝えやすくなります。',
    source:'https://www.pmda.go.jp/files/000226365.pdf#page=7'
  },
  {
    question:'むし歯の予防に役立つ習慣は？',
    choices:['毎日歯をみがく','歯みがきを週末だけにする'],
    answer:0, explanation:'フッ化物入りの歯みがき剤を使った毎日の歯みがきは、むし歯予防に役立ちます。',
    source:'https://kennet.mhlw.go.jp/information/information/teeth/h-02-007.html'
  },
  {
    question:'暑い日の水分補給は、いつするのがよいですか？',
    choices:['のどがカラカラになるまで待つ','のどが渇く前からこまめにとる'],
    answer:1, explanation:'暑い日は、のどの渇きを感じる前からこまめに水分をとりましょう。',
    source:'https://www.env.go.jp/content/900517538.pdf#page=2'
  },
  {
    question:'日本で救急車を呼ぶときの番号は？',
    choices:['119','110'],
    answer:0, explanation:'救急車が必要なときは119番です。電話では場所と何があったかを伝えます。',
    source:'https://www.fdma.go.jp/mission/enrichment/kyukyumusen_kinkyutuhou/119.html'
  }
];

function showHealthQuiz(host) {
  let index = 0;
  let score = 0;
  function render() {
    const item = healthQuestions[index];
    if (!item) {
      host.innerHTML = `<div class="visit-panel"><h3>${score} / ${healthQuestions.length} 問正解</h3><button type="button" class="close">もう一度</button></div>`;
      host.querySelector('button').onclick = () => showHealthQuiz(host);
      return;
    }
    host.innerHTML = `<div class="visit-panel">
      <p>${index + 1} / ${healthQuestions.length} 問</p><h3>${item.question}</h3>
      ${item.choices.map((choice, i) => `<button type="button" class="quiz-choice" data-choice="${i}">${choice}</button>`).join('')}
      <div class="quiz-feedback" role="status"></div>
      <button type="button" class="close quiz-next" hidden>次へ</button>
    </div>`;
    const choices = host.querySelectorAll('[data-choice]');
    const next = host.querySelector('.quiz-next');
    choices.forEach((choice, i) => {
      choice.onclick = () => {
        if (i === item.answer) score++;
        choices.forEach(button => { button.disabled = true; });
        choices[item.answer].classList.add('correct');
        host.querySelector('.quiz-feedback').innerHTML =
          `<p><strong>${i === item.answer ? '正解です' : '正解は「' + item.choices[item.answer] + '」です'}</strong></p>
          <p>${item.explanation}</p><p><a href="${item.source}" target="_blank" rel="noopener">くわしい解説</a></p>`;
        next.hidden = false;
      };
    });
    next.textContent = index === healthQuestions.length - 1 ? '結果を見る' : '次へ';
    next.onclick = () => { index++; render(); };
  }
  render();
}

function openClinicVisitMenu(name, host) {
  if (name === '近隣薬局マップ') {
    host.innerHTML = `<div class="visit-panel">
      <p>Google マップで現在地周辺の調剤薬局を探せます。別の地域は地名を入力してください。</p>
      <a class="close visit-button" href="https://www.google.com/maps/search/?api=1&amp;query=調剤薬局" target="_blank" rel="noopener">周辺の薬局を地図で見る</a>
      <form class="plan-form"><label>地域名<input name="area" required maxlength="80" placeholder="例：沖縄県那覇市"></label>
      <button type="submit" class="close">指定した地域を地図で見る</button></form>
    </div>`;
    host.querySelector('form').onsubmit = event => {
      event.preventDefault();
      const area = new FormData(event.currentTarget).get('area').trim();
      if (area) window.open('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(area + ' 調剤薬局'), '_blank', 'noopener');
    };
    return;
  }
  showVisitRecords(name, host);
}

function visitDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('clinic-visit-records', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('records', {keyPath:'id', autoIncrement:true});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function useVisitRecords(mode, action) {
  const database = await visitDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction('records', mode);
      const request = action(transaction.objectStore('records'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

function showVisitRecords(kind, host) {
  const feedback = kind === '満足度アンケート';
  const medicine = kind === '処方薬の記録';
  const skin = kind === '肌トラブルの記録';
  const ratings = '<option value="">選択してください</option><option>5 とても満足</option><option>4 満足</option><option>3 普通</option><option>2 やや不満</option><option>1 不満</option>';
  const panel = document.createElement('div');
  panel.className = 'visit-panel';
  panel.innerHTML = `
    <p>${feedback ? '回答はこのブラウザに保存されます。クリニックには送信されません。' : '記録と写真はこのブラウザに保存されます。'}</p>
    <form class="plan-form">
      <label>${medicine ? '処方日' : '日付'}<input type="date" name="date" required></label>
      ${feedback
        ? `<label>受付の満足度<select name="reception" required>${ratings}</select></label>
           <label>診察の満足度<select name="consultation" required>${ratings}</select></label>
           <label>改善してほしい点（任意）<textarea name="note" rows="4" maxlength="2000"></textarea></label>`
        : `<label>${medicine ? '薬の名前' : '症状・部位'}<input name="title" required maxlength="120"></label>
           <label>${medicine ? '使い方などのメモ' : '症状の経過メモ'}（任意）<textarea name="note" rows="4" maxlength="2000"></textarea></label>
           <label>写真（任意・最大4枚、各10MB）<input name="photos" type="file" accept="image/*" multiple></label>`}
      <button type="submit" class="close">保存</button>
    </form>
    <p class="record-status" role="status"></p>
    <h3>${feedback ? '保存した回答' : '保存した記録'}</h3>
    ${skin ? '<div class="plan-actions record-views" role="group" aria-label="記録の表示形式"><button type="button" data-view="timeline" aria-pressed="true">タイムライン</button><button type="button" data-view="list" aria-pressed="false">一覧</button></div>' : ''}
    <div class="record-list${skin ? ' skin-timeline' : ''}"></div>`;
  host.replaceChildren(panel);
  const form = panel.querySelector('form');
  const date = form.elements.date;
  const now = new Date();
  date.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const status = panel.querySelector('.record-status');
  const list = panel.querySelector('.record-list');
  const submit = form.querySelector('button');
  const viewButtons = panel.querySelectorAll('[data-view]');
  viewButtons.forEach(button => {
    button.onclick = () => {
      list.classList.toggle('skin-timeline', button.dataset.view === 'timeline');
      viewButtons.forEach(option => option.setAttribute('aria-pressed', option === button));
    };
  });

  async function load() {
    const records = (await useVisitRecords('readonly', store => store.getAll()))
      .filter(record => record.kind === kind)
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    list.replaceChildren();
    if (!records.length) list.textContent = 'まだ記録はありません。';
    for (const record of records) {
      const entry = document.createElement('section');
      entry.className = 'plan-row';
      entry.innerHTML = '<strong></strong><p class="plan-note"></p><div class="visit-photos"></div><div class="plan-actions"><button type="button">削除</button></div>';
      const title = entry.querySelector('strong');
      if (skin) {
        const dateLabel = document.createElement('time');
        dateLabel.className = 'record-date';
        dateLabel.dateTime = record.date;
        dateLabel.textContent = record.date.replaceAll('-', '/');
        entry.prepend(dateLabel);
        title.textContent = record.title;
        title.after(entry.querySelector('.visit-photos'));
      } else {
        title.textContent = [record.date, record.title].filter(Boolean).join('　');
      }
      entry.querySelector('p').textContent = feedback
        ? ['受付 ' + record.reception, '診察 ' + record.consultation, record.note].join('\n')
        : record.note;
      for (const photo of record.photos || []) {
        const image = document.createElement('img');
        image.alt = '記録に添付した写真';
        const reader = new FileReader();
        reader.onload = () => { image.src = reader.result; };
        reader.readAsDataURL(photo);
        entry.querySelector('.visit-photos').append(image);
      }
      entry.querySelector('button').onclick = async event => {
        if (!window.confirm('この記録を削除しますか？')) return;
        const button = event.currentTarget;
        button.disabled = true;
        try {
          await useVisitRecords('readwrite', store => store.delete(record.id));
          entry.remove();
          if (!list.children.length) list.textContent = 'まだ記録はありません。';
          status.textContent = '削除しました。';
        } catch {
          status.textContent = '削除できませんでした。';
          button.disabled = false;
        }
      };
      list.append(entry);
    }
  }

  load().catch(() => { status.textContent = '記録を読み込めませんでした。'; });
  form.onsubmit = async event => {
    event.preventDefault();
    const data = new FormData(form);
    const photos = feedback ? [] : Array.from(form.elements.photos.files);
    const title = data.get('title')?.trim();
    if (!feedback && !title) {
      status.textContent = medicine ? '薬の名前を入力してください。' : '症状・部位を入力してください。';
      return;
    }
    if (photos.length > 4 || photos.some(photo => !photo.type.startsWith('image/') || photo.size > 10 * 1024 * 1024)) {
      status.textContent = '画像を4枚まで、1枚10MB以下で選んでください。';
      return;
    }
    submit.disabled = true;
    const record = {
      kind, title, date: data.get('date'), note: data.get('note').trim(), photos,
      reception: data.get('reception'), consultation: data.get('consultation')
    };
    try {
      await useVisitRecords('readwrite', store => store.add(record));
      form.reset();
      date.value = record.date;
      status.textContent = '保存しました。';
      await load().catch(() => { status.textContent = '保存しました。記録を表示するには画面を開き直してください。'; });
    } catch {
      status.textContent = '保存できませんでした。ブラウザの保存設定や空き容量をご確認ください。';
    } finally {
      submit.disabled = false;
    }
  };
}
