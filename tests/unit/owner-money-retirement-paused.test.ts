import {afterEach,expect,it,vi} from 'vitest';
import {financeAccounts} from '../../src/client/finance-accounts';
import type {FinanceAccountContext} from '../../src/client/finance-accounts';
afterEach(()=>vi.restoreAllMocks());
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
it('never dispatches an owner retirement while paused, even with a stale usable epoch',async()=>{
 const context:FinanceAccountContext={businessId:id(1),recoveryEpoch:id(2),binding:'A'.repeat(43),writeState:'paused',ownerMoney:true,ownerRepayments:true,ownerCapitalReturns:true,ownerFundingEdits:true,ownerReturnReversals:true,fixedMappings:false,taxProfiles:false,categoryMappings:false,moneyChannels:false,invoicePreparation:false,invoiceDrafts:false,invoiceIssueTaxReview:false};
 const request=vi.spyOn(globalThis,'fetch').mockRejectedValue(Error('NETWORK_MUST_NOT_RUN')),common={operationId:id(3),recoveryEpoch:id(2)};
 const cases=[
  ()=>financeAccounts.recoverOwnerRepayment(context,{...common,settlementId:id(4)},'Reviewed original attempt',new AbortController().signal),
  ()=>financeAccounts.recoverOwnerCapitalReturn(context,{...common,settlementId:id(4)},'Reviewed original attempt',new AbortController().signal),
  ()=>financeAccounts.recoverOwnerCapitalReturnReversal(context,{...common,reversalId:id(4)},'Reviewed original attempt',new AbortController().signal),
  ()=>financeAccounts.recoverOwnerFundingEdit(context,{direction:'contribution_to_obligation',reference:{...common,correctionId:id(4),obligationId:id(5)}},'Reviewed original attempt',new AbortController().signal),
 ];
 for(const run of cases){await expect(run()).rejects.toThrow();expect(request).not.toHaveBeenCalled();}
});
