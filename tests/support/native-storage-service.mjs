import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {SignJWT} from 'jose';
import {createServer} from 'node:net';
import {qualifiedNativeStorageTestImage} from '../../scripts/install-native-storage-test-image.mjs';

// Evaluation fixture only. Current official self-hosting tag, resolved once to
// an immutable digest; security qualification is separate from protocol tests.
export const nativeStorageTestImage='supabase/storage-api:v1.104.2@sha256:a8744caf180e649286576ff833e9b2ebeff037c5d8b747720d2ad3d10d0d04ab';
const docker=(args,env=process.env)=>execFileSync('docker',args,{env,stdio:['ignore','pipe','pipe'],timeout:30000,maxBuffer:131072}).toString().trim();
export async function startNativeStorageService(target,issuer,admin){
 const image=await qualifiedNativeStorageTestImage();
 assert.equal(process.env.CREST_ENV,'test');const db=new URL(target);assert(['127.0.0.1','[::1]'].includes(db.hostname)&&/^\/crest_migrate_[a-f0-9]{16}$/.test(db.pathname)&&!db.search&&!db.hash);
 const auth=new URL(issuer);assert.equal(auth.protocol,'http:');assert.equal(auth.hostname,'127.0.0.1');assert.equal(auth.pathname,'/auth/v1');
 assert.equal((await admin.query('SELECT current_database() AS name')).rows[0].name,db.pathname.slice(1));
 await admin.query('GRANT CREATE ON DATABASE "'+db.pathname.slice(1)+'" TO supabase_storage_admin');
 await admin.query('GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role,supabase_storage_admin');
 await admin.query('GRANT anon,authenticated,service_role TO supabase_storage_admin WITH INHERIT FALSE,SET TRUE');
 const jwksReply=await fetch(issuer+'/.well-known/jwks.json');assert(jwksReply.ok);const jwks=await jwksReply.json();assert(Array.isArray(jwks.keys)&&jwks.keys.length>0&&jwks.keys.every(key=>key.kty==='EC'&&!key.d));
 const key=randomBytes(48),jwk={kty:'oct',k:key.toString('base64url'),alg:'HS256',kid:'native-storage-fixture'};
 const token=async role=>new SignJWT({role,aud:'authenticated'}).setProtectedHeader({alg:'HS256',kid:jwk.kid}).setIssuedAt().setExpirationTime('1h').sign(key);
 const adminToken=await token('service_role'),anonToken=await token('anon'),name='crest-native-storage-'+randomBytes(8).toString('hex');let owned=false,stage='create';
 if(process.platform==='win32')db.hostname='host.docker.internal';db.searchParams.set('options','-c role=supabase_storage_admin');
 // Match the genuine Auth fixture: Linux services share the host's loopback
 // database, while Windows containers use their private published bridge port.
 const linux=process.platform!=='win32',reservations=linux?[createServer(),createServer()]:[],ports=[];
 try{for(const server of reservations)ports.push(await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve(server.address().port));}));}
 finally{await Promise.all(reservations.map(server=>new Promise(resolve=>server.close(()=>resolve()))));}
 const env={...process.env,DATABASE_URL:db.toString(),AUTH_JWT_SECRET:key.toString('base64url'),JWT_JWKS:JSON.stringify({keys:[...jwks.keys,jwk]}),ANON_KEY:anonToken,SERVICE_KEY:adminToken,STORAGE_BACKEND:'file',FILE_STORAGE_BACKEND_PATH:'/var/lib/storage',FILE_SIZE_LIMIT:'16777216',GLOBAL_S3_BUCKET:'crest-native-evaluation',TENANT_ID:'crest-native-evaluation',REGION:'local',ENABLE_IMAGE_TRANSFORMATION:'false',LOG_LEVEL:'error',SERVER_HOST:linux?'127.0.0.1':'0.0.0.0',SERVER_PORT:linux?String(ports[0]):'5000',SERVER_ADMIN_PORT:linux?String(ports[1]):'5001'};
 const names=['DATABASE_URL','AUTH_JWT_SECRET','JWT_JWKS','ANON_KEY','SERVICE_KEY','STORAGE_BACKEND','FILE_STORAGE_BACKEND_PATH','FILE_SIZE_LIMIT','GLOBAL_S3_BUCKET','TENANT_ID','REGION','ENABLE_IMAGE_TRANSFORMATION','LOG_LEVEL','SERVER_HOST','SERVER_PORT','SERVER_ADMIN_PORT'];
 const cleanup=async()=>{key.fill(0);if(owned){docker(['rm','--force','--volumes',name]);owned=false;}};
 try{
  docker(['create','--name',name,...(linux?['--network','host']:['--publish','127.0.0.1::5000']),'--tmpfs','/var/lib/storage:size=1g,mode=0700,uid=1000,gid=1000',...names.flatMap(value=>['--env',value]),image],env);owned=true;stage='start';docker(['start',name]);
  let origin='http://127.0.0.1:'+ports[0];
  if(!linux){const bindings=JSON.parse(docker(['inspect','--format','{{json (index .NetworkSettings.Ports "5000/tcp")}}',name]));assert.equal(bindings.length,1);assert.equal(bindings[0].HostIp,'127.0.0.1');origin='http://127.0.0.1:'+bindings[0].HostPort;}
  stage='health';const deadline=Date.now()+30000;let healthy=false;
  while(Date.now()<deadline){try{const response=await fetch(origin+'/status',{signal:AbortSignal.timeout(1000)});if(response.ok){healthy=true;break;}}catch{/* Bounded startup probing; no raw provider configuration. */}await delay(200);}
  assert(healthy);
  await admin.query('REVOKE CREATE ON DATABASE "'+db.pathname.slice(1)+'" FROM supabase_storage_admin');
  // Official provider bootstrap omitted by the fixture's template0 database.
  await admin.query('GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role');
  return Object.freeze({origin,adminToken,anonToken,image,close:cleanup});
 }catch{
  await cleanup();throw Error('NATIVE_STORAGE_SERVICE_START_FAILED:'+stage);
 }
}
