type WorkspaceIconName='today'|'customers'|'schedule'|'leads'|'quotes'|'vehicles'|'services'|'expenses'|'accounting'|'reports';

// A small, consistent navigation set keeps shape and weight independent of the
// platform's text fonts. Destination labels remain the accessible link names.
export function WorkspaceIcon({name}:{name:WorkspaceIconName}){
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
  {name==='today'&&<><path d="m3 10 9-7 9 7"/><path d="M5 9v11h5v-6h4v6h5V9"/></>}
  {name==='customers'&&<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v2"/></>}
  {name==='schedule'&&<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 11h18M8 15h2M14 15h2M8 18h2"/></>}
  {name==='leads'&&<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M19 7v6M16 10h6"/></>}
  {name==='quotes'&&<><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></>}
  {name==='vehicles'&&<><path d="m4 10 2-5h12l2 5M4 10h16a2 2 0 0 1 2 2v5H2v-5a2 2 0 0 1 2-2zM4 17v2m16-2v2M6 13.5h1.5m9 0H18"/></>}
  {name==='services'&&<><path d="M10 5c.8 5.7 2.2 7.3 8 8-5.8.8-7.2 2.3-8 8-.8-5.7-2.2-7.2-8-8 5.8-.7 7.2-2.3 8-8ZM19 2v6m3-3h-6"/></>}
  {name==='expenses'&&<><path d="M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21zM9 8h6M9 12h4"/></>}
  {name==='reports'&&<><path d="M3 20h18M6 16v-5m6 5V4m6 12V8"/></>}
  {name==='accounting'&&<><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M13 9h4M13 13h4"/></>}
 </svg>;
}
