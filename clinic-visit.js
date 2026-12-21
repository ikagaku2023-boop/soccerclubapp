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

const quizTopics = {
  '医療・皮膚科': [
    {question:'にきびの初期にできる「面皰（めんぽう）」では、何が起きていますか？', choices:['汗の出口に水がたまる','毛穴に皮脂がたまる','皮膚の色素が減る'], answer:1, explanation:'毛穴の出口が詰まり、中に皮脂がたまった状態です。', source:'https://qa.dermatol.or.jp/qa25/q04.html'},
    {question:'乾燥してかゆい肌を洗うとき、刺激が少ない方法は？', choices:['熱めのお湯で短く洗う','タオルで角質を落とす','泡を使って手でやさしく洗う'], answer:2, explanation:'こすらずに洗い、洗浄剤をよくすすぎます。乾燥する肌には保湿も大切です。', source:'https://qa.dermatol.or.jp/qa1/q24.html'},
    {question:'手持ちの薬と新しく出る薬の飲み合わせを相談するとき、伝えるとよい情報は？', choices:['市販薬やサプリを含めて使っているもの','同じ病院で出た薬だけ','毎日飲む処方薬だけ'], answer:0, explanation:'頓服や市販薬、サプリも含めて薬剤師に伝えると、組み合わせを確認しやすくなります。', source:'https://www.pmda.go.jp/files/000226365.pdf#page=7'}
  ],
  '時事問題': [
    {question:'2026年の男子サッカーW杯で、本大会の出場チーム数は？', choices:['32','40','48'], answer:2, explanation:'48チームが参加する大会で、カナダ・メキシコ・米国の3か国が開催国です。', source:'https://www.fifa.com/en/articles/world-cup-2026-who-has-qualified'},
    {question:'2026年の冬季五輪で初めて正式競技になったのは？', choices:['山岳スキー','スノーボード','カーリング'], answer:0, explanation:'山岳スキーは、雪山の登りと滑降を組み合わせてタイムを競います。', source:'https://support.olympics.com/hc/en-gb/articles/43002641636755-What-new-sports-will-be-at-the-Olympic-Winter-Games-Milano-Cortina-2026'},
    {question:'2025年の大阪・関西万博が開かれた島は？', choices:['舞洲（まいしま）','夢洲（ゆめしま）','咲洲（さきしま）'], answer:1, explanation:'会場は大阪市の夢洲。会期は4月13日から10月13日まででした。', source:'https://www.expo2025.or.jp/overview/'}
  ],
  '一般常識': [
    {question:'縮尺2万5千分の1の地図で、4cmは実際にはどのくらい？', choices:['100m','1km','10km'], answer:1, explanation:'地図の1cmは実際の250m。4cmなら250mの4倍で1kmです。'},
    {question:'「雨模様」の本来の意味に近いのは？', choices:['雨が降りそうな様子','雨がやんだ直後','雨が強くなる様子'], answer:0, explanation:'空が曇るなど、今にも雨が降り出しそうな様子を表します。'},
    {question:'2割引きになった1,000円の商品を、さらに1割引きで買うといくら？', choices:['700円','800円','720円'], answer:2, explanation:'最初の割引で800円。そこから800円の1割にあたる80円を引いて720円です。'}
  ]
};

function showHealthQuiz(host, topic) {
  if (!topic) {
    host.innerHTML = '<div class="visit-panel"><h3>ジャンルを選ぶ</h3><p>各3問。回答ごとに解説を読めます。</p></div>';
    for (const name of Object.keys(quizTopics)) {
      const button = document.createElement('button');
      button.className = 'quiz-choice';
      button.textContent = name;
      button.onclick = () => showHealthQuiz(host, name);
      host.firstElementChild.append(button);
    }
    return;
  }
  const healthQuestions = quizTopics[topic];
  let index = 0;
  let score = 0;
  function render() {
    const item = healthQuestions[index];
    if (!item) {
      host.innerHTML = `<div class="visit-panel"><h3>${score} / ${healthQuestions.length} 問正解</h3><button type="button" class="close">ジャンルを選び直す</button></div>`;
      host.querySelector('button').onclick = () => showHealthQuiz(host);
      return;
    }
    host.innerHTML = `<div class="visit-panel">
      <p>${topic}　${index + 1} / ${healthQuestions.length} 問</p><h3>${item.question}</h3>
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
          <p>${item.explanation}</p>${item.source ? '<a href="' + item.source + '" target="_blank" rel="noopener">出典を見る</a>' : ''}`;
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
  const submit = form.querySelector('[type="submit"]');
  if (medicine) {
    const preview = document.createElement('div');
    preview.setAttribute('aria-live', 'polite');
    form.elements.title.closest('label').after(preview);
    form.elements.title.placeholder = '例：ひるど、フェキソ、べぴお';
    form.elements.title.oninput = () => renderMedicine(preview, form.elements.title.value, name => {
      form.elements.title.value = name;
      form.elements.title.oninput();
    });
    renderMedicine(preview, '');
    form.onreset = () => renderMedicine(preview, '');
  }
  if (skin) {
    const guide = document.createElement('section');
    guide.className = 'input-guide';
    guide.innerHTML = '<h3>症状の解説と対処の目安</h3><div class="text-guide" aria-live="polite"></div><div class="photo-guide"></div>';
    submit.before(guide);
    const text = guide.querySelector('.text-guide');
    const photos = guide.querySelector('.photo-guide');
    const refresh = () => {
      text.replaceChildren();
      if (form.elements.title.value.trim() || form.elements.note.value.trim()) {
        renderSkinText(text, form.elements.title.value + ' ' + form.elements.note.value);
      } else {
        guideLine(text, '症状を入力するか写真を選ぶと、ここで確認できます。');
      }
    };
    form.elements.title.oninput = form.elements.note.oninput = refresh;
    form.elements.photos.onchange = () => {
      photos.replaceChildren();
      const files = Array.from(form.elements.photos.files);
      if (files.length > 4 || files.some(file => !file.type.startsWith('image/') || file.size > 10 * 1024 * 1024)) {
        guideLine(photos, '画像を4枚まで、各10MB以下で選んでください。');
        return;
      }
      renderSkinPhotos(photos, {photos:files});
    };
    form.onreset = () => queueMicrotask(() => { refresh(); photos.replaceChildren(); });
    refresh();
  }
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
      if (!feedback) {
        const guide = document.createElement('details');
        guide.open = true;
        const summary = document.createElement('summary');
        summary.textContent = medicine ? 'この薬について' : '症状の解説・写真を確認';
        const body = document.createElement('div');
        guide.append(summary, body);
        entry.querySelector('.plan-actions').before(guide);
        if (medicine) renderMedicine(body, record.title);
        else {
          renderSkinText(body, [record.title, record.note].join(' '));
          renderSkinPhotos(body, record);
        }
      }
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
      kind, title, features: Array.from(form.querySelectorAll('.photo-guide select'), select => select.value), date: data.get('date'), note: data.get('note').trim(), photos,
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

const medicineProducts = [
  {
    aliases: ['ディフェリン', 'アダパレン'],
    names: ['ディフェリンゲル0.1%'],
    effect: 'にきびの原因になる毛穴のつまりを改善する塗り薬です。',
    usage: '通常は1日1回、寝る前に顔を洗ってから、指示された部分に塗ります。目や唇のまわりは避けてください。',
    caution: '妊娠中、または妊娠の可能性がある方は使えません。使い始めに乾燥したり、ヒリヒリしたりすることがあります。刺激が強いときは処方元に相談してください。',
    url: 'https://www.pmda.go.jp/PmdaSearch/iyakuDetail/ResultDataSetPDF/730155_2699711Q1027_2_03'
  },
  {
    aliases: ['ベピオ', '過酸化ベンゾイル', 'カサンカベンゾイル'],
    names: ['ベピオゲル2.5%', 'ベピオローション2.5%'],
    effect: 'にきびの原因になる菌を減らし、毛穴のつまりを改善する塗り薬です。',
    usage: '通常は1日1回、顔を洗ったあと、指示された部分に塗ります。目や唇につかないようにしましょう。',
    caution: '髪や衣類につくと色が抜けることがあります。強い刺激があるときや、赤み・腫れが広がるときは使用をやめて処方元に連絡してください。',
    url: 'https://www.pmda.go.jp/PmdaSearch/iyakuDetail/ResultDataSetPDF/730155_2699712Q1021_1_13'
  },
  {
    aliases: ['ヒルドイド', 'ヘパリン類似物質', 'ヘパリンルイジブッシツ'],
    names: ['ヒルドイドソフト軟膏0.3%', 'ヒルドイドクリーム0.3%', 'ヒルドイドローション0.3%', 'ヒルドイドフォーム0.3%'],
    effect: '乾燥した皮膚にうるおいを保つ塗り薬です。しもやけなどにも使われます。',
    usage: '薬袋に書かれた回数に合わせて、指示された部分にやさしくのばします。',
    caution: '傷口に直接塗るのは避けてください。血友病など、出血が止まりにくい病気がある方は、使う前に医師や薬剤師に伝えてください。',
    url: 'https://www.pmda.go.jp/PmdaSearch/bookSearch/01/04987213111098'
  },
  {
    aliases: ['アレグラ', 'フェキソフェナジン', 'フェキソフェナジン塩酸塩'],
    names: ['アレグラ錠30mg', 'アレグラ錠60mg'],
    effect: 'じんましんや湿疹のかゆみ、アレルギーによる鼻水やくしゃみを和らげる飲み薬です。',
    usage: '通常は1日2回飲みます。年齢などによって飲む量が変わるので、1回に何錠飲むかは薬袋を確認してください。',
    caution: '胃薬の中には、一緒に飲むとこの薬が効きにくくなるものがあります。胃薬を使っている方は、飲むタイミングを薬剤師に確認してください。',
    url: 'https://www.pmda.go.jp/PmdaSearch/rdDetail/iyaku/4490023F1024_1?user=2'
  },
  {
    aliases: ['リンデロン', 'ベタメタゾン吉草酸エステル'],
    names: ['リンデロン-V軟膏0.12%', 'リンデロン-Vクリーム0.12%'],
    effect: '湿疹などで皮膚が赤くなったり、かゆくなったりしたときに、炎症を抑えるステロイドの塗り薬です。',
    usage: '医師に言われた場所に、薬袋に書かれた回数だけ塗ります。',
    caution: '別の発疹に自分の判断で使うのは避けてください。塗ってもよくならないときや悪化したときは、使用をやめて処方元に相談してください。',
    url: 'https://www.pmda.go.jp/PmdaSearch/rdDetail/iyaku/2646701M2156_2?user=2'
  }
];

function guideLine(parent, text) {
  const line = document.createElement('p');
  line.textContent = text;
  parent.append(line);
  return line;
}

function guideLink(parent, label, href) {
  const link = document.createElement('a');
  link.className = 'record-guide-link';
  link.href = href;
  link.textContent = label;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  parent.append(link);
}

function normalizeMedicine(value) {
  return value.normalize('NFKC').toLowerCase()
    .replace(/[ぁ-ゖ]/g, letter => String.fromCharCode(letter.charCodeAt(0) + 96))
    .replace(/ナンコウ/g, '軟膏').replace(/ジョウ/g, '錠')
    .replace(/ミリグラム/g, 'mg').replace(/パーセント/g, '%')
    .replace(/\s/g, '').replace(/[−‐–]/g, '-');
}

// Allow a single kana insertion, omission, substitution or adjacent swap in a name.
function closeMedicineName(query, alias) {
  if (query.length < 3 || Math.abs(query.length - alias.length) > 1) return false;
  let index = 0;
  while (index < query.length && query[index] === alias[index]) index++;
  const q = query.slice(index);
  const a = alias.slice(index);
  if (query.length > alias.length) return q.slice(1) === a;
  if (query.length < alias.length) return q === a.slice(1);
  return q.slice(1) === a.slice(1) ||
    (q[0] === a[1] && q[1] === a[0] && q.slice(2) === a.slice(2));
}

function medicineCandidates(input) {
  const parts = [];
  const query = input.replace(/\d+(?:\.\d+)?(?:mg|%)?|ソフト|軟膏|クリーム|ローション|フォーム|ゲル|錠|[-a-z]+/g, part => {
    parts.push(part);
    return '';
  });
  if (query.length < 2) return [];
  const matches = [];
  for (const product of medicineProducts) {
    const aliases = product.aliases.map(normalizeMedicine);
    const direct = aliases.some(alias => alias.includes(query));
    if (!direct && !aliases.some(alias => closeMedicineName(query, alias))) continue;
    for (const label of product.names) {
      const full = normalizeMedicine(label);
      if (parts.every(part => {
        if (/^\d/.test(part)) {
          const strength = full.match(/\d+(?:\.\d+)?(?:mg|%)?/);
          return strength && (strength[0] === part || strength[0].replace(/mg|%/, '') === part);
        }
        return full.includes(part);
      })) matches.push({label, direct});
    }
  }
  return matches.sort((a, b) => Number(b.direct) - Number(a.direct)).map(match => match.label);
}

function renderMedicine(host, name, choose) {
  host.replaceChildren();
  if (!name?.trim()) {
    guideLink(host, '薬の名前から調べる（PMDA）', 'https://www.pmda.go.jp/PmdaSearch/iyakuSearch/');
    return;
  }
  const input = normalizeMedicine(name);
  const product = medicineProducts.find(item => item.names.some(label => normalizeMedicine(label) === input));
  if (!product) {
    const matches = medicineCandidates(input);
    if (matches.length) {
      guideLine(host, '似た名前・同じ成分の候補です。薬袋の正式名、剤形、規格が一致するものを選んでください。');
      for (const label of matches) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'quiz-choice';
        button.textContent = label;
        button.onclick = () => choose ? choose(label) : renderMedicine(host, label);
        host.append(button);
      }
      guideLink(host, '候補にない薬を調べる（PMDA）', 'https://www.pmda.go.jp/PmdaSearch/iyakuSearch/');
      return;
    }
  }
  if (!product) {
    guideLine(host, 'この名前のお薬の説明はまだありません。薬袋に書かれた名前で検索できます。');
    guideLink(host, '医療用医薬品を検索（PMDA）', 'https://www.pmda.go.jp/PmdaSearch/iyakuSearch/');
    return;
  }
  const card = document.createElement('section');
  card.className = 'input-guide medicine-guide';
  const heading = document.createElement('h3');
  heading.textContent = product.names.find(label => normalizeMedicine(label) === input);
  card.append(heading);
  const summary = document.createElement('dl');
  for (const [question, answer] of [
    ['何に効く？', product.effect],
    ['どう使う？', product.usage],
    ['何に気をつける？', product.caution]
  ]) {
    const term = document.createElement('dt');
    term.textContent = question;
    const detail = document.createElement('dd');
    detail.textContent = answer;
    summary.append(term, detail);
  }
  card.append(summary);
  guideLine(card, 'あなたに合った量・回数・期間は、薬袋や医師・薬剤師の説明を確認してください。');
  guideLink(card, 'この薬の詳しい情報（PMDA）', product.url);
  host.append(card);
}

const appearanceNotes = {
  flaky: '表面に粉や皮むけが見える場合は、こすったり、皮をむいたりせず、いつから続くかを記録しましょう。',
  bumps: '盛り上がりが見える場合は、つぶさず、数や広がりの変化を診察で伝えましょう。',
  blister: '水ぶくれのように見える場合は、つぶさず、早めに医療機関に相談してください。',
  unclear: '写真から特徴を絞れません。部位全体と気になる部分を自然な明るさで撮ると、診察で経過を伝えやすくなります。'
};

function renderSkinText(host, memo) {
  guideLine(host, '記録した言葉に関連する一般的なケアです。病名や重症度の判断には診察が必要です。');
  if (/かゆ|痒|乾燥|カサカサ|かさかさ/.test(memo)) {
    guideLine(host, '乾燥・かゆみがあるときは、洗うときに強くこすらず、乾燥する部分の保湿について相談しましょう。');
    guideLink(host, 'スキンケアの解説（日本皮膚科学会）', 'https://qa.dermatol.or.jp/qa1/q24.html');
  }
  if (/にきび|ニキビ|吹き出物/.test(memo)) {
    guideLine(host, 'にきびが気になるときは、洗顔料でやさしく洗いましょう。洗顔後につっぱる場合は保湿を。続くときは皮膚科で相談できます。');
    guideLink(host, 'にきびと洗顔（日本皮膚科学会）', 'https://qa.dermatol.or.jp/qa3/q18.html');
  }
  if (/赤み|赤い|赤く|腫れ|はれ|痛み|痛い/.test(memo)) guideLine(host, '赤みや腫れ、痛みがある場合は、広がった範囲や変化した時刻を記録しましょう。熱感や痛みが強くなるときは早めに受診してください。');
  if (/水ぶくれ|水疱|水泡/.test(memo)) guideLine(host, appearanceNotes.blister);
  if (/ぶつぶつ|ブツブツ|ぽつぽつ|ポツポツ/.test(memo)) guideLine(host, appearanceNotes.bumps);
  guideLine(host, '発疹が急に広がる、痛みや発熱を伴う場合は早めに受診してください。発疹とともに今まさに息苦しい、飲み込みにくい場合は119番に連絡してください。');
  guideLink(host, '発疹の受診目安（米国皮膚科学会・英語）', 'https://www.aad.org/public/everyday-care/itchy-skin/rash/rash-101');
}

function renderSkinPhotos(host, record) {
  if (record.photos?.length) guideLine(host, '写真の見た目に近い特徴を選ぶと、対処の目安が表示されます。端末の画像AIが使える場合は自動確認も選べます。');
  for (const [index, photo] of (record.photos || []).entries()) {
    const label = document.createElement('label');
    label.textContent = '写真' + (index + 1) + 'の見た目 ';
    const select = document.createElement('select');
    select.add(new Option('特徴を選ぶ', ''));
    for (const [key, text] of Object.entries({flaky:'粉ふき・皮むけ', bumps:'ぶつぶつ', blister:'水ぶくれのよう', unclear:'よくわからない'})) {
      select.add(new Option(text, key));
    }
    label.append(select);
    const row = document.createElement('p');
    row.append(label);
    host.append(row);
    const result = guideLine(host, '');
    result.setAttribute('role', 'status');
    select.onchange = () => { result.textContent = appearanceNotes[select.value] || ''; };
    if (record.features?.[index] && Object.hasOwn(appearanceNotes, record.features[index])) {
      select.value = record.features[index];
      select.onchange();
    }
    const model = globalThis.LanguageModel;
    const options = {expectedInputs:[{type:'text', languages:['en']}, {type:'image'}], expectedOutputs:[{type:'text', languages:['en']}]};
    if (!model?.availability) continue;
    model.availability(options).then(state => {
      if (state === 'unavailable') return;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = '端末のAIで写真の特徴を確認';
      row.append(button);
      button.onclick = async () => {
        button.disabled = true;
        select.disabled = true;
        result.textContent = '端末内で写真を確認中です。初回はモデルの準備に時間がかかります。';
        let session;
        try {
          session = await model.create(options);
          const raw = await session.prompt([{role:'user', content:[
            {type:'text', value:'Describe visible surface appearance only. Choose flaky, bumps, blister, or unclear. Use unclear for non-skin, low quality or uncertainty. Do not diagnose.'},
            {type:'image', value:photo}
          ]}], {responseConstraint:{type:'object', properties:{feature:{type:'string', enum:Object.keys(appearanceNotes)}}, required:['feature']}});
          const feature = JSON.parse(raw).feature;
          select.value = Object.hasOwn(appearanceNotes, feature) ? feature : 'unclear';
          result.textContent = '写真からの候補です。実際の見た目に合わせて選び直せます。' + appearanceNotes[select.value];
        } catch {
          result.textContent = '写真を自動で確認できませんでした。見た目の特徴を選んでください。';
        } finally {
          session?.destroy();
          select.disabled = false;
          button.disabled = false;
        }
      };
    }).catch(() => {});
  }
}
