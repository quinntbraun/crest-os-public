// PostgreSQL jsonb text ordering. Shared by server hashes and browser verification.
// This formats exact values; it does not establish source or posting authority.
function require(value:unknown):asserts value{if(!value)throw Error('FEE_SOURCE_HASH_REQUIRED');}
const encoder=new TextEncoder();
function compareKeys(a:string,b:string){const x=encoder.encode(a),y=encoder.encode(b);if(x.length!==y.length)return x.length-y.length;for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]!-y[i]!;return 0;}
export function postgresJsonb(value:unknown):string{
 if(value===null||typeof value==='boolean'||typeof value==='string')return JSON.stringify(value);
 if(typeof value==='bigint')return value.toString();
 if(typeof value==='number'){require(Number.isSafeInteger(value)&&!Object.is(value,-0));return value.toString();}
 if(Array.isArray(value))return '['+value.map(postgresJsonb).join(', ')+']';
 require(value&&typeof value==='object'&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null));
 const row=value as Record<string,unknown>,keys=Object.keys(row).sort((a,b)=>compareKeys(a,b));
 return '{'+keys.map(key=>JSON.stringify(key)+': '+postgresJsonb(row[key])).join(', ')+'}';
}
