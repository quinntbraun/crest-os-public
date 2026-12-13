// Offline connection replacement only; this mints no credential/startup proof.
import {randomBytes} from 'node:crypto';
import {parseProductionProfile} from '../server/production-configuration.ts';
import {parseRecoveryJson} from './recovery-json.ts';
export function freshRecoveryDatabaseProfile(source:string,destination:string){
 parseProductionProfile(source);const value=structuredClone(parseRecoveryJson(source,65536)) as Record<string,unknown>,template=new URL(destination);if(!['postgres:','postgresql:'].includes(template.protocol)||!template.hostname||template.pathname.length<2||template.search||template.hash)throw Error('RECOVERY_DATABASE_DESTINATION_REQUIRED');
 const credentials:{name:string;capability:string;connectionString:string}[]=[],workers:Record<string,string>={};
 function credential(label:string,capability:string){const name='crest_rec_0_'+label+'_'+randomBytes(8).toString('hex'),url=new URL(template);url.username=name;url.password=randomBytes(32).toString('hex');const connectionString=url.toString();credentials.push({name,capability,connectionString});return connectionString;}
 const auth=value.authentication as Record<string,unknown>;auth.databaseUrl=credential('web','crest_web');
 for(const [section,label,capability]of [['finance','finance','crest_finance_preview'],['financeExports','finance_export','crest_export'],['exports','source_export','crest_export'],['calendar','calendar_oauth','crest_calendar_oauth']])if(Object.hasOwn(value,section!))(value[section!] as Record<string,unknown>).connectionString=credential(label!,capability!);
 for(const [section,label,capability]of [['photos','photo','crest_custody_photo_dispatch'],['supplierOriginals','supplier','crest_supplier_bill_document_worker'],['openingDocuments','opening','crest_supplier_bill_document_worker'],['calendar','calendar_dispatch','crest_calendar_dispatch']])if(Object.hasOwn(value,section!))workers[section!]=credential(label!,capability!);
 const profileSource=JSON.stringify(value);parseProductionProfile(profileSource+'\n');if(new Set(credentials.map(row=>row.name)).size!==credentials.length||new Set(credentials.map(row=>new URL(row.connectionString).password)).size!==credentials.length)throw Error('RECOVERY_DATABASE_ENTROPY_REQUIRED');return {profileSource,credentials,workerConnections:workers};
}
