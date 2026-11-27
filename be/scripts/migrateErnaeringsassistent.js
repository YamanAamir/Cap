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
  const setting = await prisma.systemSetting.findUnique({
    where: { key: 'configurator_settings' }
  });

  if (setting && setting.value) {
    const raw = setting.value;
    const matchesWithoutT = (raw.match(/ernæringsassisten(?!t)/g) || []).length;
    if (matchesWithoutT > 0) {
      console.log(`📦 Found ${matchesWithoutT} occurrences in SystemSetting ('configurator_settings'). Updating...`);
      // Replace only "ernæringsassisten" that does not already have a trailing "t"
      const updatedValue = raw.replace(/ernæringsassisten(?!t)/g, 'ernæringsassistent');
      
      await prisma.systemSetting.update({
        where: { key: 'configurator_settings' },
        data: { value: updatedValue }
      });
      console.log('✅ SystemSetting updated successfully.');
    } else {
      console.log('ℹ️  SystemSetting already has correct spelling.');
    }
  } else {
    console.log('ℹ️  No configurator_settings record found in SystemSetting.');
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
