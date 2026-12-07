import {customerDate} from '../customer/customer-contract';
import {financeAccountReviewReason} from '../bookkeeping/finance-account-contract';
import {isFinanceCents} from '../bookkeeping/finance-inclusive-charge';
const issues={
 'distribution-amount':'Enter a positive reviewed book basis within the available withdrawal.',
 'distribution-on':'Choose a valid classification date.',
 'capital-kind':'Choose equipment or a prepaid business cost.',
 'capital-label':'Enter a name for the equipment or prepaid cost, using up to 200 characters.',
 'capital-category':'Enter the documented asset or benefit category, using up to 200 characters.',
 'capital-policy':'Enter the approved book policy or adviser reference. Crest does not choose a policy for you.',
 'capital-in-service':'Use a valid in-service date no later than the classification date, or leave it unresolved.',
 'capital-residual':'Residual value must be reviewed and cannot exceed the approved book basis.',
 'capital-life':'Use a positive whole number of months, or leave useful life unresolved.',
 'capital-method':'Use a reviewed method of up to 200 characters, or leave it unresolved.',
 'capital-benefit-start':'Use a valid benefit start no earlier than the classification date.',
 'capital-benefit-through':'Use a valid benefit end on or after its start.',
 'capital-ownership-file':'Choose ownership evidence with a filename of up to 200 characters and size up to 16 MB.',
 'capital-business-file':'Choose business-use evidence with a filename of up to 200 characters and size up to 16 MB.',
 'capital-approval-file':'Choose approved-basis and policy evidence with a filename of up to 200 characters and size up to 16 MB.',
} as const;
export class UnclassifiedCapitalEntryError extends Error{readonly field:keyof typeof issues;constructor(field:keyof typeof issues,options?:ErrorOptions){super(issues[field],options);this.name='UnclassifiedCapitalEntryError';this.field=field;}}
type Input=Readonly<{kind:string;label:string;category:string;policyVersion:string;cents:string;effectiveOn:string;placedInServiceOn:string;benefitStartsOn:string;benefitThroughOn:string;residualCents:string;usefulLifeMonths:string;method:string}>;
const short=(value:string)=>financeAccountReviewReason(value)&&[...value].length<=200;
// Input feedback only: the existing capital request and posting rules remain
// authoritative. Blank depreciation choices stay unresolved, never defaulted.
export function prepareUnclassifiedCapitalEntry(input:Input){
 const fail=(field:keyof typeof issues):never=>{throw new UnclassifiedCapitalEntryError(field);};
 if(input.kind!=='fixed_asset'&&input.kind!=='prepaid')fail('capital-kind');
 if(!short(input.label))fail('capital-label');if(!short(input.category))fail('capital-category');if(!short(input.policyVersion))fail('capital-policy');
 if(!isFinanceCents(input.cents)||input.cents==='0')fail('distribution-amount');
 if(!customerDate(input.effectiveOn))fail('distribution-on');
 const common={label:input.label,category:input.category,policyVersion:input.policyVersion,approvedBasisCents:input.cents};
 if(input.kind==='fixed_asset'){
  if(input.placedInServiceOn&&(!customerDate(input.placedInServiceOn)||input.placedInServiceOn>input.effectiveOn))fail('capital-in-service');
  if(input.residualCents&&(!isFinanceCents(input.residualCents)||BigInt(input.residualCents)>BigInt(input.cents)))fail('capital-residual');
  if(input.usefulLifeMonths&&(!isFinanceCents(input.usefulLifeMonths)||input.usefulLifeMonths==='0'))fail('capital-life');
  if(input.method&&!short(input.method))fail('capital-method');
  return Object.freeze({...common,kind:'fixed_asset' as const,placedInServiceOn:input.placedInServiceOn||null,benefitStartsOn:null,benefitThroughOn:null,residualCents:input.residualCents||null,usefulLifeMonths:input.usefulLifeMonths||null,method:input.method||null});
 }
 if(!customerDate(input.benefitStartsOn)||input.benefitStartsOn<input.effectiveOn)fail('capital-benefit-start');
 if(!customerDate(input.benefitThroughOn)||input.benefitThroughOn<input.benefitStartsOn)fail('capital-benefit-through');
 return Object.freeze({...common,kind:'prepaid' as const,placedInServiceOn:null,benefitStartsOn:input.benefitStartsOn,benefitThroughOn:input.benefitThroughOn,residualCents:null,usefulLifeMonths:null,method:null});
}
