-- ==============================================================
-- SQL Migration Script: ernæringsassisten -> ernæringsassistent
-- Safe to run on MySQL / MariaDB (e.g. phpMyAdmin, MySQL Workbench)
-- ==============================================================

-- 1. Update Configurator Settings JSON in SystemSetting
UPDATE `SystemSetting`
SET `value` = REPLACE(`value`, '"ernæringsassisten"', '"ernæringsassistent"')
WHERE `key` = 'configurator_settings'
  AND `value` LIKE '%"ernæringsassisten"%';

-- 2. Update Order program column if any exist
UPDATE `Order`
SET `program` = 'ernæringsassistent'
WHERE `program` = 'ernæringsassisten';

-- 3. Update Order selectedOptions JSON if any exist
UPDATE `Order`
SET `selectedOptions` = REPLACE(`selectedOptions`, 'ernæringsassisten', 'ernæringsassistent')
WHERE `selectedOptions` LIKE '%ernæringsassisten%';

-- 4. Update InstallmentPlan program column if any exist
UPDATE `InstallmentPlan`
SET `program` = 'ernæringsassistent'
WHERE `program` = 'ernæringsassisten';

-- 5. Update Customer school column if any exist
UPDATE `Customer`
SET `school` = 'ernæringsassistent'
WHERE `school` = 'ernæringsassisten';

-- 6. Update Flag name column if any exist
UPDATE `Flag`
SET `name` = 'ernæringsassistent'
WHERE `name` = 'ernæringsassisten';
