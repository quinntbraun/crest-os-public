import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseUnclassifiedResolutionReference,parseUnclassifiedResolutionReferenceOutcome,unclassifiedResolutionFamily} from './unclassified-resolution-reference.ts';

// A typed original receipt, not permission to change its posted history.
export function parseUnclassifiedClassificationSource(value:unknown,business:string,epoch:string,resolution:string){
 function fail():never{throw Error('UNCLASSIFIED_CLASSIFICATION_SOURCE_REQUIRED');}
 if(!customerUuid(business)||!customerUuid(epoch)||!customerUuid(resolution)||!exact(value,['schemaVersion','businessId','recoveryEpoch','family','original','classificationFamily','outcome'])||value.schemaVersion!==1||value.businessId!==business||value.recoveryEpoch!==epoch||value.family!=='classification')fail();
 const original=parseUnclassifiedResolutionReference(value.original,business),family=unclassifiedResolutionFamily(original);
 if(original.reference.resolutionId!==resolution||value.classificationFamily!==family)fail();
 const outcome=parseUnclassifiedResolutionReferenceOutcome(value.outcome,original,epoch);
 if(outcome.state!=='committed'||outcome.receipt.body.action!=='classify')fail();
 return Object.freeze({schemaVersion:1 as const,businessId:business,recoveryEpoch:epoch,family:'classification' as const,original,classificationFamily:family,outcome});
}
