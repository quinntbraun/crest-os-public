import assert from 'node:assert/strict';

// Recompile a reviewed predecessor without duplicating the entire function.
// Each anchor must match its exact occurrence count. Check that ownership, grants and security
// mode survive, in addition to the release-wide routine/ACL guard.
export function reviseFunction(signature, edits) {
  assert(/^crest_(private|commands)\.[a-z0-9_]+\([a-z0-9_., ]*\)$/.test(signature));
  const literal = text => {
    assert(text && !text.includes('$edit177$') && !text.includes('$revise177$'));
    return '$edit177$'+text+'$edit177$';
  };
  const statements = edits.map(([oldText,newText,occurrences=1])=>{
    assert(Number.isSafeInteger(occurrences) && occurrences>0);
    const width=occurrences===1?'length(anchor)':String(occurrences)+'*length(anchor)';
    assert.notEqual(oldText,newText);
    return `  anchor := ${literal(oldText)};
  IF length(source)-length(replace(source,anchor,''))<>${width}
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_ANCHOR_REQUIRED',DETAIL=target::text; END IF;
  source := replace(source,anchor,${literal(newText)});`;
  });
  return `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $revise177$
DECLARE
  target constant regprocedure := '${signature}'::regprocedure;
  predecessor pg_proc;
  source text := pg_get_functiondef(target);
  anchor text;
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
${statements.join('\n')}
  EXECUTE source;
  IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef=predecessor.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig AND pg_get_functiondef(p.oid)=source)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_PROCEDURE_REPLACEMENT_REQUIRED'; END IF;
END $revise177$;\n`;
}
