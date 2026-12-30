-- AlterTable
ALTER TABLE `countries` ADD COLUMN `nav_label` VARCHAR(60) NULL,
    ADD COLUMN `show_in_nav` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `states` ADD COLUMN `nav_label` VARCHAR(60) NULL,
    ADD COLUMN `show_in_nav` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `legalization_categories` ADD COLUMN `icon` VARCHAR(40) NULL,
    ADD COLUMN `nav_label` VARCHAR(60) NULL,
    ADD COLUMN `show_in_nav` BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE `legalization_services` ADD COLUMN `nav_label` VARCHAR(60) NULL,
    MODIFY `show_in_nav` BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE `site_navigation` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `items` JSON NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;


-- Services that were never published had no reason to be in a menu yet. They join it when published.
UPDATE `legalization_services` SET `show_in_nav` = true WHERE `is_published` = false;

-- Countries that only issue documents, such as India, stay out of the list of destinations.
UPDATE `countries` SET `show_in_nav` = false
    WHERE EXISTS (SELECT 1 FROM `states` WHERE `states`.`country_id` = `countries`.`id`)
        AND NOT EXISTS (SELECT 1 FROM `legalization_service_mappings` AS `mapping` WHERE `mapping`.`country_id` = `countries`.`id`);
