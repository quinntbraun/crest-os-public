import PDFDocument from 'pdfkit';
import * as pdfkit from 'pdfkit';
import {create as createFont} from 'fontkit';
import {customerInstant,customerUuid} from '../customer/customer-contract';
import {reportDownloadKinds} from '../bookkeeping/report-download-contract';

export type ReportPdf={businessId:string;kind:typeof reportDownloadKinds[number];title:string;period:string;observedAt:string;timeZone:string;coverage:string;basis:string;units:'USD'|'Miles';timestampLabel?:'Snapshot'|'Source recorded';
 columns:readonly {label:string;weight:number;numeric?:boolean}[];
 rows:readonly {cells:readonly string[];emphasis?:boolean}[];filename:string};
const failure=()=>Error('REPORT_PDF_REVIEW_REQUIRED');
function require(value:unknown):asserts value{if(!value)throw failure();}
function text(value:unknown,max=1000):asserts value is string{require(typeof value==='string'&&value.length<=max);for(const character of value){const code=character.charCodeAt(0);require(code!==127&&(code>=32||code===9||code===10));}}
export function sealReportPdf(input:ReportPdf):ReportPdf{
 require(input&&typeof input==='object');text(input.title,120);text(input.period,200);text(input.coverage,1600);text(input.basis,400);
 require(customerUuid(input.businessId)&&reportDownloadKinds.includes(input.kind)&&customerInstant(input.observedAt)&&typeof input.timeZone==='string'&&input.timeZone.length<=80&&(input.units==='USD'||input.units==='Miles')&&(input.timestampLabel===undefined||input.timestampLabel==='Snapshot'||input.timestampLabel==='Source recorded'));
 require(/^[a-z0-9][a-z0-9-]{1,180}\.pdf$/.test(input.filename)&&input.columns.length>=2&&input.columns.length<=6&&input.rows.length<=10000);
 const columns=input.columns.map(column=>{text(column.label,80);require(Number.isFinite(column.weight)&&column.weight>=1&&column.weight<=8&&(column.numeric===undefined||typeof column.numeric==='boolean'));return Object.freeze({...column});});
 const rows=input.rows.map(row=>{require(row.cells.length===columns.length&&(row.emphasis===undefined||typeof row.emphasis==='boolean'));row.cells.forEach(cell=>text(cell));return Object.freeze({cells:Object.freeze([...row.cells]),emphasis:row.emphasis===true});});
 require(JSON.stringify(input).length<=4194304);
 return Object.freeze({...input,columns:Object.freeze(columns),rows:Object.freeze(rows)});
}

// This formatter changes no balances. Callers supply the same validated snapshot
// shown in the report; missing font glyphs must fail rather than erase source text.
export async function renderReportPdf(input:ReportPdf,fonts:{regular:Uint8Array;semibold:Uint8Array},signal:AbortSignal):Promise<Uint8Array>{
 const report=sealReportPdf(input);signal.throwIfAborted();
 for(const bytes of [fonts.regular,fonts.semibold])require(bytes.byteLength>0&&bytes.byteLength<=2097152);
 const font=createFont(fonts.regular),bold=createFont(fonts.semibold);require('hasGlyphForCodePoint' in font&&'hasGlyphForCodePoint' in bold);
 const strings=['Crest Detailing',report.title,report.period,report.coverage,report.basis,report.timeZone,report.observedAt,...report.columns.map(c=>c.label),...report.rows.flatMap(row=>row.cells)];
 for(const value of strings)for(const character of value){if(character==='\n'||character==='\t')continue;if(!font.hasGlyphForCodePoint(character.codePointAt(0)!)||!bold.hasGlyphForCodePoint(character.codePointAt(0)!))throw Error('REPORT_PDF_FONT_COVERAGE_REQUIRED');}
 // The maintained declarations predate 0.21's named file API. Check it at the
 // boundary instead of casting an undocumented implementation property.
 require('registerFile' in pdfkit&&typeof pdfkit.registerFile==='function');
 pdfkit.registerFile('crest-report-regular',fonts.regular);pdfkit.registerFile('crest-report-semibold',fonts.semibold);
 const wide=report.columns.length>=4;
 const doc=new PDFDocument({size:'LETTER',layout:wide?'landscape':'portrait',margins:{top:44,bottom:52,left:44,right:44},font:'crest-report-regular',bufferPages:true,autoFirstPage:false,
  info:{Title:report.title,Author:'Crest Detailing',Subject:report.period+' · '+report.coverage,Creator:'Crest OS',CreationDate:new Date(report.observedAt)}});
 doc.registerFont('CrestRegular','crest-report-regular');doc.registerFont('CrestSemibold','crest-report-semibold');
 let totalBytes=0;const chunks:Uint8Array[]=[];
 const collected=new Promise<Uint8Array>((resolve,reject)=>{doc.on('data',(chunk:Uint8Array)=>{totalBytes+=chunk.byteLength;if(totalBytes>16777216){doc.destroy(failure());return;}chunks.push(chunk);});doc.once('error',()=>reject(failure()));doc.once('end',()=>{const result=new Uint8Array(totalBytes);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.byteLength;}resolve(result);});});
 // Observe any stream rejection even if validation/rendering aborts first.
 void collected.catch(()=>{});
 const abort=()=>doc.destroy(failure());signal.addEventListener('abort',abort,{once:true});
 try{
  const width=(wide?792:612)-88,bodyBottom=(wide?612:792)-80,footerY=(wide?612:792)-42,weight=report.columns.reduce((sum,c)=>sum+c.weight,0),widths=report.columns.map(c=>width*c.weight/weight);
  let y=0,pages=0;
  function header(){require(++pages<=200);doc.addPage();doc.fillColor('#78622E').font('CrestSemibold').fontSize(10).text('CREST DETAILING',44,40);doc.fillColor('#181916').fontSize(24).text(report.title,44,64,{width});doc.font('CrestRegular').fontSize(10).fillColor('#52564E').text(report.period,44,99,{width});
   y=122;doc.fontSize(8).text(report.units+' · '+report.timeZone+' · '+(report.timestampLabel??'Snapshot')+' '+report.observedAt,44,y,{width});y=doc.y+10;
   doc.fontSize(9).fillColor('#383D35').text(report.coverage,44,y,{width});y=doc.y+6;doc.fontSize(8).fillColor('#656A60').text(report.basis,44,y,{width});y=doc.y+16;
   doc.fillColor('#F0F1EB').rect(44,y,width,24).fill();let x=44;doc.font('CrestSemibold').fontSize(8).fillColor('#30362C');report.columns.forEach((column,index)=>{doc.text(column.label,x+7,y+7,{width:widths[index]!-14,lineBreak:false,align:column.numeric?'right':'left'});x+=widths[index]!;});y+=28;
  }
  header();
  for(const [index,row] of report.rows.entries()){
   signal.throwIfAborted();doc.font(row.emphasis?'CrestSemibold':'CrestRegular').fontSize(9);
   const height=Math.max(24,...row.cells.map((cell,i)=>report.columns[i]!.numeric?doc.currentLineHeight(true)+14:doc.heightOfString(cell,{width:widths[i]!-14})+14));require(height<=Math.min(480,bodyBottom-220));
   if(y+height>bodyBottom){header();doc.font(row.emphasis?'CrestSemibold':'CrestRegular').fontSize(9);}
   if(row.emphasis)doc.fillColor('#F5F5F0').rect(44,y,width,height).fill();
   let x=44;doc.fillColor('#20251C');row.cells.forEach((cell,i)=>{const numeric=report.columns[i]!.numeric,cellWidth=widths[i]!-14;
    if(numeric&&cell){const size=Math.min(9,9*(cellWidth-1)/doc.widthOfString(cell));require(size>=6);doc.fontSize(size);}
    doc.text(cell,x+7,y+6,{width:cellWidth,lineBreak:!numeric,align:numeric?'right':'left'});doc.fontSize(9);x+=widths[i]!;
   });
   y+=height;doc.strokeColor('#E5E7DF').lineWidth(.4).moveTo(44,y).lineTo(44+width,y).stroke();
   if(index%50===49)await new Promise<void>(resolve=>setTimeout(resolve,0));
  }
  const range=doc.bufferedPageRange();for(let index=0;index<range.count;index++){
   doc.switchToPage(index);const bottom=doc.page.margins.bottom;
   // Footer text occupies the reserved margin, not the flowing body. Otherwise
   // PDFKit creates additional pages while writing buffered page numbers.
   doc.page.margins.bottom=0;
   doc.font('CrestRegular').fontSize(8).fillColor('#676C62').text('Private business report · Keep with your records',44,footerY,{lineBreak:false,width:400});doc.text(String(index+1)+' / '+range.count,44+width-68,footerY,{lineBreak:false,width:68,align:'right'});
   doc.page.margins.bottom=bottom;
  }
  signal.throwIfAborted();doc.end();const result=await collected;signal.throwIfAborted();return result;
 }catch(error){doc.destroy();throw error;}finally{signal.removeEventListener('abort',abort);}
}
