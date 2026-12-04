import {createHash} from 'node:crypto';
// Held exact successor only; arbitrary future roots and altered predecessors refuse.
export const currentBusinessExport170Identity=Object.freeze({version:'20270528185300',name:'current_business_source_exports'});
export const currentBusinessExport170SourceProfile:Readonly<{registered:boolean;migrationRegistrySha256:string;migrationSha256:string}>=Object.freeze({registered:true,migrationRegistrySha256:'13ae52c66954fdc7914c12b00113f98781e9da9abe6acce859aaac7d7e76368f',migrationSha256:'f8f0c8f205b1394df792b45a15b36b5cee5bdd72d389e3cfcbe9dd07433505bc'});
export function currentBusinessExport170History(rows:readonly Readonly<{version:string;name:string}>[]|undefined|null){
 return rows?.length===170&&rows[169]?.version===currentBusinessExport170Identity.version&&rows[169].name===currentBusinessExport170Identity.name&&createHash('sha256').update(JSON.stringify(rows.slice(0,169).map(row=>({version:row.version,name:row.name})))).digest('hex')==='dde451eda736691ed39d9432f9f4ae6b630558791a08c444812c39772a14c09a';
}
