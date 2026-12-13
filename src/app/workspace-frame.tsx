'use client';
import {WorkspaceMode} from './workspace-mode';
import {WorkspaceIcon} from './workspace-icon';
import {WorkspaceConnection} from './workspace-connection';
import {OwnerTemplates} from './owner-templates';
import {PhotoHost} from './service-photos';
import {WorkspaceProtection} from './workspace-protection';
import {usePathname} from 'next/navigation';
import {createContext,useCallback,useContext,useEffect,useImperativeHandle,useRef,useState} from 'react';
import type {FocusEvent,ReactNode,Ref} from 'react';

const destinations=[
  ['/','Today','today'],['/customers','Customers','customers'],['/schedule','Schedule','schedule'],['/leads','Leads','leads'],['/quotes','Quotes','quotes'],
] as const;
const tools=[
  {label:'Jobs and customers',links:[
    ['/vehicles','Vehicles'],
    ['/appointment-holds','Appointment proposals'],
    ['/services','Services'],
    ['/lead-sources','Lead sources'],
  ]},
  {label:'Money',links:[
    ['/reports','Reports'],
    ['/expenses','Expenses'],
    ['/settings/accounts','Accounting'],
  ]},
  {label:'Workspace settings',links:[
    ['/settings','Business settings'],
    ['/settings/backup-status','Backup status'],
    ['/settings/profile','Business profile'],
    ['/settings/devices','Signed-in devices'],
    ['/export-files','Data exports'],
    ['/save-review','Interrupted saves'],
    ['/sign-in','Sign in / sign out'],
  ]},
] as const;
const routes=[...destinations.map(([href,name])=>({href,name,group:'Main navigation'})),
  ...tools.flatMap(({label,links})=>links.map(([href,name])=>({href,name,group:label})))];
// Keep the menu short. Search can take the owner directly to frequently
// used sections without putting a record, a balance or a write in the URL.
const ownerMoneyTools=([
 ['/settings/accounts?view=reports&report=income','Income statement','profit loss net revenue'],
 ['/settings/accounts?view=reports&report=receivables','Receivables','aging ageing unpaid invoices past due'],
 ['/settings/accounts?view=reports&report=funds','Customer funds','deposits held credit balance'],
 ['/settings/accounts?view=setup','Bank statement staging','wallet import csv matching reconcile reconciliation'],
 ['/settings/accounts?view=transfers','Transfers and fees','move money between accounts'],
 ['/settings/accounts?view=accounts','Chart of accounts','balance categories ledger'],
 ['/settings/accounts?view=unclassified','Unclassified money','outflow expense unknown withdrawal'],
 ['/settings/accounts/channels','Money channels','bank wallet cash accounts'],
 ['/settings/accounts/checks','Cash and checks','deposit cheque bounced register'],
 ['/settings/accounts/clearing','Deposits and settlements','incoming unidentified deposit'],
 ['/settings/accounts/earlier-payments','Earlier payments','legacy receipt refund historical chargeback'],
 ['/settings/accounts/books','Book entries and equipment','assets depreciation prepaids owner paid split purchase tax payable loan principal'],
 ['/expenses?view=suppliers','Supplier bills and payables','vendor payment payable'],
 ['/reports/review','Report review','reference history import historical paid jobs job costs']
] as const).map(([href,name,keywords])=>({href,name,keywords,group:'Money'}));
const searchTerms:Record<string,string>={
  ...Object.fromEntries(ownerMoneyTools.map(({href,keywords})=>[href,keywords])),
  '/':'home dashboard', '/schedule':'calendar appointments jobs mileage travel pictures photos', '/leads':'prospects follow up',
  '/quotes':'estimate proposals book appointment visit', '/customers':'clients contacts address payments invoices',
  '/settings/accounts':'finance books ledger reconciliation reports deposits settlements withdrawals supplier claims',
  '/expenses':'receipts supplier bills payables purchases', '/export-files':'csv downloads portability accountant handoff workbook original files',
  '/reports':'performance dashboard analytics income mileage profit time travel conversion customers revenue',
  '/save-review':'recovery pending failed saves', '/vehicles':'cars trucks',
  '/settings':'business mobile app install home screen device iphone android',
  '/settings/backup-status':'recovery retention verification restore copies',
  '/settings/profile':'contact template discount presets review link time zone accepted payment methods',
  '/settings/devices':'lost phone sign out sessions revoke security access login',
};
const navigationParents:Readonly<Record<string,string>>={
 '/addresses':'/customers',
 '/appointment-holds':'/schedule',
 '/lead-sources':'/leads',
 '/settings/google-calendar':'/settings',
};
function navigationState(path:string,href:string){
 if(path===href)return 'page';
 if(navigationParents[path]===href||href!=='/'&&href!=='/settings'&&path.startsWith(href+'/'))return 'location';
}

type OpenToolSearch=(opener?:HTMLElement)=>void;
const WorkspaceToolSearchContext=createContext<OpenToolSearch|null>(null);

export function WorkspaceToolSearchButton({className}:{className?:string}){
 const open=useContext(WorkspaceToolSearchContext);
 return <button className={className} type="button" aria-haspopup="dialog" onClick={event=>open?.(event.currentTarget)}>Find a tool</button>;
}

const toolAvailable=(href:string,ownerRecords:boolean)=>ownerRecords||!['/settings/devices','/settings/profile'].includes(href);

function WorkspaceSearch({searchRef,schedulingOnly=false,ownerRecords}:{searchRef:Ref<OpenToolSearch>;schedulingOnly?:boolean;ownerRecords:boolean}){
  const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),input=useRef<HTMLInputElement>(null);
  const returnFocus=useRef<HTMLElement|null>(null);
  const [query,setQuery]=useState('');
  const open=useCallback((opener?:HTMLElement)=>{
    if(!dialog.current||dialog.current.open)return;
    const active=document.activeElement;
    returnFocus.current=opener??(active instanceof HTMLElement&&(active.tabIndex>=0||active.isContentEditable)?active:trigger.current);
    setQuery('');
    dialog.current.showModal();
    input.current?.focus();
  },[]);
  useImperativeHandle(searchRef,()=>open,[open]);
  useEffect(()=>{
    const shortcut=(event:KeyboardEvent)=>{
      if(event.defaultPrevented||event.repeat||event.altKey||event.shiftKey||event.key.toLowerCase()!=='k'||!(event.ctrlKey||event.metaKey))return;
      if(document.querySelector('dialog[open]')&&!dialog.current?.open)return;
      event.preventDefault();
      open();
    };
    window.addEventListener('keydown',shortcut);
    return ()=>window.removeEventListener('keydown',shortcut);
  },[open]);
  function restoreFocus(){
    const target=returnFocus.current;
    returnFocus.current=null;
    if(target?.isConnected)target.focus({preventScroll:true});
    if(document.activeElement!==target)trigger.current?.focus({preventScroll:true});
  }

  const search=query.toLowerCase().trim().replace(/\s+/g,' ');
  const terms=search.split(' ');
  function priority(name:string){
    const label=name.toLowerCase();
    if(label===search)return 0;
    if(label.startsWith(search))return 1;
    if(terms.every(term=>label.includes(term)))return 2;
    return 3;
  }
  const available=ownerRecords&&!schedulingOnly&&search?[...routes,...ownerMoneyTools]:routes;
  const results=available.filter(({href,name,group})=>toolAvailable(href,ownerRecords)&&(!schedulingOnly||group!=='Money')&&terms.every(term=>
    (name+' '+group+' '+(searchTerms[href]??'')).toLowerCase().includes(term)))
    .sort((left,right)=>priority(left.name)-priority(right.name));
  return <>
    <button type="button" className="workspace-search-toggle" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={event=>open(event.currentTarget)} ref={trigger}>
      <span className="workspace-search-icon" aria-hidden="true"/><span className="workspace-search-text">Find a tool</span><kbd aria-hidden="true">Ctrl K</kbd>
    </button>
    <dialog className="workspace-search" ref={dialog} aria-labelledby="workspace-search-title" onClose={restoreFocus}
      onKeyDown={event=>{
        if(event.key==='Escape'){event.preventDefault();event.currentTarget.close();return;}
        if(!(event.target instanceof HTMLAnchorElement)||!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
        const links=Array.from(event.currentTarget.querySelectorAll<HTMLAnchorElement>('li a'));
        const index=links.indexOf(event.target);
        if(index===-1)return;
        event.preventDefault();
        if(event.key==='Home'){links[0]?.focus();return;}
        if(event.key==='End'){links.at(-1)?.focus();return;}
        if(event.key==='ArrowUp'&&index===0){input.current?.focus();return;}
        links[index+(event.key==='ArrowDown'?1:-1)]?.focus();
      }}
      onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close();}}>
      <div className="workspace-search-inner">
        <div className="workspace-search-heading"><h2 id="workspace-search-title">Find a tool</h2>
          <button type="button" className="secondary" aria-label="Close tool search" onClick={()=>dialog.current?.close()}>×</button>
        </div>
        <label htmlFor="workspace-tool-query" className="visually-hidden">Search workspace tools</label>
        <input id="workspace-tool-query" ref={input} type="search" autoComplete="off" placeholder={schedulingOnly?'Try customers, quotes, or schedule':'Try receipts, quotes, or calendar'} value={query} onChange={event=>setQuery(event.target.value)}
          onKeyDown={event=>{
            if(event.nativeEvent.isComposing||event.key!=='ArrowDown'&&event.key!=='Enter')return;
            const first=dialog.current?.querySelector<HTMLAnchorElement>('li a');
            if(!first)return;
            event.preventDefault();
            if(event.key==='ArrowDown')first.focus();
            else first.click();
          }}/>
        <ul aria-label="Matching tools">{results.map(({href,name,group})=><li key={href}>
          <a href={href}><span>{name}</span><small>{group}</small>
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6"
              strokeLinecap="round" strokeLinejoin="round"><path d="M4 10h12m-5-5 5 5-5 5"/></svg>
          </a>
        </li>)}</ul>
        {results.length===0&&<p aria-live="polite">No tools match that search.</p>}
      </div>
    </dialog>
  </>;
}

// Document navigation preserves the editors' native unsaved-change warning.
export function WorkspaceFrame({children,ownerRecords=false,workspaceMode='test',releaseScope='complete'}:{children:ReactNode;ownerRecords?:boolean;workspaceMode?:'test'|'production';releaseScope?:'scheduling'|'complete'}){
  const path=usePathname(),signIn=path==='/sign-in';
  const schedulingOnly=workspaceMode==='production'&&releaseScope==='scheduling';
  const navigation=useRef<HTMLElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const search=useRef<OpenToolSearch>(null);
  const openSearch=useCallback<OpenToolSearch>(opener=>search.current?.(opener),[]);

  useEffect(() => {
    const panel = menu.current;
    if (!panel) return;
    const closeOutside = (event: Event) => {
      if (panel.open && event.target instanceof Node && !panel.contains(event.target)) panel.open = false;
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, []);

  useEffect(()=>{
    const nav=navigation.current,root=document.documentElement;
    if(signIn||!nav)return;
    const update=()=>{
      if(getComputedStyle(nav).position==='fixed')root.style.setProperty('--workspace-bottom-clearance',Math.ceil(nav.getBoundingClientRect().height+8)+'px');
      else root.style.removeProperty('--workspace-bottom-clearance');
    };
    update();
    const observer=new ResizeObserver(update);observer.observe(nav);
    window.addEventListener('resize',update);
    return ()=>{observer.disconnect();window.removeEventListener('resize',update);root.style.removeProperty('--workspace-bottom-clearance');};
  },[signIn]);

  function keepFocusAboveNavigation(event:FocusEvent<HTMLDivElement>){
    const element=event.target,nav=navigation.current;
    if(element===event.currentTarget||!nav||!element.matches(':focus-visible')||getComputedStyle(nav).position!=='fixed')return;
    // WebKit can leave a focused control behind a fixed bar when it already fits in the viewport.
    requestAnimationFrame(()=>{
      if(document.activeElement!==element||!nav.isConnected)return;
      const {bottom,height}=element.getBoundingClientRect(),boundary=nav.getBoundingClientRect().top;
      if(bottom>boundary&&height<boundary)element.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    });
  }

  return <div className={signIn?'workspace sign-in-workspace':'workspace'}>
    <a className="skip-link" href="#workspace-content">Skip to content</a>
    <header className="workspace-masthead"><div className="workspace-header">
      <a className="crest-wordmark" href="/" aria-label="Crest OS home">
        <span>Crest OS</span>
      </a>
      {!signIn&&<WorkspaceSearch ownerRecords={ownerRecords} searchRef={search} schedulingOnly={schedulingOnly}/>}
      <details ref={menu} className="workspace-menu" onKeyDown={event=>{
        if(event.key!=='Escape'||!event.currentTarget.open)return;
        event.preventDefault();
        event.currentTarget.open=false;
        event.currentTarget.querySelector('summary')?.focus();
      }}>
        <summary>Workspace</summary>
        <nav aria-label="Workspace tools">
          {tools.filter(group=>!schedulingOnly||group.label!=='Money').map(({label,links})=><div className="workspace-menu-group" key={label}>
            <p>{label}</p>
            <ul>{links.filter(([href])=>toolAvailable(href,ownerRecords)).map(([href,name])=><li key={href}>
              <a href={href} aria-current={navigationState(path,href)}>{name}</a>
            </li>)}</ul>
          </div>)}
        </nav>
      </details>
    </div>
    {workspaceMode==='test'&&<p className="workspace-test-notice"><i aria-hidden="true"/>Test workspace · Use fictional records only</p>}
    </header>
    {!signIn&&<nav ref={navigation} className="workspace-destinations" aria-label="Main navigation">{destinations.map(([href,label,icon])=>
      <a key={href} href={href} aria-current={navigationState(path,href)}><span className="destination-glyph" aria-hidden="true"><WorkspaceIcon name={icon}/></span><span className="destination-label">{label}</span></a>)}
      <div className="workspace-sidebar-tools">
        <div className="workspace-sidebar-group">
          <h2>Operations</h2>
          <a href="/vehicles" aria-current={navigationState(path,'/vehicles')}><span className="destination-glyph" aria-hidden="true"><WorkspaceIcon name="vehicles"/></span>Vehicles</a>
          <a href="/services" aria-current={navigationState(path,'/services')}><span className="destination-glyph" aria-hidden="true"><WorkspaceIcon name="services"/></span>Services</a>
        </div>
        {!schedulingOnly&&<div className="workspace-sidebar-group">
          <h2>Money</h2>
          <a href="/reports" aria-current={navigationState(path,'/reports')}><span className="destination-glyph" aria-hidden="true"><WorkspaceIcon name="reports"/></span>Reports</a>
          <a href="/expenses" aria-current={navigationState(path,'/expenses')}><span className="destination-glyph" aria-hidden="true"><WorkspaceIcon name="expenses"/></span>Expenses</a>
          <a href="/settings/accounts" aria-current={navigationState(path,'/settings/accounts')}><span className="destination-glyph" aria-hidden="true"><WorkspaceIcon name="accounting"/></span>Accounting</a>
        </div>}
      </div>
    </nav>}
    <div id="workspace-content" className="workspace-content" tabIndex={-1} onFocus={keepFocusAboveNavigation}>
      <WorkspaceConnection/>
      <WorkspaceProtection records={ownerRecords&&!signIn} warn={workspaceMode==='production'&&!signIn&&path!=='/'&&path!=='/settings/backup-status'}>
        <OwnerTemplates enabled={path==='/quotes'||path==='/quotes/amendments'||path==='/schedule/work/complete'}>
          <PhotoHost><WorkspaceToolSearchContext value={openSearch}>
            <WorkspaceMode value={workspaceMode}>{children}</WorkspaceMode>
          </WorkspaceToolSearchContext></PhotoHost>
        </OwnerTemplates>
      </WorkspaceProtection>
    </div>
  </div>;
}
