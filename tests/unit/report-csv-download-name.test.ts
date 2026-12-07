import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {ReportCsvDownload} from '../../src/app/report-csv-download';
import {ReportPdfDownload} from '../../src/app/report-pdf-download';
it('keeps a custom visible download label in its accessible name',()=>{
 const html=renderToStaticMarkup(createElement(ReportCsvDownload,{reportName:'ledger balances',label:'Download account balances',createReport:()=>{throw Error('RENDER_MUST_NOT_GENERATE_PRIVATE_REPORT');}}));
 expect(html).toContain('aria-label="Download account balances"');expect(html).toContain('>Download account balances</button>');
});
it('uses the same explicit document name visually and for assistive technology by default',()=>{
 const createReport=():never=>{throw Error('RENDER_MUST_NOT_GENERATE_PRIVATE_REPORT');},csv=renderToStaticMarkup(createElement(ReportCsvDownload,{reportName:'ledger balances',createReport})),pdf=renderToStaticMarkup(createElement(ReportPdfDownload,{reportName:'ledger balances',available:true,createReport}));
 for(const [html,format]of [[csv,'CSV'],[pdf,'PDF']]){
  expect(html).toContain('aria-label="Download ledger balances '+format+'"');expect(html).toContain('>Download ledger balances '+format+'</button>');
 }
});
