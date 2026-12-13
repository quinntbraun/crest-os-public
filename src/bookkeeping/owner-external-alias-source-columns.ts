import {ownerMixedFeeBusinessSourceInventory} from './owner-mixed-fee-source-columns.ts';
export const ownerExternalAliasSource=Object.freeze({source:'crest.owner_external_alias_actions',columns:Object.freeze(['id','business_id','sequence','action_kind','alias_envelope_id','alias_revision_id','canonical_envelope_id','canonical_revision_id','target_link_id','body','operation_id','recovery_epoch','created_by','created_at'])});
export const ownerExternalAliasBusinessSourceInventory=Object.freeze([...ownerMixedFeeBusinessSourceInventory,ownerExternalAliasSource]);
