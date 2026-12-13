import assert from 'node:assert/strict';
import { execFileSync,spawn } from 'node:child_process';
import {classifyAuthServiceError,classifyAuthBridgeError,authBridgeObservation} from './real-auth-diagnostics.mjs';
import {authStartupObservation} from './auth-startup-observation.mjs';
import { randomBytes,randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { AuthClient } from '@supabase/auth-js';
import { exportJWK,generateKeyPair,SignJWT } from 'jose';

export function authResult(result,stage) {
  if(result.error) {
    const code=typeof result.error.code==='string'&&/^[a-z_]{1,64}$/.test(result.error.code)?result.error.code:'unknown';
    const status=Number.isSafeInteger(result.error.status)?result.error.status:0;
    const kind=['AuthApiError','AuthUnknownError','AuthRetryableFetchError'].includes(result.error.name)?result.error.name:'AuthError';
    throw new Error(`SYNTHETIC_AUTH_${stage}_${code}_${status}_${kind}`); // no message, cause, response or tokens
  }
  return result.data;
}
const listen=server=>new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve(server.address().port));});
const close=server=>new Promise(resolve=>{server.closeAllConnections();server.close(()=>resolve());});
function docker(args, env = process.env) {
  // On Windows the Docker Desktop bridge can still be attaching ports after
  // the container starts. Keep this separate from the GoTrue health deadline.
  const startingDesktop = process.platform === 'win32' && args[0] === 'start';
  return execFileSync('docker', args, {
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: startingDesktop ? 60_000 : 20_000,
    maxBuffer: 128 * 1024,
  }).toString().trim();
}

// Test-only path bridge, not Supabase's managed API gateway. It never signs,
// synthesizes or rewrites provider responses, JWTs, users or MFA results.
export async function startRealAuthService(target,{jwtExpiry=3600,diagnostic=false,recoveryInbox=null}={}) {
  // SDK MFA session reads proactively refresh within90s even with autoRefresh off.
  assert(Number.isSafeInteger(jwtExpiry)&&jwtExpiry>=120&&jwtExpiry<=3600,'bounded synthetic JWT lifetime above SDK refresh margin required');assert.equal(typeof diagnostic,'boolean');
  const db=new URL(target);assert.equal(process.env.CREST_ENV,'test');
  assert(['127.0.0.1','[::1]'].includes(db.hostname));assert.match(db.pathname,/^\/crest_migrate_[a-f0-9]{16}$/);assert(!db.search&&!db.hash);
  const {testAuthImage}=JSON.parse(await readFile(new URL('../../release/toolchain.json',import.meta.url),'utf8'));
  assert.match(testAuthImage,/^supabase\/gotrue:v2\.197\.0@sha256:[a-f0-9]{64}$/);
  const reservation=createServer();const port=await listen(reservation);await close(reservation);
  const upstream=`http://127.0.0.1:${port}`;
  const publicKey=`sb_publishable_${randomBytes(24).toString('base64url')}`;
  const requestDiagnostics=[];
  const rememberReply=event=>{if(requestDiagnostics.length===64)requestDiagnostics.shift();requestDiagnostics.push(event);};
  const bridge=createServer((request,response)=>{const startedAt=Date.now();void (async()=>{
    const publicJwks=request.url==='/auth/v1/.well-known/jwks.json'&&request.method==='GET';
    if(!request.url?.startsWith('/auth/v1/')||!publicJwks&&request.headers.apikey!==publicKey) {response.writeHead(404);response.end();return;}
    const chunks=[];let size=0;
    for await(const chunk of request){size+=chunk.length;if(size>32768)throw new Error();chunks.push(chunk);}
    const headers={'content-type':'application/json'};
    if(request.headers.authorization)headers.authorization=request.headers.authorization;
    const result=await fetch(`${upstream}${request.url.slice('/auth/v1'.length)}`,{method:request.method,headers,
      body:['GET','HEAD'].includes(request.method)?undefined:Buffer.concat(chunks),redirect:'error',signal:AbortSignal.timeout(5000)});
    // Enrollment returns a large SVG QR code. Only this test bridge accepts1MiB;
    // the production boundary excludes enrollment and keeps its128KiB limit.
    const data=Buffer.from(await result.arrayBuffer());if(data.length>1024*1024)throw new Error();
    if(diagnostic)rememberReply(authBridgeObservation({path:request.url,method:request.method,status:result.status,date:result.headers.get('date'),startedAt,finishedAt:Date.now(),body:data}));
    response.writeHead(result.status,{'content-type':result.headers.get('content-type')??'application/json'});response.end(data);
  })().catch(error=>{if(diagnostic)retain(classifyAuthBridgeError(error));if(!response.headersSent)response.writeHead(503);response.end();});});
  const bridgePort=await listen(bridge);const issuer=`http://127.0.0.1:${bridgePort}/auth/v1`;
  let container,monitor,startStage='signing_keys';const clients=new Set(),diagnostics=[];
  const retain=event=>{if(event&&diagnostics.length<64&&!diagnostics.some(prior=>JSON.stringify(prior)===JSON.stringify(event)))diagnostics.push(event);};
  function observe(stream){let pending='';stream.on('data',bytes=>{pending+=bytes.toString('utf8');if(pending.length>65536){pending='';return;}let at;while((at=pending.indexOf('\n'))>=0){const line=pending.slice(0,at);pending=pending.slice(at+1);retain(classifyAuthServiceError(line));}});}
  const makeSdk=(authorization)=>{
    const client=new AuthClient({url:issuer,headers:{apikey:publicKey,...authorization?{Authorization:`Bearer ${authorization}`}:{}} ,
      autoRefreshToken:false,persistSession:false,detectSessionInUrl:false,debug:false});
    clients.add(client);return client;
  };
  const healthObservation={attempts:0,probeFailures:0,lastStatus:null,expectedHealth:false};
  const waitHealthy=async()=>{
    const deadline=Date.now()+20000;let healthy=false;
    while(Date.now()<deadline&&!healthy){
      healthObservation.attempts++;
      try{const response=await fetch(`${upstream}/health`,{signal:AbortSignal.timeout(1000)});healthObservation.lastStatus=response.status;const health=await response.json();
        healthy=response.ok&&health.name==='GoTrue'&&/^v?2\.197\.0$/.test(health.version);
        healthObservation.expectedHealth=healthy;
      }catch{healthObservation.probeFailures++;/* startup only; no raw cause */}
      if(!healthy)await delay(100);
    }
    if(!healthy)throw new Error('SYNTHETIC_AUTH_HEALTH_REQUIRED');
  };
  const cleanup=async()=>{
    let failed=false;
    for(const client of clients){try{await client.dispose();}catch{failed=true;}}
    if(container){try{docker(['rm','--force',container]);}catch{failed=true;}}
    monitor?.kill('SIGTERM');await close(bridge);
    if(failed)throw new Error('SYNTHETIC_AUTH_CLEANUP_FAILED');
  };
  try {
    const {privateKey}=await generateKeyPair('ES256',{extractable:true});const kid=randomUUID();
    const key={...await exportJWK(privateKey),kid,alg:'ES256',use:'sig',key_ops:['sign','verify']};
    if(process.platform==='win32')db.hostname='host.docker.internal';
    db.searchParams.set('options','-c role=supabase_auth_admin -c search_path=auth,public');
    const env={...process.env,GOTRUE_DB_DATABASE_URL:db.toString(),GOTRUE_DB_DRIVER:'postgres',GOTRUE_DB_NAMESPACE:'auth',
      GOTRUE_SITE_URL:'http://127.0.0.1:3000',API_EXTERNAL_URL:issuer,GOTRUE_API_HOST:process.platform==='win32'?'0.0.0.0':'127.0.0.1',GOTRUE_API_PORT:String(port),
      GOTRUE_JWT_SECRET:randomBytes(48).toString('base64url'),GOTRUE_JWT_KEYS:JSON.stringify([key]),GOTRUE_JWT_ISSUER:issuer,
      GOTRUE_JWT_AUD:'authenticated',GOTRUE_JWT_DEFAULT_GROUP_NAME:'authenticated',GOTRUE_JWT_EXP:String(jwtExpiry),
      GOTRUE_DISABLE_SIGNUP:'true',GOTRUE_EXTERNAL_EMAIL_ENABLED:'true',GOTRUE_MAILER_AUTOCONFIRM:'false',
      GOTRUE_MFA_TOTP_ENROLL_ENABLED:'true',GOTRUE_MFA_TOTP_VERIFY_ENABLED:'true',GOTRUE_SESSIONS_SINGLE_PER_USER:'false',
      GOTRUE_MFA_RATE_LIMIT_CHALLENGE_AND_VERIFY:'1000',GOTRUE_RATE_LIMIT_TOKEN_REFRESH:'1000',GOTRUE_RATE_LIMIT_SIGN_IN_SIGN_UP:'1000',GOTRUE_LOG_LEVEL:'error'};
    // Explicit names below prevent inherited provider configuration entering the container.
    const allowed=['DB_DATABASE_URL','DB_DRIVER','DB_NAMESPACE','SITE_URL','API_HOST','API_PORT','JWT_SECRET','JWT_KEYS','JWT_ISSUER','JWT_AUD','JWT_DEFAULT_GROUP_NAME','JWT_EXP',
      'DISABLE_SIGNUP','EXTERNAL_EMAIL_ENABLED','MAILER_AUTOCONFIRM','MFA_TOTP_ENROLL_ENABLED','MFA_TOTP_VERIFY_ENABLED','SESSIONS_SINGLE_PER_USER',
      'MFA_RATE_LIMIT_CHALLENGE_AND_VERIFY','RATE_LIMIT_TOKEN_REFRESH','RATE_LIMIT_SIGN_IN_SIGN_UP','LOG_LEVEL'].map(k=>`GOTRUE_${k}`);
    if(recoveryInbox){
    const {mailPort,templatePort,path}=recoveryInbox;
    assert([mailPort,templatePort].every(n=>Number.isSafeInteger(n)&&n>=1024&&n<=65535)&&/^\/[a-f0-9-]{36}$/.test(path));
    const host=process.platform==='win32'?'host.docker.internal':'127.0.0.1';
    const fixture={GOTRUE_SMTP_HOST:host,GOTRUE_SMTP_PORT:String(mailPort),GOTRUE_SMTP_ADMIN_EMAIL:'noreply@example.com',
      GOTRUE_SMTP_SENDER_NAME:'Crest test',GOTRUE_MAILER_TEMPLATES_RECOVERY:'http://'+host+':'+templatePort+path};
    Object.assign(env,fixture);allowed.push(...Object.keys(fixture));
  }
  startStage='container_create';const created=docker(['create',...(process.platform==='win32'?['--publish',`127.0.0.1:${port}:${port}`]:['--network','host']),'--read-only','--tmpfs','/tmp','--cap-drop','ALL','--security-opt','no-new-privileges','--log-driver','none',
      '--label',`crest.synthetic-auth=${randomUUID()}`,...[...allowed,'API_EXTERNAL_URL'].flatMap(k=>['--env',k]),testAuthImage,'auth','serve'],env);
    assert.match(created,/^[a-f0-9]{64}$/);container=created;startStage='container_start';docker(['start',container]);startStage='health';
    if(diagnostic){monitor=spawn('docker',['attach','--no-stdin','--sig-proxy=false',container],{stdio:['ignore','pipe','pipe'],windowsHide:true});monitor.on('error',()=>retain(Object.freeze({category:'capture_unavailable',sqlState:null})));observe(monitor.stdout);observe(monitor.stderr);}
    await waitHealthy();
    startStage='admin_client';const adminJwt=await new SignJWT({role:'service_role',aud:'authenticated',iss:issuer}).setProtectedHeader({alg:'ES256',kid,typ:'JWT'}).setIssuedAt().setExpirationTime('1h').sign(privateKey);
    const admin=makeSdk(adminJwt);await admin.initialize();
    return {issuer,publicKey,admin,sdk:makeSdk,close:cleanup,diagnostics:()=>Object.freeze([...diagnostics]),requestDiagnostics:()=>Object.freeze([...requestDiagnostics]),
      async stop(){docker(['stop','--time','5',container]);},async restart(){docker(['start',container]);await waitHealthy();}};
  } catch {
    let state=null;if(container)try{state=JSON.parse(docker(['inspect','--format','{{json .State}}',container]));}catch{/* No raw Docker cause crosses. */}
    console.error(JSON.stringify(authStartupObservation(startStage,healthObservation,state)));
    await cleanup();
    // Container/SDK causes can contain synthetic private keys and credentials.
    throw new Error('SYNTHETIC_AUTH_SERVICE_START_FAILED:'+startStage);
  }
}
