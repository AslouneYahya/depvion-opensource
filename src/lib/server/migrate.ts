import type { Pool } from "pg";

/**
 * Run all table creation statements on startup.
 * Uses CREATE TABLE IF NOT EXISTS so it's safe to run repeatedly.
 */
export async function runMigrations(pool: Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        password_hash TEXT,
        avatar_url TEXT,
        plan TEXT NOT NULL DEFAULT 'free',
        email_verified BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS _meta (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS email_tokens (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        token_hash TEXT NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        used BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_email_tokens_hash
        ON email_tokens(token_hash);

      CREATE TABLE IF NOT EXISTS oauth_links (
        provider TEXT NOT NULL,
        provider_user_id TEXT NOT NULL,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        PRIMARY KEY (provider, provider_user_id)
      );

      CREATE INDEX IF NOT EXISTS idx_oauth_user ON oauth_links(user_id);

      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        ecosystem TEXT NOT NULL,
        filename TEXT NOT NULL,
        score INTEGER NOT NULL,
        total_deps INTEGER NOT NULL,
        starred BOOLEAN NOT NULL DEFAULT FALSE,
        counts_json JSONB NOT NULL,
        trend_json JSONB NOT NULL,
        latest_scan_json JSONB NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        last_scanned_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_projects_user
        ON projects(user_id, last_scanned_at DESC);

      CREATE TABLE IF NOT EXISTS activities (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        project_id TEXT,
        kind TEXT NOT NULL,
        title TEXT NOT NULL,
        detail TEXT,
        meta_json JSONB,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_activities_user
        ON activities(user_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS user_settings (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        settings_json JSONB NOT NULL DEFAULT '{}',
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS api_keys (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        key_hash TEXT NOT NULL,
        key_prefix TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        last_used_at TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_api_keys_user
        ON api_keys(user_id);

      CREATE INDEX IF NOT EXISTS idx_api_keys_hash
        ON api_keys(key_hash);

      CREATE TABLE IF NOT EXISTS team_members (
        id TEXT PRIMARY KEY,
        workspace_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        email TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'Member',
        status TEXT NOT NULL DEFAULT 'pending',
        invited_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_team_members_workspace
        ON team_members(workspace_user_id);

      CREATE TABLE IF NOT EXISTS integrations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        name TEXT NOT NULL,
        webhook_url TEXT NOT NULL,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        notify_critical BOOLEAN NOT NULL DEFAULT TRUE,
        notify_high BOOLEAN NOT NULL DEFAULT TRUE,
        notify_medium BOOLEAN NOT NULL DEFAULT FALSE,
        frequency TEXT NOT NULL DEFAULT 'instant',
        last_digest_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_integrations_user
        ON integrations(user_id);

      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        href TEXT,
        tone TEXT NOT NULL DEFAULT 'info',
        read BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_notifications_user
        ON notifications(user_id, created_at DESC);
    `);

    await client.query(`
      ALTER TABLE projects
        ADD COLUMN IF NOT EXISTS dependencies_json JSONB NOT NULL DEFAULT '[]'::jsonb;

      UPDATE projects
      SET dependencies_json = latest_scan_json->'dependencies'
      WHERE dependencies_json = '[]'::jsonb
        AND latest_scan_json ? 'dependencies';

      UPDATE activities a
      SET project_id = NULL
      WHERE project_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = a.project_id);

      DELETE FROM team_members tm
      USING (
        SELECT ctid,
          ROW_NUMBER() OVER (
            PARTITION BY workspace_user_id, LOWER(email)
            ORDER BY invited_at DESC, id DESC
          ) AS rn
        FROM team_members
      ) duplicates
      WHERE tm.ctid = duplicates.ctid AND duplicates.rn > 1;

      CREATE UNIQUE INDEX IF NOT EXISTS idx_team_members_workspace_email_unique
        ON team_members(workspace_user_id, LOWER(email));
    `);

    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'activities_project_id_fkey') THEN
          ALTER TABLE activities
            ADD CONSTRAINT activities_project_id_fkey
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL NOT VALID;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'users_plan_check') THEN
          ALTER TABLE users
            ADD CONSTRAINT users_plan_check
            CHECK (plan IN ('free', 'pro', 'team', 'enterprise')) NOT VALID;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'email_tokens_type_check') THEN
          ALTER TABLE email_tokens
            ADD CONSTRAINT email_tokens_type_check
            CHECK (type IN ('verify', 'reset')) NOT VALID;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'team_members_role_check') THEN
          ALTER TABLE team_members
            ADD CONSTRAINT team_members_role_check
            CHECK (role IN ('Member', 'Admin')) NOT VALID;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'team_members_status_check') THEN
          ALTER TABLE team_members
            ADD CONSTRAINT team_members_status_check
            CHECK (status IN ('pending', 'active')) NOT VALID;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'integrations_type_check') THEN
          ALTER TABLE integrations
            ADD CONSTRAINT integrations_type_check
            CHECK (type IN ('slack', 'discord', 'email', 'webhook')) NOT VALID;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'integrations_frequency_check') THEN
          ALTER TABLE integrations
            ADD CONSTRAINT integrations_frequency_check
            CHECK (frequency IN ('instant', 'daily', 'weekly', 'monthly')) NOT VALID;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notifications_tone_check') THEN
          ALTER TABLE notifications
            ADD CONSTRAINT notifications_tone_check
            CHECK (tone IN ('info', 'warn', 'critical')) NOT VALID;
        END IF;
      END $$;
    `);


    console.log("[migrate] All tables created/verified");
  } finally {
    client.release();
  }
}
