import {statementCsv184History,statementCsv184SourceProfile} from './statement-csv184-identity.ts';
import {settlementClose183History,settlementClose183SourceProfile} from './settlement-close183-identity.ts';
import {physicalMoney182History,physicalMoney182SourceProfile} from './physical-money182-identity.ts';
import {reviewedBooks181History,reviewedBooks181SourceProfile} from './reviewed-books181-identity.ts';
import {fieldService180History,fieldService180SourceProfile} from './field-service180-identity.ts';
import { operations178History, operations178SourceProfile } from './operations178-identity.ts';
import { checkedReports179History, checkedReports179SourceProfile } from './checked-reports179-identity.ts';

type History=readonly Readonly<{version:string; name:string}>[];
export function volumeSourceProfile(history:History|null|undefined) {
  if (fieldService180History(history)) return fieldService180SourceProfile;
  if (reviewedBooks181History(history)) return reviewedBooks181SourceProfile;
  if (physicalMoney182History(history)) return physicalMoney182SourceProfile;
  if (settlementClose183History(history)) return settlementClose183SourceProfile;
  if (statementCsv184History(history)) return statementCsv184SourceProfile;
  if (checkedReports179History(history)) return checkedReports179SourceProfile;
  if (operations178History(history)) return operations178SourceProfile;
  return null;
}
