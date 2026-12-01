import path from 'path';
import fs from 'fs';
import { pool } from './db';

export const STORAGE_DIR = path.resolve(__dirname, '../storage/reports');

export async function initCompletedReportsDatabase() {
  // Ensure storage folder exists
  if (!fs.existsSync(STORAGE_DIR)) {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }

  // 1. Create table generated_reports
  await pool.query(`
    CREATE TABLE IF NOT EXISTS generated_reports (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      report_id UUID REFERENCES reports(id) ON DELETE SET NULL,
      report_name VARCHAR(255) NOT NULL,
      category_name VARCHAR(100) NOT NULL,
      file_name VARCHAR(255) NOT NULL,
      file_path VARCHAR(500),
      file_format VARCHAR(20) NOT NULL,
      file_size_bytes BIGINT DEFAULT 0,
      status VARCHAR(50) NOT NULL,
      requested_by VARCHAR(255) NOT NULL,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      started_at TIMESTAMPTZ,
      completed_at TIMESTAMPTZ,
      applied_filters JSONB DEFAULT '{}'::jsonb,
      error_message TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_gen_reports_status ON generated_reports(status);
    CREATE INDEX IF NOT EXISTS idx_gen_reports_requested_at ON generated_reports(requested_at DESC);
    CREATE INDEX IF NOT EXISTS idx_gen_reports_user_id ON generated_reports(user_id);
    CREATE INDEX IF NOT EXISTS idx_gen_reports_report_id ON generated_reports(report_id);

    ALTER TABLE generated_reports ADD COLUMN IF NOT EXISTS description TEXT;
    ALTER TABLE generated_reports ADD COLUMN IF NOT EXISTS route VARCHAR(255);
    ALTER TABLE generated_reports ADD COLUMN IF NOT EXISTS file_data BYTEA;
  `);

  // Generated reports are created only by agency users through the application.

}

if (require.main === module) {
  initCompletedReportsDatabase().then(() => {
    console.log('Done');
    process.exit(0);
  }).catch(err => {
    console.error('Seed completed reports error:', err);
    process.exit(1);
  });
}
