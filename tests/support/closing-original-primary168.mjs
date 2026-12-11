import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {S3Client} from '@aws-sdk/client-s3';
import {createRecoveryPrimaryStore} from '../../src/tooling/recovery-primary-store.ts';

// Read-only local S3 protocol fixture. Production capture uses its actual SDK
// reader, observed object bindings and two-listing stability checks unchanged.
export async function closingOriginalPrimary168(files){
 const modified=new Date(Math.floor(Date.now()/1000)*1000),domains=['expense_receipt','supplier_document','condition_photo'];
 const server=createServer((request,response)=>{
  try{
   const url=new URL(request.url,'http://127.0.0.1'),segments=decodeURIComponent(url.pathname).slice(1).split('/'),bucket=segments.shift(),domain=domains.find(value=>bucket==='source-'+value.replaceAll('_','-'));if(request.method!=='GET'||!domain){response.writeHead(404);response.end();return;}
   const objects=domain==='supplier_document'?files:new Map();
   if(url.searchParams.get('list-type')==='2'){
    const contents=[...objects].sort(([a],[b])=>Buffer.compare(Buffer.from(a),Buffer.from(b))).map(([key,bytes])=>{if(!/^[a-z0-9/-]+$/.test(key))throw Error('SYNTHETIC_SOURCE_KEY_REQUIRED');return '<Contents><Key>'+key+'</Key><LastModified>'+modified.toISOString()+'</LastModified><ETag>"'+createHash('md5').update(bytes).digest('hex')+'"</ETag><Size>'+bytes.length+'</Size></Contents>';}).join('');
    response.writeHead(200,{'content-type':'application/xml'});response.end('<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><IsTruncated>false</IsTruncated><KeyCount>'+objects.size+'</KeyCount>'+contents+'</ListBucketResult>');return;
   }
   const bytes=objects.get(segments.join('/'));if(!bytes){response.writeHead(404);response.end();return;}const etag='"'+createHash('md5').update(bytes).digest('hex')+'"';if(request.headers['if-match']!==etag){response.writeHead(412);response.end();return;}
   response.writeHead(200,{'content-length':bytes.length,etag,'last-modified':modified.toUTCString()});response.end(bytes);
  }catch{response.writeHead(500);response.end();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const client=new S3Client({region:'auto',endpoint:'http://127.0.0.1:'+server.address().port,forcePathStyle:true,credentials:{accessKeyId:'synthetic',secretAccessKey:'synthetic'},maxAttempts:1});
 return{source:domain=>createRecoveryPrimaryStore(client,'source-'+domain.replaceAll('_','-'),domain),async close(){client.destroy();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}};
}
