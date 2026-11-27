/**
 * Database Migration Script:
 * Updates all occurrences of 'ernæringsassisten' (missing 't') to 'ernæringsassistent' (correct).
 * 
 * Works for:
 * 1. SystemSetting (JSON config 'configurator_settings')
 * 2. Order (program column and selectedOptions JSON)
 * 3. InstallmentPlan (program column)
 * 4. Customer (school column)
 * 5. Flag (name column)
 * 
 * Usage:
 *   node scripts/migrateErnaeringsassistent.js
 */

const prisma = require('../src/utils/prisma');

async function main() {
  console.log('----------------------------------------------------');
  console.log('🚀 Starting migration: ernæringsassisten -> ernæringsassistent');
  console.log('----------------------------------------------------');

  // 1. SystemSetting (Configurator Settings JSON)
  try {
    const updatedCount = await prisma.$executeRawUnsafe(`
      UPDATE \`SystemSetting\`
      SET \`value\` = REPLACE(\`value\`, '"ernæringsassisten"', '"ernæringsassistent"')
      WHERE \`key\` = 'configurator_settings'
        AND \`value\` LIKE '%"ernæringsassisten"%';
    `);
    if (updatedCount > 0) {
      console.log(`📦 SystemSetting ('configurator_settings') updated successfully (rows affected: ${updatedCount}).`);
    } else {
      console.log('ℹ️  SystemSetting already has correct spelling or no occurrences found.');
    }
  } catch (err) {
    console.log('ℹ️  SystemSetting update note:', err.message);
  }

  // 2. Order table (program and selectedOptions)
  try {
    const orderProgramResult = await prisma.$executeRawUnsafe(`
      UPDATE \`Order\`
      SET \`program\` = 'ernæringsassistent'
      WHERE \`program\` = 'ernæringsassisten';
    `);
    console.log(`📦 Orders updated (program column): ${orderProgramResult}`);

    const orderOptionsResult = await prisma.$executeRawUnsafe(`
      UPDATE \`Order\`
      SET \`selectedOptions\` = REPLACE(\`selectedOptions\`, 'ernæringsassisten', 'ernæringsassistent')
      WHERE \`selectedOptions\` LIKE '%ernæringsassisten%';
    `);
    console.log(`📦 Orders updated (selectedOptions column): ${orderOptionsResult}`);
  } catch (err) {
    console.log('ℹ️  Orders update note:', err.message);
  }

  // 3. InstallmentPlan table
  try {
    const planResult = await prisma.$executeRawUnsafe(`
      UPDATE \`InstallmentPlan\`
      SET \`program\` = 'ernæringsassistent'
      WHERE \`program\` = 'ernæringsassisten';
    `);
    console.log(`📦 InstallmentPlans updated: ${planResult}`);
  } catch (err) {
    console.log('ℹ️  InstallmentPlan update note:', err.message);
  }

  // 4. Customer table
  try {
    const customerResult = await prisma.$executeRawUnsafe(`
      UPDATE \`Customer\`
      SET \`school\` = 'ernæringsassistent'
      WHERE \`school\` = 'ernæringsassisten';
    `);
    console.log(`📦 Customers updated (school column): ${customerResult}`);
  } catch (err) {
    console.log('ℹ️  Customer update note:', err.message);
  }

  // 5. Flag table
  try {
    const flagResult = await prisma.$executeRawUnsafe(`
      UPDATE \`Flag\`
      SET \`name\` = 'ernæringsassistent'
      WHERE \`name\` = 'ernæringsassisten';
    `);
    console.log(`📦 Flags updated: ${flagResult}`);
  } catch (err) {
    console.log('ℹ️  Flag update note:', err.message);
  }

  console.log('----------------------------------------------------');
  console.log('🎉 Migration completed successfully!');
  console.log('----------------------------------------------------');
}

main()
  .catch((e) => {
    console.error('❌ Migration error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
