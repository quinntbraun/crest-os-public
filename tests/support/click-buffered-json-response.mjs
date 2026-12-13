// Keep the original server reply outside Chromium's disposable network-body cache.
// https://playwright.dev/docs/api/class-route#route-fetch
export async function clickBufferedJsonResponse(page,endpoint,click){
 const target=new URL(endpoint);
 if(target.origin!==new URL(page.url()).origin)throw Error('Same-origin endpoint required');
 const matches=url=>url.href===target.href;
 let resolve,reject,claimed=false,timer,stage='waiting-request';
 const captured=new Promise((yes,no)=>{resolve=yes;reject=no;});
 // Attach a rejection observer before route installation or a synchronous click failure.
 void captured.catch(()=>{});
 const handler=async route=>{
  if(route.request().method()!=='POST')return route.fallback();
  if(claimed){reject(Error('Unexpected second POST'));await route.abort();return;}
  claimed=true;
  let original;
  try{
   stage='server-fetch';original=await route.fetch({maxRetries:0,maxRedirects:0,timeout:30000});
   stage='server-body';const bytes=await original.body();
   if(bytes.length>1024*1024)throw Error('JSON receipt exceeds test capture limit');
   const body=JSON.parse(bytes.toString('utf8'));
   stage='browser-fulfill';await route.fulfill({response:original});
   stage='browser-response';const response=await route.request().response();
   if(!response)throw Error('Original browser request failed');
   stage='captured';resolve({response,body});
  }catch(error){reject(error);await route.abort().catch(()=>{});}
  finally{await original?.dispose();}
 };
 await page.route(matches,handler);
 try{
  timer=setTimeout(()=>{console.log(JSON.stringify({bufferedReceiptTimeout:stage,endpoint:target.pathname}));reject(Error('No completed POST response within 30 seconds'));},30000);
  const [result]=await Promise.all([captured,Promise.resolve().then(click)]);
  return result;
 }finally{
  clearTimeout(timer);
  await page.unroute(matches,handler);
 }
}
