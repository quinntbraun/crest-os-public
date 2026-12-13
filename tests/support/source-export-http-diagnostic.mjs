const components=new Set(['session-database','session-lifecycle','provider-verification']);
const stages=new Set(['connect','connect_replacement','guard','query','transaction','first-snapshot','expiry-hint','token-rotation','provider-verification','last-snapshot','stable-session-binding','local-eligibility']);
const codes=new Set(['REFUSED','CONNECTION_TIMEOUT','CONNECTION_CLOSED','QUERY_TIMEOUT','55P03','57014','42501','53300','57P01','ECONNRESET','ECONNREFUSED','ETIMEDOUT','EADDRINUSE','EADDRNOTAVAIL','ProviderSessionLookupError','ProviderAuthenticationError','AbortError','TimeoutError']);
// Closed categories only: never retain a cause, SQL, message, ID or credential.
export function sourceExportHttpDiagnostic(){
 const rows=[];
 return Object.freeze({
  observe(detail){
   const value=Object.freeze({component:components.has(detail?.component)?detail.component:'other',stage:stages.has(detail?.stage)?detail.stage:'other',code:codes.has(detail?.code)?detail.code:'other',aborted:detail?.aborted===true,elapsedMs:Number.isSafeInteger(detail?.elapsedMs)&&detail.elapsedMs>=0&&detail.elapsedMs<=300000?detail.elapsedMs:null});
   rows.push(value);if(rows.length>20)rows.shift();
  },
  snapshot(){return Object.freeze([...rows]);},
 });
}
