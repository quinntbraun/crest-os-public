// Explicit personal exclusions do not need a fictitious financial match.
// A retained active/stale claim must still be released through its normal action.
export function confirmedUnmatchedPersonalObservation(snapshot:{receipt:{content:{providerStatus:string;allocations:readonly {scope:string}[]}}},activeMatch:unknown){
 const content=snapshot.receipt.content;
 return activeMatch===null&&content.providerStatus==='confirmed'&&content.allocations.length>0&&content.allocations.every(row=>row.scope==='personal');
}
