import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { databaseConfig } from '../src/config/database.js';
import {
  runAdminAuthorizationMigration,
  runAdminPermissionsMigration,
  runModuleCatalogMigration,
  runCustomRolesMigration,
  runRoleBuilderMigration,
  runContentManagementMigration,
  runWebsiteConfigurationMigration,
  runWebsiteConfigurationDraftsMigration,
  runYouTubeVideoCatalogMigration,
  runAdminActivityReportsMigration
} from './migrate-admin-authorization.js';

const SCHEMA_FILE = new URL('../../database/schema.sql', import.meta.url);

async function main() {
  const { database, ...serverOnlyConfig } = databaseConfig;
  const escapedDbName = database.replace(/`/g, '``');

  const setupConnection = await mysql.createConnection({
    ...serverOnlyConfig,
    multipleStatements: true
  });

  try {
    await setupConnection.query(
      `CREATE DATABASE IF NOT EXISTS \`${escapedDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`
    );
    await setupConnection.query(`USE \`${escapedDbName}\``);

    const schemaSql = await readFile(SCHEMA_FILE, 'utf8');
    await setupConnection.query(schemaSql);
    console.info(`Ensured database "${database}" and applied base schema.`);
  } finally {
    await setupConnection.end();
  }

  const migrationConnection = await mysql.createConnection(databaseConfig);
  try {
    const results = [
      await runAdminAuthorizationMigration(migrationConnection),
      await runAdminPermissionsMigration(migrationConnection),
      await runModuleCatalogMigration(migrationConnection),
      await runCustomRolesMigration(migrationConnection),
      await runRoleBuilderMigration(migrationConnection),
      await runContentManagementMigration(migrationConnection),
      await runWebsiteConfigurationMigration(migrationConnection),
      await runWebsiteConfigurationDraftsMigration(migrationConnection),
      await runYouTubeVideoCatalogMigration(migrationConnection),
      await runAdminActivityReportsMigration(migrationConnection)
    ];

    for (const result of results) {
      console.info(
        result.applied
          ? `Applied database migration ${result.migrationId}.`
          : `Database migration ${result.migrationId} is already applied.`
      );
    }
  } finally {
    await migrationConnection.end();
  }
}

main().catch((error) => {
  console.error(`Failed to initialize local MySQL database: ${error.message}`);
  process.exitCode = 1;
});
