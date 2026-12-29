-- AlterTable
ALTER TABLE `countries` ADD COLUMN `description` TEXT NULL,
    ADD COLUMN `flag` VARCHAR(60) NULL,
    ADD COLUMN `image` VARCHAR(60) NULL,
    ADD COLUMN `legalization_type` ENUM('APOSTILLE', 'ATTESTATION', 'LEGALIZATION') NULL,
    ADD COLUMN `requirements` TEXT NULL,
    ADD COLUMN `seo_description` VARCHAR(320) NULL,
    ADD COLUMN `seo_title` VARCHAR(120) NULL,
    ADD COLUMN `slug` VARCHAR(140) NULL;

-- AlterTable
ALTER TABLE `states` ADD COLUMN `description` TEXT NULL,
    ADD COLUMN `image` VARCHAR(60) NULL,
    ADD COLUMN `seo_description` VARCHAR(320) NULL,
    ADD COLUMN `seo_title` VARCHAR(120) NULL,
    ADD COLUMN `slug` VARCHAR(140) NULL;

-- AlterTable
ALTER TABLE `cities` ADD COLUMN `description` TEXT NULL,
    ADD COLUMN `image` VARCHAR(60) NULL,
    ADD COLUMN `seo_description` VARCHAR(320) NULL,
    ADD COLUMN `seo_title` VARCHAR(120) NULL,
    ADD COLUMN `slug` VARCHAR(140) NULL;

-- AlterTable
ALTER TABLE `legalization_service_mappings` ADD COLUMN `city_id` CHAR(36) NULL,
    ADD COLUMN `is_published` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `origin_country_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `legalization_prices` ADD COLUMN `origin_country_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `legalization_processing_times` ADD COLUMN `origin_country_id` CHAR(36) NULL,
    ADD COLUMN `state_id` CHAR(36) NULL,
    MODIFY `scope_key` VARCHAR(120) NOT NULL;

-- AlterTable
ALTER TABLE `legalization_page_sections` ADD COLUMN `country_id` CHAR(36) NULL,
    ADD COLUMN `origin_country_id` CHAR(36) NULL,
    ADD COLUMN `state_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `legalization_faqs` ADD COLUMN `country_id` CHAR(36) NULL,
    ADD COLUMN `origin_country_id` CHAR(36) NULL,
    ADD COLUMN `state_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `legalization_reviews` ADD COLUMN `country_id` CHAR(36) NULL,
    ADD COLUMN `origin_country_id` CHAR(36) NULL,
    ADD COLUMN `state_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `legalization_seo` ADD COLUMN `country_id` CHAR(36) NULL,
    ADD COLUMN `origin_country_id` CHAR(36) NULL,
    ADD COLUMN `state_id` CHAR(36) NULL,
    MODIFY `page_key` VARCHAR(120) NOT NULL;

-- AlterTable
ALTER TABLE `legalization_fields` ADD COLUMN `country_id` CHAR(36) NULL,
    ADD COLUMN `origin_country_id` CHAR(36) NULL,
    ADD COLUMN `state_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `legalization_enquiries` ADD COLUMN `origin_country_id` CHAR(36) NULL,
    ADD COLUMN `state_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `legalization_applications` ADD COLUMN `delivery_address` VARCHAR(500) NULL,
    ADD COLUMN `delivery_country_id` CHAR(36) NULL,
    ADD COLUMN `delivery_state_id` CHAR(36) NULL,
    ADD COLUMN `origin_country_id` CHAR(36) NULL;

-- CreateTable
CREATE TABLE `legalization_heroes` (
    `id` CHAR(36) NOT NULL,
    `service_id` CHAR(36) NOT NULL,
    `country_id` CHAR(36) NULL,
    `origin_country_id` CHAR(36) NULL,
    `state_id` CHAR(36) NULL,
    `scope_key` VARCHAR(120) NOT NULL,
    `title` VARCHAR(200) NULL,
    `summary` VARCHAR(300) NULL,
    `description` TEXT NULL,
    `image` VARCHAR(60) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_heroes_service_id_scope_key_key`(`service_id`, `scope_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_documents` (
    `id` CHAR(36) NOT NULL,
    `service_id` CHAR(36) NOT NULL,
    `country_id` CHAR(36) NULL,
    `origin_country_id` CHAR(36) NULL,
    `state_id` CHAR(36) NULL,
    `name` VARCHAR(200) NOT NULL,
    `description` VARCHAR(1000) NULL,
    `is_required` BOOLEAN NOT NULL DEFAULT true,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `legalization_documents_service_id_is_active_sort_order_idx`(`service_id`, `is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_ServiceOriginCountries` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_ServiceOriginCountries_AB_unique`(`A`, `B`),
    INDEX `_ServiceOriginCountries_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Existing rows
-- "Åland Islands" becomes "aland-islands". Leading and trailing hyphens are removed.
UPDATE `countries` SET `slug` = TRIM(BOTH '-' FROM REGEXP_REPLACE(
    REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(`name`),
      'ü', 'u'),
      'å', 'a'), 'ã', 'a'), 'á', 'a'), 'ç', 'c'), 'é', 'e'), 'è', 'e'), 'í', 'i'), 'ô', 'o'), 'ó', 'o'), 'ú', 'u'),
    '[^a-z0-9]+', '-'));
-- Names without Latin letters, and names that give the same address, need something unique.
UPDATE `countries` SET `slug` = CONCAT('place-', `id`) WHERE `slug` = '';
UPDATE `countries` AS `later`
JOIN (SELECT `slug`, MIN(`id`) AS `first_id` FROM `countries` GROUP BY `slug`) AS `first` ON `first`.`slug` = `later`.`slug`
SET `later`.`slug` = CONCAT(LEFT(`later`.`slug`, 100), '-', `later`.`id`)
WHERE `later`.`id` <> `first`.`first_id`;
ALTER TABLE `countries` MODIFY `slug` VARCHAR(140) NOT NULL;

-- "Åland Islands" becomes "aland-islands". Leading and trailing hyphens are removed.
UPDATE `states` SET `slug` = TRIM(BOTH '-' FROM REGEXP_REPLACE(
    REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(`name`),
      'ü', 'u'),
      'å', 'a'), 'ã', 'a'), 'á', 'a'), 'ç', 'c'), 'é', 'e'), 'è', 'e'), 'í', 'i'), 'ô', 'o'), 'ó', 'o'), 'ú', 'u'),
    '[^a-z0-9]+', '-'));
-- Names without Latin letters, and names that give the same address, need something unique.
UPDATE `states` SET `slug` = CONCAT('place-', `id`) WHERE `slug` = '';
UPDATE `states` AS `later`
JOIN (SELECT `slug`, MIN(`id`) AS `first_id` FROM `states` GROUP BY `slug`) AS `first` ON `first`.`slug` = `later`.`slug`
SET `later`.`slug` = CONCAT(LEFT(`later`.`slug`, 100), '-', `later`.`id`)
WHERE `later`.`id` <> `first`.`first_id`;
ALTER TABLE `states` MODIFY `slug` VARCHAR(140) NOT NULL;

-- "Åland Islands" becomes "aland-islands". Leading and trailing hyphens are removed.
UPDATE `cities` SET `slug` = TRIM(BOTH '-' FROM REGEXP_REPLACE(
    REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(`name`),
      'ü', 'u'),
      'å', 'a'), 'ã', 'a'), 'á', 'a'), 'ç', 'c'), 'é', 'e'), 'è', 'e'), 'í', 'i'), 'ô', 'o'), 'ó', 'o'), 'ú', 'u'),
    '[^a-z0-9]+', '-'));
-- Names without Latin letters, and names that give the same address, need something unique.
UPDATE `cities` SET `slug` = CONCAT('place-', `id`) WHERE `slug` = '';
UPDATE `cities` AS `later`
JOIN (SELECT `slug`, MIN(`id`) AS `first_id` FROM `cities` GROUP BY `slug`) AS `first` ON `first`.`slug` = `later`.`slug`
SET `later`.`slug` = CONCAT(LEFT(`later`.`slug`, 100), '-', `later`.`id`)
WHERE `later`.`id` <> `first`.`first_id`;
ALTER TABLE `cities` MODIFY `slug` VARCHAR(140) NOT NULL;

-- A state is now always stored together with its country.
UPDATE `legalization_service_mappings` JOIN `states` ON `states`.`id` = `legalization_service_mappings`.`state_id` SET `legalization_service_mappings`.`origin_country_id` = `states`.`country_id`;
UPDATE `legalization_prices` JOIN `states` ON `states`.`id` = `legalization_prices`.`state_id` SET `legalization_prices`.`origin_country_id` = `states`.`country_id`;
UPDATE `legalization_applications` JOIN `states` ON `states`.`id` = `legalization_applications`.`state_id` SET `legalization_applications`.`origin_country_id` = `states`.`country_id`;

-- Processing times can now also be limited to an issuing place.
UPDATE `legalization_processing_times` SET `scope_key` = CONCAT(`scope_key`, ':-');

-- What was in use stays in use.
UPDATE `legalization_service_mappings` SET `is_published` = `is_active`;

-- CreateIndex
CREATE UNIQUE INDEX `countries_slug_key` ON `countries`(`slug`);

-- CreateIndex
CREATE UNIQUE INDEX `states_slug_key` ON `states`(`slug`);

-- CreateIndex
CREATE UNIQUE INDEX `cities_slug_key` ON `cities`(`slug`);

-- AddForeignKey
ALTER TABLE `legalization_service_mappings` ADD CONSTRAINT `legalization_service_mappings_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_service_mappings` ADD CONSTRAINT `legalization_service_mappings_city_id_fkey` FOREIGN KEY (`city_id`) REFERENCES `cities`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_prices` ADD CONSTRAINT `legalization_prices_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_processing_times` ADD CONSTRAINT `legalization_processing_times_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_processing_times` ADD CONSTRAINT `legalization_processing_times_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_heroes` ADD CONSTRAINT `legalization_heroes_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_heroes` ADD CONSTRAINT `legalization_heroes_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_heroes` ADD CONSTRAINT `legalization_heroes_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_heroes` ADD CONSTRAINT `legalization_heroes_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_documents` ADD CONSTRAINT `legalization_documents_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_documents` ADD CONSTRAINT `legalization_documents_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_documents` ADD CONSTRAINT `legalization_documents_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_documents` ADD CONSTRAINT `legalization_documents_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_page_sections` ADD CONSTRAINT `legalization_page_sections_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_page_sections` ADD CONSTRAINT `legalization_page_sections_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_page_sections` ADD CONSTRAINT `legalization_page_sections_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_faqs` ADD CONSTRAINT `legalization_faqs_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_faqs` ADD CONSTRAINT `legalization_faqs_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_faqs` ADD CONSTRAINT `legalization_faqs_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_reviews` ADD CONSTRAINT `legalization_reviews_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_reviews` ADD CONSTRAINT `legalization_reviews_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_reviews` ADD CONSTRAINT `legalization_reviews_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_seo` ADD CONSTRAINT `legalization_seo_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_seo` ADD CONSTRAINT `legalization_seo_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_seo` ADD CONSTRAINT `legalization_seo_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_fields` ADD CONSTRAINT `legalization_fields_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_fields` ADD CONSTRAINT `legalization_fields_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_fields` ADD CONSTRAINT `legalization_fields_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_enquiries` ADD CONSTRAINT `legalization_enquiries_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_enquiries` ADD CONSTRAINT `legalization_enquiries_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_delivery_country_id_fkey` FOREIGN KEY (`delivery_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_delivery_state_id_fkey` FOREIGN KEY (`delivery_state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_ServiceOriginCountries` ADD CONSTRAINT `_ServiceOriginCountries_A_fkey` FOREIGN KEY (`A`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_ServiceOriginCountries` ADD CONSTRAINT `_ServiceOriginCountries_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

