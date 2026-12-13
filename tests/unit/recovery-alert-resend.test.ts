import {createHash} from 'node:crypto';
import {describe,it,expect,vi} from 'vitest';
import {createResendRecoveryAlertDelivery,RecoveryAlertMailError} from '../../src/tooling/recovery-alert-resend.ts';
import {planRecoveryProtectionAlert} from '../../src/tooling/recovery-alert-policy.ts';
import type {RecoveryAlertAttempt} from '../../src/tooling/recovery-alert-policy.ts';

const configuration={apiKey:'re_fictional_test_only_123456',sender:'backups@auth.example.test',ownerEmail:'owner@example.test'};
const signal=()=>new AbortController().signal;
const notice=()=>planRecoveryProtectionAlert({now:'2026-12-11T12:00:00.000Z',lastVerifiedCompleteSnapshotAt:null,attempts:[]}).notification!;
const ok=()=>new Response(JSON.stringify({id:'11111111-2222-4333-8444-555555555555'}),{headers:{'content-type':'application/json'}});
type Notice=Omit<RecoveryAlertAttempt,'delivery'>;
function named(kind:Notice['kind'],snapshot:string|null):Notice{const row={incidentId:'a'.repeat(64),kind,at:'2026-12-11T12:00:00.000Z',lastVerifiedCompleteSnapshotAt:snapshot};return{...row,id:createHash('sha256').update(JSON.stringify(['crest.backup-alert.v1',row.incidentId,row.kind,row.at,row.lastVerifiedCompleteSnapshotAt])).digest('hex')};}

describe('bounded private backup-alert email transport',()=>{
 it('uses the fixed API, one configured owner, a stable idempotency key and no customer data',async()=>{
  const send=vi.fn<typeof fetch>(async()=>ok()),delivery=createResendRecoveryAlertDelivery(configuration,send),request=notice();
  expect(await delivery.deliver(request,signal())).toEqual({id:request.id,acknowledged:true});
  expect(send).toHaveBeenCalledTimes(1);const [url,options]=send.mock.calls[0]!;expect(url).toBe('https://api.resend.com/emails');
  expect(options).toMatchObject({method:'POST',redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
  expect(new Headers(options!.headers).get('idempotency-key')).toBe('crest-backup-alert/'+request.id);
  const body=JSON.parse(options!.body as string);expect(Object.keys(body).sort()).toEqual(['from','subject','text','to']);expect(body.to).toEqual([configuration.ownerEmail]);expect(body.from).toBe('Crest OS <'+configuration.sender+'>');expect(body.text).toContain('Last verified complete snapshot: none');expect(body.text).not.toContain(configuration.apiKey);
  expect(()=>JSON.stringify(delivery)).toThrow('RECOVERY_ALERT_MAIL_REVIEW_REQUIRED');
 });
 it.each([
  ['warning','2026-12-11T04:00:00.000Z'],['critical','2026-12-11T00:00:00.000Z'],['breach','2026-12-10T12:00:00.000Z'],['reminder',null],['recovered','2026-12-11T11:00:00.000Z'],
 ] as const)('accepts the policy-compatible %s notification',async(kind,snapshot)=>{const send=vi.fn<typeof fetch>(async()=>ok());await expect(createResendRecoveryAlertDelivery(configuration,send).deliver(named(kind,snapshot),signal())).resolves.toMatchObject({acknowledged:true});});
 it.each(['sender','ownerEmail'] as const)('refuses injected or multiple %s mailboxes before dispatch',field=>{
  for(const value of ['owner@example.test\r\nBcc: other@example.test','a@example.test,b@example.test','Name <a@example.test>','a..b@example.test','a@localhost','a@-bad.test'])expect(()=>createResendRecoveryAlertDelivery({...configuration,[field]:value},vi.fn())).toThrow(RecoveryAlertMailError);
 });
 it('refuses missing keys and endpoint overrides',()=>{
  expect(()=>createResendRecoveryAlertDelivery({...configuration,apiKey:''})).toThrow(RecoveryAlertMailError);
  expect(()=>createResendRecoveryAlertDelivery({...configuration,endpoint:'https://evil.test'} as typeof configuration)).toThrow(RecoveryAlertMailError);
 });
 it('does not dispatch changed, extra or semantically false notice fields',async()=>{
  const send=vi.fn<typeof fetch>(),delivery=createResendRecoveryAlertDelivery(configuration,send);
  for(const row of [{...notice(),id:'b'.repeat(64)},{...notice(),customer:'private'},named('recovered',null),named('warning','2026-12-11T11:00:00.000Z')])await expect(delivery.deliver(row,signal())).rejects.toMatchObject({stage:'notice'});
  expect(send).not.toHaveBeenCalled();
 });
 it('leaves pre-dispatch cancellation without a send attempt',async()=>{
  const send=vi.fn<typeof fetch>(async()=>ok()),delivery=createResendRecoveryAlertDelivery(configuration,send),abort=new AbortController();abort.abort();
  await expect(delivery.deliver(notice(),abort.signal)).rejects.toMatchObject({stage:'notice'});expect(send).not.toHaveBeenCalled();await expect(delivery.deliver(notice(),signal())).resolves.toMatchObject({acknowledged:true});
 });
 it.each(['accepted','uncertain','refused'] as const)('never resends an %s attempt in this transport instance',async outcome=>{
  const send=vi.fn<typeof fetch>(async()=>{if(outcome==='uncertain')throw Error(configuration.apiKey+' private response');return outcome==='refused'?new Response('private',{status:429}):ok();}),delivery=createResendRecoveryAlertDelivery(configuration,send);
  if(outcome==='accepted')await delivery.deliver(notice(),signal());else await expect(delivery.deliver(notice(),signal())).rejects.toThrow('RECOVERY_ALERT_MAIL_REVIEW_REQUIRED');
  await expect(delivery.deliver(notice(),signal())).rejects.toMatchObject({stage:'notice'});expect(send).toHaveBeenCalledTimes(1);
 });
 it.each(['{}','{"id":"wrong"}','{"id":"11111111-2222-4333-8444-555555555555","extra":true}','{"id":"11111111-2222-4333-8444-555555555555","id":"11111111-2222-4333-8444-555555555555"}','x'.repeat(1025)])('refuses malformed or excessive acknowledgments without leaking response content',async body=>{
  const send=vi.fn<typeof fetch>(async()=>new Response(body,{headers:{'content-type':'application/json'}}));await expect(createResendRecoveryAlertDelivery(configuration,send).deliver(notice(),signal())).rejects.toMatchObject({stage:'acknowledgment',message:'RECOVERY_ALERT_MAIL_REVIEW_REQUIRED'});expect(send).toHaveBeenCalledTimes(1);
 });
 it('refuses wrong content types and redirects',async()=>{
  for(const response of [new Response('{}',{headers:{'content-type':'text/html'}}),Response.redirect('https://evil.test',302)])await expect(createResendRecoveryAlertDelivery(configuration,vi.fn(async()=>response)).deliver(notice(),signal())).rejects.toMatchObject({stage:'acknowledgment'});
 });
 it('cancels an oversized response stream',async()=>{
  const cancelled=vi.fn(),body=new ReadableStream<Uint8Array>({start(controller){controller.enqueue(new Uint8Array(1025));},cancel:cancelled});
  await expect(createResendRecoveryAlertDelivery(configuration,vi.fn(async()=>new Response(body,{headers:{'content-type':'application/json'}}))).deliver(notice(),signal())).rejects.toThrow(RecoveryAlertMailError);expect(cancelled).toHaveBeenCalledTimes(1);
 });
 it('cancels an unread provider error body',async()=>{
  const cancelled=vi.fn(),body=new ReadableStream<Uint8Array>({start(controller){controller.enqueue(new Uint8Array(1));},cancel:cancelled});
  await expect(createResendRecoveryAlertDelivery(configuration,vi.fn(async()=>new Response(body,{status:429}))).deliver(notice(),signal())).rejects.toThrow(RecoveryAlertMailError);expect(cancelled).toHaveBeenCalledTimes(1);
 });
 it('sanitizes aborted dispatch and provider exceptions',async()=>{
  const controller=new AbortController(),send=vi.fn<typeof fetch>(async(_url,options)=>{controller.abort();options!.signal!.throwIfAborted();throw Error(configuration.apiKey);});
  await expect(createResendRecoveryAlertDelivery(configuration,send).deliver(notice(),controller.signal)).rejects.toMatchObject({stage:'dispatch',message:'RECOVERY_ALERT_MAIL_REVIEW_REQUIRED'});expect(send).toHaveBeenCalledTimes(1);
 });
});
