// Connection routing syntax only; the live backup reader still verifies the
// actual PostgreSQL session role, sole membership and read-only permissions.
export function recoveryDatabaseLoginSupported(database:URL):boolean{
 try{
  const user=decodeURIComponent(database.username);
  if(/^[a-zA-Z0-9_]{1,63}$/.test(user))return true;
  // Supabase shared session pooler routes ROLE.PROJECT_REF to ROLE. Never
  // admit this transport suffix on arbitrary hosts or transaction poolers.
  return /^aws-[0-9]+-[a-z]+(?:-[a-z0-9]+)+[.]pooler[.]supabase[.]com$/.test(database.hostname)
   &&Number(database.port||5432)===5432
   &&/^[a-zA-Z0-9_]{1,63}[.][a-z0-9]{20}$/.test(user);
 }catch{return false;}
}
