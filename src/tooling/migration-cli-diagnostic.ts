// Keep raw CLI output/SQL/connection details out of errors and receipts. Only
// public snapshot identifiers, fixed failure categories, and bounded process status survive.
export function migrationCliDiagnostic(files:ReadonlyMap<string,Uint8Array>,stdout:string,stderr:string,failure:unknown=undefined){
 const output=(stdout+'\n'+stderr).slice(0,256000),known=new Set<string>();
 const child=failure!==null&&typeof failure==='object'?failure as Record<string,unknown>:{};
 const exitCode=typeof child.code==='number'&&Number.isInteger(child.code)&&child.code>=0&&child.code<=4294967295?child.code:null;
 const processCode=typeof child.code==='string'&&['ENOENT','EACCES','EPERM','ENOMEM','EMFILE','ENFILE','ENOBUFS','ERR_CHILD_PROCESS_STDIO_MAXBUFFER','ABORT_ERR','ETIMEDOUT'].includes(child.code)?child.code:null;
 const signal=typeof child.signal==='string'&&['SIGTERM','SIGKILL','SIGINT','SIGABRT','SIGSEGV','SIGBREAK'].includes(child.signal)?child.signal:null;
 const observedFailureCategories=Object.freeze(([
  ['address_in_use',/EADDRINUSE|Only one usage of each socket address/i],
  ['address_unavailable',/EADDRNOTAVAIL|cannot assign requested address/i],
  ['connection_refused',/ECONNREFUSED|connection refused|actively refused/i],
  ['connection_timeout',/ETIMEDOUT|dial tcp[^\n]{0,250}i\/o timeout|connect(?:ion)?[^\n]{0,100}timed out/i],
  ['connection_closed',/ECONNRESET|connection reset by peer|unexpected EOF/i],
  ['authentication_refused',/password authentication failed|no pg_hba.conf entry/i],
  ['statement_timeout',/canceling statement due to statement timeout/i],
  ['lock_timeout',/canceling statement due to lock timeout/i],
  ['resource_limit',/too many clients already|remaining connection slots are reserved|out of (?:shared )?memory|SQLSTATE 53[0-9A-Z]{3}/i],
  ['sql_syntax',/SQLSTATE 42601|syntax error at or near/i],
  ['sql_privilege',/SQLSTATE 42501|permission denied for/i],
  ['sql_duplicate_object',/SQLSTATE 42710|SQLSTATE 42P07/i],
  ['sql_function_definition',/SQLSTATE 42P13|cannot change (?:name|return type)|cannot remove parameter defaults/i],
  ['sql_parameter_binding',/mismatched param|bind message|expected \d+ arguments|incorrect argument count|cannot insert multiple commands|prepared statement/i],
  ['migration_parse',/failed to parse|error parsing|token too long/i],
  ['sql_undefined_object',/SQLSTATE 42883|SQLSTATE 42P01|SQLSTATE 42704|SQLSTATE 42703/i],
  ['sql_data_exception',/SQLSTATE 22[0-9A-Z]{3}/i],
  ['sql_integrity_constraint',/SQLSTATE 23[0-9A-Z]{3}/i],
  ['sql_transaction_required',/SQLSTATE 25P01|LOCK TABLE can only be used in transaction blocks/i],
  ['sql_transaction_state',/SQLSTATE 25[0-9A-Z]{3}|SQLSTATE 2D[0-9A-Z]{3}/i],
  ['sql_definition_access',/SQLSTATE 42[0-9A-Z]{3}/i],
  ['sql_program_limit',/SQLSTATE 54[0-9A-Z]{3}/i],
  ['sql_prerequisite_state',/SQLSTATE 55[0-9A-Z]{3}/i],
  ['sql_plpgsql',/SQLSTATE P0[0-9A-Z]{3}/i],
  ['sql_internal',/SQLSTATE XX[0-9A-Z]{3}/i]
 ] as const).filter(([,pattern])=>pattern.test(output)).map(([category])=>category));
 for(const bytes of files.values()){
  const sql=new TextDecoder().decode(bytes);
  for(const match of sql.matchAll(/\bCREST_[A-Z0-9_]{1,100}\b/g))known.add(match[0]);
  // Literal guards from the public migration are safe even when an older
  // component uses its domain prefix instead of CREST_. Never copy SQL output.
  for(const match of sql.matchAll(/(?:\bMESSAGE\s*=\s*|\bRAISE\s+EXCEPTION\s*)'([A-Z][A-Z0-9_]{1,100})'/g))known.add(match[1]!);
 }
 return Object.freeze({formatVersion:1,outcome:'failed_review_required' as const,
  publicMigrationFiles:Object.freeze([...files.keys()].filter(file=>output.includes(file))),
  publicErrorCodes:Object.freeze([...known].filter(code=>new RegExp('\\b'+code+'\\b').test(output)).sort()),
  childProcess:Object.freeze({exitCode,processCode,signal,killed:child.killed===true}),observedFailureCategories,
  rawOutputRetained:false as const});
}
