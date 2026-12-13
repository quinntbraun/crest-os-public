// Pure offline transformation. This creates no startup/recovery authority.
import {randomBytes,randomUUID} from 'node:crypto';
import {parseProductionProfile} from '../server/production-configuration.ts';
import {parseRecoveryJson} from './recovery-json.ts';
export function freshRecoverySessionKeyProfile(source:string){
 parseProductionProfile(source);const value=structuredClone(parseRecoveryJson(source,65536)) as Record<string,unknown>,auth=value.authentication as {loginKey:string;activeKeyId:string;tokenKeys:{id:string;key:string}[]};
 if(auth.tokenKeys.length>=8)throw Error('RECOVERY_SESSION_KEY_RETENTION_REVIEW_REQUIRED');
 const occupied=new Set<string>();function collect(value:unknown){if(typeof value==='string')occupied.add(value);else if(Array.isArray(value))value.forEach(collect);else if(value&&typeof value==='object')Object.values(value).forEach(collect);}collect(value);
 function fresh(){let result:string;do{result=randomBytes(32).toString('base64url');}while(occupied.has(result));occupied.add(result);return result;}
 let id:string;do{id='recovered-'+randomUUID();}while(auth.tokenKeys.some(key=>key.id===id));
 auth.loginKey=fresh();auth.activeKeyId=id;auth.tokenKeys.push({id,key:fresh()});
 const result=JSON.stringify(value);parseProductionProfile(result+'\n');return result;
}
