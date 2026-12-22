// Set only the project's HTTPS URL and public publishable key here.
const clinicDmConfig = { url: 'https://oqliiaiaothoxsadtwvy.supabase.co', publishableKey: 'sb_publishable_VTjmEC8iKSAv7GO42vHU-Q_1-PuJNgR' };
const friendCodePattern = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
function scannedFriendCode() {
  const value = new URLSearchParams(location.hash.slice(1)).get('friend') || '';
  return friendCodePattern.test(value) ? value : '';
}
let clinicDmSession;
function openClinicDm(host) {
  const panel = document.createElement('div');
  panel.className = 'visit-panel dm-panel';
  host.replaceChildren(panel);
  function element(parent, tag, value) {
    const node = document.createElement(tag);
    node.textContent = value || '';
    parent.append(node);
    return node;
  }
  if (!clinicDmConfig.url || !clinicDmConfig.publishableKey) {
    element(panel,'h3','フレンドDMは準備中です');
    element(panel,'p','クリニックの接続設定が完了すると、フレンド申請とメッセージの送受信を利用できます。');
    return;
  }
  const status = element(panel,'p');
  status.setAttribute('role','status');
  const view = element(panel,'div');
  async function api(path, method='GET', data) {
    const headers = {apikey:clinicDmConfig.publishableKey, 'Content-Type':'application/json'};
    if (clinicDmSession) headers.Authorization = 'Bearer ' + clinicDmSession.access_token;
    const response = await fetch(clinicDmConfig.url + path, {method,headers,body:JSON.stringify(data),cache:'no-store'});
    if (!response.ok) {
      if (response.status === 401 && clinicDmSession) { clinicDmSession = null; login(); }
      throw Error(response.status === 409 ? '申請済みです。更新して確認してください。' : '操作できませんでした。ログイン情報と接続状況を確認してください。');
    }
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }
  function button(parent,label,action) {
    const b = element(parent,'button',label);
    b.type='button'; b.className='quiz-choice';
    b.onclick=async()=>{ b.disabled=true; status.textContent=''; try { await action(); } catch(e){status.textContent=e.message;} finally {b.disabled=false;} };
  }
  function field(parent,label,type,limit) {
    const wrap=element(parent,'label',label);
    const input=element(wrap,'input'); input.type=type; input.maxLength=limit;
    return input;
  }
  function login(register=false) {
    view.replaceChildren(); view.className='plan-form';
    element(view,'h3',register?'アカウントを作る':'フレンドDMにログイン');
    const nick=register ? field(view,'表示名','text',80) : null;
    const email=field(view,'メールアドレス','email',254), pass=field(view,'パスワード','password',256);
    email.autocomplete='email'; pass.autocomplete=register?'new-password':'current-password';
    if (!register) button(view,'ログイン',async()=>{
      clinicDmSession=await api('/auth/v1/token?grant_type=password','POST',{email:email.value.trim(),password:pass.value});
      await contacts();
    });
    if (register) button(view,'登録する',async()=>{
      if (!nick.value.trim()) throw Error('表示名を入力してください。');
      if (!email.value.trim() || !email.checkValidity() || pass.value.length < 8) throw Error('メールアドレスと8文字以上のパスワードを入力してください。');
      const result=await api('/auth/v1/signup?redirect_to='+encodeURIComponent(location.origin+location.pathname),'POST',{email:email.value.trim(),password:pass.value,data:{dm_name:nick.value.trim()}});
      if (result?.access_token) {
        clinicDmSession=result;
        await contacts();
      } else {
        login();
        status.textContent='確認メールが届いたらリンクを開き、この画面に戻ってログインしてください。登録済みの方はログインしてください。';
      }
    });
    button(view,register?'ログインに戻る':'初めての方はこちら',()=>login(!register));
  }
  async function contacts() {
    const [profiles,links]=await Promise.all([api('/rest/v1/clinic_profiles?select=name,friend_code'),api('/rest/v1/clinic_friends?select=*')]);
    view.replaceChildren();
    button(view,'ログアウト',async()=>{try { await api('/auth/v1/logout','POST'); } finally {clinicDmSession=null;login();} });
    if (!profiles.length && clinicDmSession.user.user_metadata?.dm_name) {
      await api('/rest/v1/clinic_profiles','POST',{name:clinicDmSession.user.user_metadata.dm_name.slice(0,80)});
      return contacts();
    }
    if (!profiles.length) {
      const name=field(view,'フレンドに表示する名前','text',80);
      button(view,'フレンドコードを作る',async()=>{
        if (!name.value.trim()) throw Error('表示名を入力してください。');
        await api('/rest/v1/clinic_profiles','POST',{name:name.value.trim()}); await contacts();
      });
      return;
    }
    const add=element(view,'details');
    element(add,'summary','＋ フレンド追加');
    add.open=!!scannedFriendCode() || !links.length;
    button(add,'招待リンクを共有',async()=>{
      const url=new URL(location.pathname,location.origin);
      url.hash='friend='+profiles[0].friend_code;
      if (navigator.share) {
        try {await navigator.share({title:'フレンドDMへの招待',url:url.href});} catch(e){if(e.name!=='AbortError') throw e;}
      } else {await navigator.clipboard.writeText(url.href);status.textContent='招待リンクをコピーしました。';}
    });
    const mine=field(add,'自分のフレンドコード（相手に共有）','text',36);
    mine.readOnly=true; mine.value=profiles[0].friend_code; mine.onclick=()=>mine.select();
    const qrPanel=element(add,'details');
    element(qrPanel,'summary','自分のフレンドQRコードを表示');
    element(qrPanel,'p','相手のスマホのカメラで読み取ってください。');
    qrPanel.ontoggle=()=>{
      if (!qrPanel.open || qrPanel.querySelector('img')) return;
      const invite=new URL(location.pathname,location.origin);
      invite.hash='friend='+mine.value;
      const qr=qrcode(0,'M');
      qr.addData(invite.href);
      qr.make();
      const image=element(qrPanel,'img');
      image.alt='自分のフレンド申請用QRコード';
      image.style.cssText='display:block;width:260px;max-width:100%;height:auto;margin:auto;image-rendering:pixelated';
      image.src=qr.createDataURL(6,24);
    };
    const code=field(add,'相手のフレンドコード','text',40);
    if (scannedFriendCode()) {
      code.value=scannedFriendCode();
      element(add,'p','QRコードから入力しました。登録するには「フレンド申請」を押してください。');
    }
    button(add,'フレンド申請',async()=>{
      const value=code.value.trim().toLowerCase();
      if (!friendCodePattern.test(value) || value===mine.value) throw Error('相手のフレンドコードを確認してください。');
      await api('/rest/v1/rpc/clinic_request_friend','POST',{code:value});
      if (scannedFriendCode()) history.replaceState(null,'',location.pathname+location.search);
      await contacts();
    });
    button(view,'一覧を更新',contacts);
    element(view,'h3','フレンド');
    if (!links.length) element(view,'p','まだフレンド申請はありません。');
    for (const f of links) {
      const incoming=f.doctor===clinicDmSession.user.id;
      const name=incoming ? f.patient_name : f.recipient_name;
      if (f.approved) button(view,name+' さんとのDM',()=>chat(f,name));
      else if (incoming) button(view,name+' さんの申請を承認',async()=>{await api('/rest/v1/clinic_friends?id=eq.'+f.id,'PATCH',{approved:true});await contacts();});
      else element(view,'p',name+' さんの承認待ち');
    }
  }
  async function chat(f,name) {
    view.replaceChildren();
    const room=element(view,'section'); room.className='dm-room';
    const head=element(room,'header');
    button(head,'‹ 一覧',contacts);
    element(head,'strong',name);
    const log=element(room,'div'); log.className='dm-thread'; log.setAttribute('aria-label','会話履歴');
    const compose=element(room,'div'); compose.className='dm-compose';
    const draft=element(compose,'textarea'); draft.maxLength=2000; draft.rows=1;
    draft.placeholder='メッセージを入力'; draft.setAttribute('aria-label',draft.placeholder);
    let sequence=0, last='';
    async function refresh() {
      const request=++sequence;
      const rows=await api('/rest/v1/clinic_messages?friendship=eq.'+f.id+'&order=created_at.desc,id.desc&limit=100');
      if (!room.isConnected || request!==sequence) return;
      const key=rows.map(row=>row.id).join(',') || 'empty';
      if (key===last) return;
      const atEnd=!last || log.scrollHeight-log.scrollTop-log.clientHeight<60;
      last=key;log.replaceChildren();
      if (!rows.length) element(log,'p','最初のメッセージを送ってみましょう。');
      let day='';
      for(const m of rows.reverse()){
        const date=new Date(m.created_at);
        const label=date.toLocaleDateString('ja-JP');
        if(label!==day){element(log,'small',label);day=label;}
        const row=element(log,'div');row.className='dm-row'+(m.sender===clinicDmSession.user.id?' mine':'');
        element(row,'span',m.body);
        element(row,'time',date.toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'}));
      }
      if(atEnd) log.scrollTop=log.scrollHeight;
    }
    button(compose,'送信',async()=>{
      const body=draft.value.trim();
      if (!body) return;
      await api('/rest/v1/clinic_messages','POST',{friendship:f.id,body});
      if(draft.value.trim()===body) draft.value='';
      await refresh();log.scrollTop=log.scrollHeight;
    });
    async function poll() {
      if(!room.isConnected || !panel.closest('.overlay.open')) return;
      try {if(!document.hidden) await refresh();} catch(e){status.textContent=e.message;}
      if(room.isConnected) setTimeout(poll,4000);
    }
    await poll();
  }
  if (clinicDmSession) contacts().catch(e=>status.textContent=e.message); else login();
}

function openScannedFriendInvite() {
  if (scannedFriendCode()) document.querySelector('.dm-shortcut').click();
}
window.addEventListener('DOMContentLoaded',openScannedFriendInvite);
window.addEventListener('hashchange',openScannedFriendInvite);
