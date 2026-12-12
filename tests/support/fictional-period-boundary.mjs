// Disposable fixture only. A named PostgreSQL check violation rolls back its
// entire invoice command. Never retry a transport failure or reopen a period.
export async function fictionalPeriodBoundary({perform,initialOn,businessOn,openMonth}){
 try{return await perform();}
 catch(error){
  if(error?.code!=='23514'||error.message!=='ACCOUNTING_OPEN_PERIOD_REQUIRED')throw error;
  const current=await businessOn();
  const valid=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
  if(!valid(initialOn)||!valid(current)||current<=initialOn||current.slice(0,7)===initialOn.slice(0,7))throw error;
  await openMonth(current.slice(0,7)+'-01');
  return perform(); // One fresh reviewed attempt; a second failure propagates.
 }
}
