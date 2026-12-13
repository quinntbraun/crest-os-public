'use client';

import {useEffect,useState} from 'react';

type ConnectionNotice='offline'|'returned'|null;

// Browser connectivity is a hint, not proof of server availability or save outcome.
export function WorkspaceConnection(){
 const [notice,setNotice]=useState<ConnectionNotice>(null);
 useEffect(()=>{
  const update=()=>setNotice(previous=>navigator.onLine===false?'offline':previous==='offline'?'returned':previous);
  const visible=()=>{if(document.visibilityState==='visible')update();};
  update();
  window.addEventListener('offline',update);
  window.addEventListener('online',update);
  window.addEventListener('pageshow',update);
  document.addEventListener('visibilitychange',visible);
  return ()=>{
   window.removeEventListener('offline',update);
   window.removeEventListener('online',update);
   window.removeEventListener('pageshow',update);
   document.removeEventListener('visibilitychange',visible);
  };
 },[]);
 return <div role={notice?'status':undefined} aria-live="polite" aria-atomic="true">
  {notice&&<aside className="workspace-connection" aria-label="Connection notice" data-state={notice}>
   <div><strong>{notice==='offline'?'Your device is offline':'Your device is back online'}</strong>
    <p>{notice==='offline'?'Keep this screen open. If a save was interrupted, check its result before trying again.':
     'Check any interrupted save before trying again. Reconnecting does not confirm that a save succeeded.'}</p>
   </div>
   {notice==='returned'&&<button type="button" className="secondary" onClick={()=>setNotice(null)} aria-label="Dismiss connection notice">Dismiss</button>}
  </aside>}
 </div>;
}
