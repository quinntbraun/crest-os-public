-- Provider adapter fragment; execute only behind the exact core/bucket guard.
GRANT USAGE ON SCHEMA storage TO crest_native_export_owner;
GRANT SELECT(bucket_id,name,metadata) ON storage.objects TO crest_native_export_owner;
CREATE POLICY crest_native_export_quota_reader ON storage.objects FOR SELECT TO crest_native_export_owner USING(true);
CREATE POLICY crest_native_export_access ON storage.objects AS PERMISSIVE FOR ALL TO authenticated
USING(bucket_id='crest-os-private-exports') WITH CHECK(bucket_id='crest-os-private-exports');
CREATE POLICY crest_native_export_gate ON storage.objects AS RESTRICTIVE FOR ALL TO PUBLIC
USING(current_user='crest_native_export_owner' OR bucket_id<>'crest-os-private-exports' OR
 (storage.allow_any_operation(ARRAY['storage.object.get_authenticated','object.get_authenticated_info','object.head_authenticated_info']) AND crest_private.native_export_storage_permit(bucket_id,name,'read',metadata)) OR
 (storage.allow_any_operation(ARRAY['storage.object.delete','storage.object.delete_many']) AND crest_private.native_export_storage_permit(bucket_id,name,'cleanup',metadata)))
WITH CHECK(current_user='crest_native_export_owner' OR bucket_id<>'crest-os-private-exports' OR
 (storage.allow_only_operation('storage.object.upload') AND crest_private.native_export_storage_permit(bucket_id,name,'write',metadata)));
