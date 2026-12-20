-- ============================================================================
-- PeekaBoox — Security Migration & Triggers (/bmth)
-- Jalankan file ini di Supabase SQL Editor (aman dijalankan ulang / idempoten)
-- ============================================================================

-- 1. Tambah kolom masa aktif, pembuat akun, dan sistem flag pada tabel public.users
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS expires_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS created_by text NULL,
  ADD COLUMN IF NOT EXISTS is_flagged boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS flag_reason text NULL;

-- 2. Trigger: Kunci Maksimal 2 Akun Owner
CREATE OR REPLACE FUNCTION public.enforce_max_two_owners()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  owner_count integer;
BEGIN
  IF NEW.role = 'OWNER' THEN
    SELECT COUNT(*)
    INTO owner_count
    FROM public.users
    WHERE role = 'OWNER'
      AND id IS DISTINCT FROM NEW.id;

    IF owner_count >= 2 THEN
      RAISE EXCEPTION 'Maksimal 2 akun owner telah tercapai.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_max_two_owners ON public.users;
CREATE TRIGGER trg_enforce_max_two_owners
BEFORE INSERT OR UPDATE OF role ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.enforce_max_two_owners();

-- 3. Trigger: Proteksi Flag Otomatis untuk Akun Packer di Luar Otorisasi 2 Owner Resmi
CREATE OR REPLACE FUNCTION public.flag_unauthorized_packer_account()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  is_official_owner boolean;
BEGIN
  IF NEW.role = 'PACKER' THEN
    IF NEW.created_by IS NULL THEN
      NEW.is_flagged := true;
      NEW.flag_reason := 'Akun dibuat di luar otorisasi 2 Owner';
      RETURN NEW;
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM (
        SELECT id
        FROM public.users
        WHERE role = 'OWNER'
          AND is_active = true
          AND is_flagged = false
        ORDER BY created_at ASC
        LIMIT 2
      ) official_owners
      WHERE official_owners.id = NEW.created_by
    )
    INTO is_official_owner;

    IF NOT is_official_owner THEN
      NEW.is_flagged := true;
      NEW.flag_reason := 'Akun dibuat di luar otorisasi 2 Owner';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_flag_unauthorized_packer ON public.users;
CREATE TRIGGER trg_flag_unauthorized_packer
BEFORE INSERT OR UPDATE OF role, created_by ON public.users
FOR EACH ROW
EXECUTE FUNCTION public.flag_unauthorized_packer_account();

-- 4. Tabel Audit / Activity Log (Append-Only: tidak bisa diubah atau dihapus)
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id text PRIMARY KEY,
  actor_id text NOT NULL,
  actor_name text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  entity_type text NULL,
  entity_id text NULL,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS activity_logs_created_at_idx ON public.activity_logs (created_at);
CREATE INDEX IF NOT EXISTS activity_logs_actor_role_created_at_idx ON public.activity_logs (actor_role, created_at);
CREATE INDEX IF NOT EXISTS activity_logs_actor_id_idx ON public.activity_logs (actor_id);

CREATE OR REPLACE FUNCTION public.prevent_activity_log_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  -- Hanya izinkan DELETE saat proses purge arsip resmi dari server (SET LOCAL peekaboox.allow_archive_purge = 'on')
  IF TG_OP = 'DELETE' AND current_setting('peekaboox.allow_archive_purge', true) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Log aktivitas bersifat permanen (append-only) dan tidak dapat diubah atau dihapus.';
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_activity_log_mutation ON public.activity_logs;
CREATE TRIGGER trg_prevent_activity_log_mutation
BEFORE UPDATE OR DELETE ON public.activity_logs
FOR EACH ROW
EXECUTE FUNCTION public.prevent_activity_log_mutation();
