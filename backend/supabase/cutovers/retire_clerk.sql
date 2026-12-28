-- Run after the new production login and an existing account have been verified.
-- Keep the old identity table for rollback and audit history.
update briefresolve_auth.cutover set legacy_sign_in = false where singleton;
