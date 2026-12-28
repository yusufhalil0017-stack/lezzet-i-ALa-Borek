-- Run only after the signed-URL client has been released and verified.
-- Older app versions using public URLs will no longer display profile photos.
update storage.buckets set public = false where id = 'customer-avatars';
