// Set only the project's HTTPS URL and public publishable key here.
const clinicDmConfig = { url: '', publishableKey: '' };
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
    element(panel,'h3','医師とのDMは準備中です');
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
    element(view,'p','クリニックから案内されたアカウントでログインしてください。');
    const email=field(view,'メールアドレス','email',254), pass=field(view,'パスワード','password',256);
    button(view,'ログイン',async()=>{
      clinicDmSession=await api('/auth/v1/token?grant_type=password','POST',{email:email.value.trim(),password:pass.value});
      await contacts();
    });
  }
  async function contacts() {
    const [docs,links]=await Promise.all([api('/rest/v1/clinic_doctors?select=id,name'),api('/rest/v1/clinic_friends?select=*')]);
    view.replaceChildren();
    button(view,'ログアウト',async()=>{try { await api('/auth/v1/logout','POST'); } finally {clinicDmSession=null;login();} });
    button(view,'一覧を更新',contacts);
    element(view,'h3','フレンド');
    if (!links.length) element(view,'p','まだフレンド申請はありません。');
    for (const f of links) {
      const incoming=f.doctor===clinicDmSession.user.id;
      const name=incoming ? f.patient_name : docs.find(d=>d.id===f.doctor)?.name;
      if (f.approved) button(view,name+' さんとのDM',()=>chat(f,name));
      else if (incoming) button(view,name+' さんの申請を承認',async()=>{await api('/rest/v1/clinic_friends?id=eq.'+f.id,'PATCH',{approved:true});await contacts();});
      else element(view,'p',name+' 先生の承認待ち');
    }
    const available=docs.filter(d=>d.id!==clinicDmSession.user.id && !links.some(f=>f.doctor===d.id && f.patient===clinicDmSession.user.id));
    if (available.length) {
      element(view,'h3','先生に申請する');
      const name=field(view,'先生に表示するあなたの名前','text',80);
      for(const d of available) button(view,d.name+' 先生に申請',async()=>{
        if (!name.value.trim()) throw Error('表示する名前を入力してください。');
        await api('/rest/v1/clinic_friends','POST',{doctor:d.id,patient_name:name.value.trim()});await contacts();
      });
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
