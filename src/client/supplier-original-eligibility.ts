/** Read publication again after cancellation: publication may have won the race. */
export async function reconcileSupplierOriginalEligibility<T>(input:Readonly<{
 current:T;published:(value:T)=>boolean;cancelled:()=>Promise<boolean>;
 readOriginal:()=>Promise<T>;signal:AbortSignal;
}>):Promise<Readonly<{state:'available'|'writable'|'cancelled';original:T}>>{
 input.signal.throwIfAborted();
 if(input.published(input.current))return {state:'available',original:input.current};
 const cancelled=await input.cancelled();input.signal.throwIfAborted();
 if(!cancelled)return {state:'writable',original:input.current};
 const original=await input.readOriginal();input.signal.throwIfAborted();
 return {state:input.published(original)?'available':'cancelled',original};
}
