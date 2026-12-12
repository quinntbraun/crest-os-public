import assert from 'node:assert/strict';
// Compare fresh pg_restore renderings; preserve real random restrict tokens
// in both executable scripts and validate all three matching pairs first.
export function comparableManagedInstallScript(script,installerRole){
 assert.match(installerRole,/^managed_install_[a-f0-9]{16}$/);let active=null,closed=0;const keys=new Set();
 const value=script.replace(/^\\(restrict|unrestrict) ([A-Za-z0-9]{63})$/gm,(_line,mode,key)=>{
  if(mode==='restrict'){assert.equal(active,null);assert(!keys.has(key));keys.add(key);active=key;}
  else{assert.equal(active,key);active=null;closed++;}
  return'\\'+mode+' fixture_key_'+(mode==='unrestrict'?closed-1:closed);
 });
 assert.equal(active,null);assert.equal(closed,3);assert.equal(keys.size,3);
 return value.replaceAll(installerRole,'managed_fixture');
}
