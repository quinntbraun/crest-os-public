import {ownerCustodyInterval165InstanceSourceInventory} from './owner-custody-interval165-source-inventory.ts';
import {ownerWorkspace167BusinessSourceInventory} from '../bookkeeping/owner-workspace167-source-columns.ts';
// Complete private167 projection: preserve credential exclusions and replace
// reviewed business columns explicitly, including the four new tables.
const business=new Map(ownerWorkspace167BusinessSourceInventory.map(source=>[source.source,source]));
const previous=new Set(ownerCustodyInterval165InstanceSourceInventory.map(source=>source.source));
export const ownerWorkspace167InstanceSourceInventory=Object.freeze([
 ...ownerCustodyInterval165InstanceSourceInventory.map(source=>business.has(source.source)?Object.freeze({...source,columns:business.get(source.source)!.columns}):source),
 ...ownerWorkspace167BusinessSourceInventory.filter(source=>!previous.has(source.source)).map(source=>Object.freeze({...source,excluded:Object.freeze([] as string[])}))
].sort((a,b)=>a.source<b.source?-1:a.source>b.source?1:0));
