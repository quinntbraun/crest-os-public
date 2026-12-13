import {customerUuid as uuid,customerVersion as version,customerInstant as instant,exactCustomerObject as exact,requireCustomer as check} from './customer-contract.ts';
import {parseLeadConversion} from './lead-conversion-contract.ts';
import type {LeadConversion, ConversionAddress, ConversionVehicle} from './lead-conversion-contract.ts';

export const leadConversionColumns=['id','business_id','lead_id','customer_id','expected_lead_version','lead_version','customer_version','lead_before_audit_id','lead_audit_id','customer_audit_id','lead_child_operation_id','customer_child_operation_id','request','converted_at','version','created_at','updated_at','created_by','updated_by','origin','operation_id','import_row_id'] as const;
export const conversionLinkColumns=['id','business_id','conversion_id','lead_id','lead_vehicle_id','vehicle_id','lead_address_id','address_id','source_version','target_version','source_audit_id','target_audit_id','target_child_operation_id','version','created_at','updated_at','created_by','updated_by','origin','operation_id','import_row_id'] as const;
type Retained=Readonly<{id:string;business_id:string;version:'1';created_at:string;updated_at:string;created_by:string;updated_by:string;origin:'manual';operation_id:string;import_row_id:null}>;
export type LeadConversionRecord=Retained&Readonly<{
 lead_id:string;customer_id:string;expected_lead_version:string;lead_version:string;customer_version:string;
 lead_before_audit_id:string;lead_audit_id:string;customer_audit_id:string;lead_child_operation_id:string;
 customer_child_operation_id:string|null;request:LeadConversion;converted_at:string;
}>;
export type ConversionLink=Retained&Readonly<{
 conversion_id:string;lead_id:string;lead_vehicle_id:string|null;vehicle_id:string|null;
 lead_address_id:string|null;address_id:string|null;source_version:string;target_version:string;
 source_audit_id:string;target_audit_id:string;target_child_operation_id:string|null;
}>;
function retained(v:Record<string,unknown>,businessId:string){
 check(uuid(businessId)&&v.business_id===businessId&&uuid(v.id)&&v.version==='1'
  &&instant(v.created_at)&&v.updated_at===v.created_at&&uuid(v.created_by)&&v.updated_by===v.created_by
  &&v.origin==='manual'&&uuid(v.operation_id)&&v.import_row_id===null);
}
// Data validation does not prove existence, permission, current destination
// state or audit integrity. The database verifies the original immutable images.
export function parseLeadConversionRecord(value:unknown,businessId:string,leadId?:string):LeadConversionRecord{
 check(exact(value,leadConversionColumns));retained(value,businessId);
 check(uuid(value.lead_id)&&(leadId===undefined||uuid(leadId)&&value.lead_id===leadId)
  &&uuid(value.customer_id)&&version(value.expected_lead_version)&&version(value.lead_version)
  &&BigInt(value.lead_version)===BigInt(value.expected_lead_version)+1n&&version(value.customer_version)
  &&uuid(value.lead_before_audit_id)&&uuid(value.lead_audit_id)&&value.lead_before_audit_id!==value.lead_audit_id
  &&uuid(value.customer_audit_id)&&uuid(value.lead_child_operation_id)
  &&(value.customer_child_operation_id===null||uuid(value.customer_child_operation_id))
  &&value.converted_at===value.created_at);
 const request=parseLeadConversion(value.request);
 // Commands normalize signed zero before persistence. A source reader must
 // reject noncanonical stored text rather than silently rewrite its evidence.
 const supplied=value.request as LeadConversion;
 for(const [i,mapping] of request.addresses.entries())if(mapping.target.kind==='new'){
  const raw=supplied.addresses[i]!.target;check(raw.kind==='new'
   &&raw.draft.latitude===mapping.target.draft.latitude&&raw.draft.longitude===mapping.target.draft.longitude);
 }
 check(request.businessId===businessId&&request.conversionId===value.id&&request.leadId===value.lead_id
  &&request.operationId===value.operation_id&&request.expectedLeadVersion===value.expected_lead_version
  &&request.customer.id===value.customer_id);
 check(request.customer.kind==='new'
  ?value.customer_version==='1'&&value.customer_child_operation_id!==null
  :value.customer_version===request.customer.expectedVersion&&value.customer_child_operation_id===null);
 return Object.freeze({...value,request}) as LeadConversionRecord;
}
type Mapping = ConversionVehicle | ConversionAddress;

function parseLinkFields(value: unknown, businessId: string): ConversionLink {
  check(exact(value, conversionLinkColumns));
  retained(value, businessId);
  check(uuid(value.conversion_id) && uuid(value.lead_id)
    && version(value.source_version) && version(value.target_version)
    && uuid(value.source_audit_id) && uuid(value.target_audit_id)
    && (value.target_child_operation_id === null
      || uuid(value.target_child_operation_id) && value.target_version === '1'));

  const vehicle = uuid(value.lead_vehicle_id) && uuid(value.vehicle_id)
    && value.lead_address_id === null && value.address_id === null;
  const address = uuid(value.lead_address_id) && uuid(value.address_id)
    && value.lead_vehicle_id === null && value.vehicle_id === null;
  check(vehicle || address);
  return Object.freeze({...value}) as ConversionLink;
}

function checkMapping(link: ConversionLink, parent: LeadConversionRecord, mapping: Mapping) {
  check(link.conversion_id === parent.id && link.lead_id === parent.lead_id
    && link.operation_id === parent.operation_id && link.created_by === parent.created_by);

  if ('leadVehicleId' in mapping) {
    check(link.lead_vehicle_id === mapping.leadVehicleId && link.vehicle_id === mapping.target.id
      && link.source_version === mapping.expectedLeadVehicleVersion);
  } else {
    check(link.lead_address_id === mapping.leadAddressId && link.address_id === mapping.target.id
      && link.source_version === mapping.expectedLeadAddressVersion);
  }
  check(mapping.target.kind === 'new'
    ? link.target_version === '1' && link.target_child_operation_id !== null
    : link.target_version === mapping.target.expectedVersion && link.target_child_operation_id === null);
}

export function parseConversionLink(value: unknown, businessId: string, parent?: LeadConversionRecord): ConversionLink {
  const link = parseLinkFields(value, businessId);
  if (parent !== undefined) {
    const parsed = parseLeadConversionRecord(parent, businessId);
    const mappings = link.vehicle_id === null ? parsed.request.addresses : parsed.request.vehicles;
    const mapping = mappings.find(item => item.linkId === link.id);
    check(mapping !== undefined);
    checkMapping(link, parsed, mapping);
  }
  return link;
}

function compareId(a: Retained, b: Retained) {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// A bounded, complete collection of this source only. A conversion and a link
// can share a UUID because their identities belong to different tables.
export function parseLeadConversionCollection(conversions: readonly unknown[], links: readonly unknown[], businessId: string) {
  check(uuid(businessId) && Array.isArray(conversions) && Array.isArray(links)
    && conversions.length <= 1000 && links.length <= 1000);

  // Index each validated selection once. Consuming an ID requires both the
  // exact parent and the original source/target pair, even for shared targets.
  const pending = new Map<string, {parent: LeadConversionRecord; mapping: Mapping}>();
  const parents = Array.from(conversions, value => {
    const parent = parseLeadConversionRecord(value, businessId);
    const {vehicles, addresses} = parent.request;
    check(pending.size + vehicles.length + addresses.length <= links.length);
    for (const mapping of [...vehicles, ...addresses]) {
      check(!pending.has(mapping.linkId));
      pending.set(mapping.linkId, {parent, mapping});
    }
    return parent;
  });
  for (const key of ['id', 'lead_id', 'operation_id'] as const) {
    check(new Set(parents.map(parent => parent[key])).size === parents.length);
  }

  const children = Array.from(links, value => {
    const link = parseLinkFields(value, businessId);
    const expected = pending.get(link.id);
    check(expected !== undefined);
    checkMapping(link, expected.parent, expected.mapping);
    pending.delete(link.id);
    return link;
  });
  check(pending.size === 0);

  return Object.freeze({
    conversions: Object.freeze(parents.sort(compareId)),
    links: Object.freeze(children.sort(compareId)),
  });
}
