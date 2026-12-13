import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const sha=value=>createHash('sha256').update(value).digest('hex');
const base=JSON.parse(await readFile('planning/OWNER_MIXED_FEE161_RECOVERY_BASELINES.json','utf8'));if(base.registered!==false||base.baseSourceSchemaVersion!==160||base.parts.length!==4)throw Error('OWNER_FEE161_BASELINE_REQUIRED');
const pieces=[];for(const part of base.parts){const bytes=await readFile(part.file);if(sha(bytes)!==part.sha256)throw Error('Owner fee source part drift: '+part.file);pieces.push(bytes.toString());}
function body(source,name){const start=source.indexOf('FUNCTION crest_commands.'+name+'('),tag='AS $lookup$',from=source.indexOf(tag,start),end=source.indexOf('$lookup$;',from+tag.length);if(start<0||from<0||end<0)throw Error(name);return source.slice(from+tag.length,end);}
const dedicated=(await readFile('supabase/migrations/20270503185000_money_account_fees.sql','utf8')).replaceAll('\r\n','\n');
const pins=[['lookup_fictional_money_account_fee_original',body(dedicated,'lookup_fictional_money_account_fee_original')],['lookup_fictional_owner_custody_fee_original',body(pieces[0],'lookup_fictional_owner_custody_fee_original')],['lookup_fictional_owner_mixed_fee_original',body(pieces[1],'lookup_fictional_owner_mixed_fee_original')]].map(([name,source])=>({name,sha256:sha(source)}));
const runtime=(await readFile('planning/proposals/owner_fee161_runtime_template.sql','utf8')).replace('__LOOKUP_PINS__',JSON.stringify(pins));
await writeFile('planning/proposals/owner_fee161_runtime.sql',runtime);
const output=pieces.join('\n')+'\n'+runtime;await writeFile('planning/proposals/owner_fee161.sql',output);
await writeFile('planning/OWNER_FEE161_PLAN.json',JSON.stringify({schemaVersion:1,registered:false,baseSourceSchemaVersion:160,file:'planning/proposals/owner_fee161.sql',sha256:sha(output),parts:[...base.parts,{file:'planning/proposals/owner_fee161_runtime.sql',sha256:sha(runtime)}],lookupPins:pins,normalFeeCommandGrants:true,normalVocabulary19ReaderGrant:true,normalFormatRegistration:false,productionActivation:false},null,2)+'\n');
