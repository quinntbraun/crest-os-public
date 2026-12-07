export class UnclassifiedClassificationAmountError extends Error{
 readonly field='distribution-amount' as const;
 constructor(correction:boolean,options?:ErrorOptions){
  super(correction?'Enter a positive correction amount. The original entry’s remaining amount will be checked before review.':'Enter a positive amount no greater than this withdrawal’s remaining unclassified balance.',options);
  this.name='UnclassifiedClassificationAmountError';
 }
}
