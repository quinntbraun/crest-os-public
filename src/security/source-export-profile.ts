// Closed version pairs. A new schema/profile requires explicit review; a
// request cannot relabel an old export as a current database snapshot.
export type SourceExportProfileBinding=Readonly<{profile:'crest.business-source-journal-bundle.v1';sourceSchemaVersion:43}>|Readonly<{profile:'crest.current-business-source-bundle.v1';sourceSchemaVersion:134|135|136|137|138|140|141|142|143|144|145|146|147|148|149|170|173|175|176}>;
export function sourceExportProfileMatches(profile:unknown,schema:unknown){
 return profile==='crest.business-source-journal-bundle.v1'&&schema===43||profile==='crest.current-business-source-bundle.v1'&&(schema===134||schema===135||schema===136||schema===137||schema===138||schema===140||(schema===141||schema===142||schema===143||(schema===144||schema===145||(schema===146||(schema===147||(schema===148||schema===149||schema===170||schema===173||schema===175||schema===176))))));
}
