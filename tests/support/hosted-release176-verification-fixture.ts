import {expect,vi} from 'vitest';
import {root,source,tested,runs,hostedRelease176Responses} from './hosted-release176-responses.ts';
export {root,source,tested,tree,runs} from './hosted-release176-responses.ts';
export function fixture(change?:(url:string,value:Record<string,unknown>)=>void){
 const calls:string[]=[],responses=hostedRelease176Responses();
 for(const[url,value]of responses)change?.(url,value);
 const fetcher=vi.fn(async(url:string,options:RequestInit)=>{calls.push(url);expect(url.startsWith(root+'/')).toBe(true);expect(options.method).toBe('GET');expect(options.redirect).toBe('error');expect((options.headers as Record<string,string>).Authorization).toBeUndefined();const value=responses.get(url);expect(value).toBeDefined();return new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});});vi.stubGlobal('fetch',fetcher);
 return{calls,fetcher,input:{sourceCommit:source,testedCommit:tested,runs},responses};
}
