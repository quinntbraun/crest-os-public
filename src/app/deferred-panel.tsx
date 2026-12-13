'use client';

import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';

type Props<T extends object> = {
  label: string;
  active: boolean;
  // A stable module-level loader keeps retries independent of parent renders.
  load: () => Promise<ComponentType<T>>;
  panelProps: T;
};

// Fetch finance code only when the panel is first needed. Once loaded, keep
// the editor mounted across tab switches so unfinished drafts survive. The
// parent still unmounts the entire panel when its record or session changes.
export function DeferredPanel<T extends object>({label,active,load,panelProps}:Props<T>) {
  const [Panel,setPanel]=useState<ComponentType<T>>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(!active||Panel||failed)return;
    let current=true;
    void load().then(
      component=>{if(current)setPanel(()=>component);},
      ()=>{if(current)setFailed(true);}
    );
    return ()=>{current=false;};
  },[active,Panel,failed,load]);
  if(Panel)return <Panel {...panelProps}/>;
  if(!active)return null;
  if(failed)return <div className="notice">
    <p role="alert">{label} could not load. Your other work is still here.</p>
    <button type="button" className="secondary" onClick={()=>setFailed(false)}>Try again</button>
  </div>;
  return <p className="field-help" role="status">Loading {label.toLowerCase()}…</p>;
}
