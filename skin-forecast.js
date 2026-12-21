const forecastRegions = [
  ['本島南部（那覇）', 26.21, 127.68],
  ['本島中部（沖縄市）', 26.33, 127.81],
  ['本島北部（名護）', 26.59, 127.98],
  ['久米島', 26.34, 126.81],
  ['宮古島（平良）', 24.81, 125.28],
  ['八重山（石垣）', 24.34, 124.16],
  ['与那国島', 24.47, 123.00],
  ['南大東島', 25.83, 131.23]
];

function forecastBadge(level, labels) {
  const face = ['🙂', '😐', '😣'][level];
  return '<span class="forecast-badge level-' + level + '"><span aria-hidden="true">' +
    face + '</span> ' + labels[level] + '</span>';
}

function openSkinForecast(host) {
  host.innerHTML = `
    <label>沖縄の地域<select class="forecast-region"></select></label>
    <div class="forecast-data" aria-live="polite"></div>
    <section class="forecast-part"><h3>海に行く日の肌対策</h3>
      <p>ラッシュガードで肌を覆い、泳いだ後や汗を拭いた後は日焼け止めを塗り直しましょう。</p>
      <p>ハブクラゲの刺傷が多いのは例年6〜9月です。泳ぐ前に現地の掲示を確認し、防止ネットのある遊泳区域を選びましょう。</p>
      <a href="https://www.pref.okinawa.jp/kurashikankyo/petgaiju/1018721/1005068/1005048.html" target="_blank" rel="noopener">沖縄県の注意報・ビーチ情報</a>
    </section>`;
  const select = host.querySelector('select');
  const panel = host.querySelector('.forecast-data');
  forecastRegions.forEach(([label], index) => select.add(new Option(label, index)));
  let activeRequest;

  async function refresh() {
    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;
    const timeout = setTimeout(() => request.abort(), 12000);
    const [, latitude, longitude] = forecastRegions[select.selectedIndex];
    panel.textContent = '今日の予報を取得しています…';
    const params = new URLSearchParams({
      latitude, longitude, timezone: 'Asia/Tokyo', forecast_days: 1,
      daily: 'uv_index_max', current: 'temperature_2m,relative_humidity_2m'
    });
    try {
      const response = await fetch('https://api.open-meteo.com/v1/forecast?' + params, {signal: request.signal});
      if (!response.ok) throw new Error('forecast unavailable');
      const {daily, current} = await response.json();
      const uv = daily.uv_index_max[0];
      const temp = current.temperature_2m;
      const humidity = current.relative_humidity_2m;
      if (![uv, temp, humidity].every(Number.isFinite)) throw new Error('missing values');
      if (request !== activeRequest) return;
      const uvLevel = uv >= 6 ? 2 : uv >= 3 ? 1 : 0;
      const sweatLevel = temp >= 30 || (temp >= 27 && humidity >= 70) ? 2 :
        temp >= 25 || (temp >= 22 && humidity >= 70) ? 1 : 0;
      const uvTips = ['長時間外にいるときは帽子を用意しましょう。','昼間の外出には帽子と日焼け止めを。','日中は日陰を選び、屋外の活動は朝夕にずらしましょう。'];
      const sweatTips = ['汗をかいたら柔らかいタオルでそっと押さえましょう。','汗拭き用のタオルを携帯し、湿った服は着替えましょう。','通気性のよい服と着替えを用意し、涼しい場所でこまめに休みましょう。'];
      panel.innerHTML = `
        <section class="forecast-part"><h3>今日の紫外線</h3>
          ${forecastBadge(uvLevel, ['弱い','中程度','強い以上'])}
          <p>予測最大UV指数　<strong>${uv}</strong></p><p>${uvTips[uvLevel]}</p>
        </section>
        <section class="forecast-part"><h3>気温・湿度と汗対策</h3>
          ${forecastBadge(sweatLevel, ['普段どおり','汗に注意','汗対策をしっかり'])}
          <p><strong>${temp}℃　湿度 ${humidity}%</strong></p><p>${sweatTips[sweatLevel]}</p>
          <small>汗対策は気温と湿度によるアプリ独自の目安です。</small>
        </section>`;
      const source = document.createElement('p');
      source.textContent = current.time.replace('T', ' ') + '（日本時間）の予測値　';
      const link = document.createElement('a');
      link.href = 'https://open-meteo.com/';
      link.textContent = 'Open-Meteo';
      source.append(link);
      panel.append(source);
    } catch {
      if (request !== activeRequest) return;
      panel.textContent = '予報を取得できませんでした。 ';
      const retry = document.createElement('button');
      retry.textContent = '再取得';
      retry.onclick = refresh;
      panel.append(retry);
    } finally {
      clearTimeout(timeout);
    }
  }
  select.onchange = refresh;
  refresh();
}
