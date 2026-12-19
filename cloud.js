/* P155: no persistent Auth storage; explicit cloud saves only. */
(()=>{
let session=null, localState=null, localError=false, revision=0, busy=false;
const ui={
cloudTitle:['私人雲端銀行（測試）','Private cloud bank (test)','プライベートクラウド（テスト）'],
cloudHelp:['使用已授權的 P130 共用帳號登入。登入後切換至獨立雲端工作區；本機資料不會自動上傳。','Sign in with an authorized P130 account. The cloud workspace is separate; local data is never uploaded automatically.','許可された P130 アカウントでログイン。クラウド作業領域は独立し、ローカルデータは自動送信しません。'],
cloudEmail:['電子郵件','Email','メール'],cloudPassword:['密碼','Password','パスワード'],cloudShow:['顯示密碼','Show password','パスワードを表示'],cloudLogin:['登入雲端','Sign in','ログイン'],
cloudSave:['儲存至雲端','Save to cloud','クラウドに保存'],cloudReload:['重新讀取雲端','Reload cloud','クラウドから再読込'],cloudLogout:['登出並返回本機','Sign out to local','ログアウトしてローカルへ'],
cloudCopy:['複製本機知識至空的雲端工作區','Copy local knowledge to empty cloud workspace','ローカル知識を空のクラウド領域にコピー'],
cloudLocal:['目前：本機測試模式','Current: local test mode','現在：ローカルテスト'],
cloudOnline:['目前：私人雲端工作區','Current: private cloud workspace','現在：プライベートクラウド'],
cloudDirty:['尚未儲存至雲端','Unsaved cloud changes','クラウド未保存の変更'],cloudClean:['已同步版本','Cloud revision','クラウド版'],
cloudWarn:['知識銀行與私人對話圖書館分開儲存。凍結或複製原文至雲端須明確確認；非端對端加密，請先使用非敏感資料。','Knowledge bank and private conversation library are separate. Explicit confirmation is required to freeze or copy originals to cloud. Not end-to-end encrypted; use non-sensitive data while testing.','知識バンクと会話図書館は別に保存されます。原文のクラウド保存には確認が必要です。エンドツーエンド暗号化ではありません。'],
cloudConfirm:['切換工作區會清除暫存對話及未儲存的表單。確定繼續？','Switching clears temporary transcripts and unsaved forms. Continue?','切り替えで一時会話と未保存フォームを消去します。続行しますか？'],
cloudDiscard:['尚有未同步修改。請先匯出備份或儲存；確定放棄修改？','Unsaved changes. Export a backup or save first. Discard?','未同期の変更があります。先にバックアップまたは保存してください。破棄しますか？'],
cloudCopyAsk:['將本機整理後知識複製至空白雲端工作區；仍須按儲存才會上傳。確定？','Copy curated local data into the empty cloud workspace? Upload requires Save.','整理済みローカル知識を空のクラウド作業領域にコピーしますか？送信には保存が必要です。'],
cloudFailed:['操作未完成。請確認連線、帳密與 P155 授權。','Operation failed. Check connection, credentials and P155 access.','操作に失敗しました。接続、認証情報、P155 権限を確認してください。'],
cloudConflict:['另一裝置已儲存新版。請先匯出目前備份，再重新讀取；不會覆蓋對方資料。','Another device saved a newer revision. Export a backup then reload; no overwrite occurred.','別の端末が新版を保存しました。バックアップ後に再読込してください。上書きされていません。'],
cloudExpired:['工作階段已到期。請匯出未同步備份，登出後重新登入。','Session expired. Export unsaved changes, sign out and sign in again.','セッションが期限切れです。未保存の変更をエクスポートして再ログインしてください。'],
cloudSize:['知識備份過大（上限 2 MB）。請先匯出備份。','Snapshot exceeds 2 MB. Export a backup first.','2 MB 上限を超過しました。先にバックアップしてください。'],
cloudSaved:['雲端儲存成功','Saved to cloud','クラウドに保存しました'],
cloudLogoutFail:['已清除此裝置的雲端工作區，但未確認伺服器登出。','Cloud workspace cleared on this device; server sign-out not confirmed.','端末のクラウド領域は消去済みですが、サーバーログアウトは未確認です。']
};
Object.assign(translations,ui);
const cfg=P155_CLOUD_CONFIG;
function status(key,err=false){showStatus('cloudStatus',t(key),err)}
function display(){ $('cloudModeLabel').textContent=t(cloudMode?'cloudOnline':'cloudLocal')+(cloudMode?' · '+(cloudDirty?t('cloudDirty'):t('cloudClean')+' '+revision):'');$('cloudLoginForm').hidden=cloudMode;$('cloudControls').hidden=!cloudMode;$('cloudCopy').hidden=!cloudMode||revision!==0||cloudDirty||state.items.length>0||state.terms.length>0||state.ideas.length>0||state.topics.length>0||state.relations.length>0;$('cloudSave').disabled=busy||!cloudDirty;$('cloudReload').disabled=busy;$('cloudLogout').disabled=busy;$('cloudSignIn').disabled=busy;$('cloudCopy').disabled=busy; }
function lock(v){busy=v;for(const p of ['import','bank','wiki','ideas','tree','network','retrieval','curation','reuse','archive'])$(p+'Page').inert=v;display()}
async function request(path,body,token){const res=await fetch(cfg.url+path,{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json',Authorization:'Bearer '+(token||cfg.key)},body:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)});if(!res.ok){const d=await res.json().catch(()=>({}));throw {code:d.code,status:res.status}}return res.status===204?null:res.json()}
const rpc=(name,args)=>{if(!session)throw {status:401};return session.call('/rest/v1/rpc/'+name,args)};
window.p155ArchiveRpc=async args=>{const own=session;if(!cloudMode||!own)throw Error('scope');const r=await own.call('/rest/v1/rpc/p155_archive_rpc',args);if(!cloudMode||session!==own)throw Error('scope');return r};
function failure(e){status(e?.code==='40001'?'cloudConflict':e?.status===401?'cloudExpired':'cloudFailed',true)}
function cleanSnapshot(payload){return N.reconcile(T.reconcile(W.fromBackup(payload||{schema:'p155.bank.v5',items:[],terms:[],ideas:[],topics:[],relations:[]})))}
function replaceState(next){clearData();window.resetRetrieval?.();window.resetCuration?.();window.resetReuse?.();window.resetArchive?.();bankFocus='';state=next;bank=state.items;activeWiki='';activeIdea='';activeTopic='';networkSelected='';networkFocus='';treeCollapsed.clear();treeUnassigned=false;for(const id of ['search','wikiSearch','ideaSearch','netSearch'])$(id).value='';for(const id of ['bankStatus','wikiStatus','ideaStatus','treeStatus','netStatus','importStatus'])$(id).textContent='';renderBank();renderWiki();renderIdeas();renderTree();renderNetwork();showPage('bank')}
function revoke(own){return own.call('/auth/v1/logout?scope=local',{})}
window.p155CloudDirty=display;
$('cloudLoginForm').onsubmit=async ev=>{ev.preventDefault();if(busy||window.p155ArchiveBusy?.()||cloudMode||!confirm(t('cloudConfirm')))return;const email=$('cloudEmail').value.trim(),password=$('cloudPassword').value;$('cloudPassword').value='';$('cloudPassword').type='password';$('cloudReveal').checked=false;lock(true);$('cloudStatus').textContent='';try{const auth=await request('/auth/v1/token?grant_type=password',{email,password});if(typeof auth.access_token!=='string')throw Error();let own;own=P155Session.create(auth,request,()=>session===own);session=own;const result=await rpc('p155_load',{});const next=cleanSnapshot(result.payload);if(!Number.isSafeInteger(result.revision)||result.revision<0)throw Error();localState=state;localError=storageError;revision=result.revision;cloudMode=true;cloudDirty=false;storageError=false;$('cloudEmail').value='';replaceState(next)}catch(e){if(session&&!cloudMode){const own=session;await revoke(own).catch(()=>{});own.dispose();session=null}failure(e)}finally{lock(false)}};
$('cloudReveal').onchange=()=>{$('cloudPassword').type=$('cloudReveal').checked?'text':'password'};
$('cloudSave').onclick=async()=>{if(busy||!cloudMode||!cloudDirty)return;const snapshot=W.backup(state);if(new TextEncoder().encode(JSON.stringify(snapshot)).length>1900000){status('cloudSize',true);return}lock(true);try{const result=await rpc('p155_save',{expected_revision:revision,snapshot});if(!Number.isSafeInteger(result.revision)||result.revision!==revision+1)throw Error();revision=result.revision;cloudDirty=false;status('cloudSaved')}catch(e){failure(e)}finally{lock(false)}};
$('cloudReload').onclick=async()=>{if(busy||window.p155ArchiveBusy?.()||!cloudMode||!confirm(t(cloudDirty?'cloudDiscard':'cloudConfirm'))||window.p155ArchiveDiscardConfirm?.()===false)return;lock(true);try{const r=await rpc('p155_load',{});const next=cleanSnapshot(r.payload);if(!Number.isSafeInteger(r.revision)||r.revision<0)throw Error();revision=r.revision;cloudDirty=false;replaceState(next);$('cloudStatus').textContent=''}catch(e){failure(e)}finally{lock(false)}};
$('cloudCopy').onclick=()=>{if(window.p155ArchiveBusy?.()||!cloudMode||revision!==0||cloudDirty||!localState||!confirm(t('cloudCopyAsk'))||window.p155ArchiveDiscardConfirm?.()===false)return;const next=cleanSnapshot(W.backup(localState));persistState(next);replaceState(state);display()};
$('cloudLogout').onclick=async()=>{if(busy||window.p155ArchiveBusy?.()||!cloudMode||!confirm(t(cloudDirty?'cloudDiscard':'cloudConfirm'))||window.p155ArchiveDiscardConfirm?.()===false)return;lock(true);const own=session;let revoked=false;try{if(own)await revoke(own);revoked=true}catch{}finally{own?.dispose();session=null;cloudMode=false;cloudDirty=false;revision=0;storageError=localError;replaceState(localState);localState=null;if(revoked)$('cloudStatus').textContent='';else status('cloudLogoutFail',true);lock(false)}};
window.addEventListener('beforeunload',ev=>{if(cloudDirty||window.p155ArchiveHasDraft?.()){ev.preventDefault();ev.returnValue=''}});
$('lang').addEventListener('change',display);document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t));display();
})();
