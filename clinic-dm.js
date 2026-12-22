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
  panel.className = 'visit-panel';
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
  function login() {
    view.replaceChildren(); view.className='plan-form';
    element(view,'p','登録したメールアドレスでログインしてください。初めての方はメールアドレスとパスワードを入力して「新規登録」を押してください。');
    const email=field(view,'メールアドレス','email',254), pass=field(view,'パスワード','password',256);
    button(view,'ログイン',async()=>{
      clinicDmSession=await api('/auth/v1/token?grant_type=password','POST',{email:email.value.trim(),password:pass.value});
      await contacts();
    });
    button(view,'新規登録',async()=>{
      if (!email.value.trim() || !email.checkValidity() || pass.value.length < 8) throw Error('メールアドレスと8文字以上のパスワードを入力してください。');
      const result=await api('/auth/v1/signup?redirect_to='+encodeURIComponent(location.origin+location.pathname),'POST',{email:email.value.trim(),password:pass.value});
      if (result?.access_token) {
        clinicDmSession=result;
        await contacts();
      } else {
        status.textContent='確認メールが届いたらリンクを開き、この画面に戻ってログインしてください。登録済みの方はログインしてください。';
      }
    });
  }
  async function contacts() {
    const [profiles,links]=await Promise.all([api('/rest/v1/clinic_profiles?select=name,friend_code'),api('/rest/v1/clinic_friends?select=*')]);
    view.replaceChildren();
    button(view,'ログアウト',async()=>{try { await api('/auth/v1/logout','POST'); } finally {clinicDmSession=null;login();} });
    if (!profiles.length) {
      const name=field(view,'フレンドに表示する名前','text',80);
      button(view,'フレンドコードを作る',async()=>{
        if (!name.value.trim()) throw Error('表示名を入力してください。');
        await api('/rest/v1/clinic_profiles','POST',{name:name.value.trim()}); await contacts();
      });
      return;
    }
    const mine=field(view,'自分のフレンドコード（相手に共有）','text',36);
    mine.readOnly=true; mine.value=profiles[0].friend_code; mine.onclick=()=>mine.select();
    const qrPanel=element(view,'details');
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
    const code=field(view,'相手のフレンドコード','text',40);
    if (scannedFriendCode()) {
      code.value=scannedFriendCode();
      element(view,'p','QRコードから入力しました。登録するには「フレンド申請」を押してください。');
    }
    button(view,'フレンド申請',async()=>{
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
    const messages=await api('/rest/v1/clinic_messages?friendship=eq.'+f.id+'&order=created_at.desc,id.desc&limit=100');
    view.replaceChildren();button(view,'フレンド一覧へ',contacts);
    element(view,'h3',name+' さんとのDM');
    element(view,'p','最新100件を表示します。急ぎの相談はクリニックへ電話してください。');
    for(const m of messages.reverse()) element(view,'p',(m.sender===clinicDmSession.user.id?'自分':name)+' · '+new Date(m.created_at).toLocaleString('ja-JP')+'　'+m.body);
    const label=element(view,'label','メッセージ');
    const draft=element(label,'textarea'); draft.maxLength=2000;
    button(view,'送信',async()=>{if (!draft.value.trim()) throw Error('メッセージを入力してください。');await api('/rest/v1/clinic_messages','POST',{friendship:f.id,body:draft.value.trim()});draft.value='';await chat(f,name);});
    button(view,'新着を確認',async()=>{const value=draft.value;await chat(f,name);view.querySelector('textarea').value=value;});
  }
  if (clinicDmSession) contacts().catch(e=>status.textContent=e.message); else login();
}

function openScannedFriendInvite() {
  if (scannedFriendCode()) document.querySelector('.dm-shortcut').click();
}
window.addEventListener('DOMContentLoaded',openScannedFriendInvite);
window.addEventListener('hashchange',openScannedFriendInvite);
