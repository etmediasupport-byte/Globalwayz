-- Every option gets a fixed value, a description, an extra charge and limits.
ALTER TABLE `legalization_options`
    ADD COLUMN `value` VARCHAR(60) NULL,
    ADD COLUMN `description` VARCHAR(500) NULL,
    ADD COLUMN `extra_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `extra_fee_per` ENUM('DOCUMENT', 'APPLICATION') NOT NULL DEFAULT 'APPLICATION',
    ADD COLUMN `currency` CHAR(3) NOT NULL DEFAULT 'INR';
ALTER TABLE `legalization_visa_categories`
    ADD COLUMN `value` VARCHAR(60) NULL,
    ADD COLUMN `extra_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `extra_fee_per` ENUM('DOCUMENT', 'APPLICATION') NOT NULL DEFAULT 'APPLICATION',
    ADD COLUMN `currency` CHAR(3) NOT NULL DEFAULT 'INR';
ALTER TABLE `legalization_processing_options` ADD COLUMN `value` VARCHAR(60) NULL;
ALTER TABLE `legalization_option_lists`
    ADD COLUMN `key` VARCHAR(40) NULL,
    ADD COLUMN `description` VARCHAR(300) NULL,
    ADD COLUMN `sort_order` INTEGER NOT NULL DEFAULT 0;

-- The lists that come with the website. A list that already has the name is used.
UPDATE `legalization_option_lists` SET `key` = 'APPLICATION_PURPOSE', `sort_order` = 1 WHERE `name` = 'Application purposes';
INSERT INTO `legalization_option_lists` (`id`, `key`, `name`, `description`, `sort_order`, `updated_at`)
    SELECT UUID(), 'APPLICATION_PURPOSE', 'Application purposes', 'Why the customer needs the document.', 1, CURRENT_TIMESTAMP(3) FROM DUAL
    WHERE NOT EXISTS (SELECT 1 FROM `legalization_option_lists` WHERE `key` = 'APPLICATION_PURPOSE');
UPDATE `legalization_option_lists` SET `key` = 'DOCUMENT_TYPE', `sort_order` = 2 WHERE `name` = 'Document types';
INSERT INTO `legalization_option_lists` (`id`, `key`, `name`, `description`, `sort_order`, `updated_at`)
    SELECT UUID(), 'DOCUMENT_TYPE', 'Document types', 'What kind of document it is.', 2, CURRENT_TIMESTAMP(3) FROM DUAL
    WHERE NOT EXISTS (SELECT 1 FROM `legalization_option_lists` WHERE `key` = 'DOCUMENT_TYPE');
UPDATE `legalization_option_lists` SET `key` = 'TRANSLATION_REQUIREMENT', `sort_order` = 3 WHERE `name` = 'Translation requirements';
INSERT INTO `legalization_option_lists` (`id`, `key`, `name`, `description`, `sort_order`, `updated_at`)
    SELECT UUID(), 'TRANSLATION_REQUIREMENT', 'Translation requirements', 'Whether and how the document must be translated.', 3, CURRENT_TIMESTAMP(3) FROM DUAL
    WHERE NOT EXISTS (SELECT 1 FROM `legalization_option_lists` WHERE `key` = 'TRANSLATION_REQUIREMENT');
UPDATE `legalization_option_lists` SET `key` = 'DELIVERY_METHOD', `sort_order` = 4 WHERE `name` = 'Delivery methods';
INSERT INTO `legalization_option_lists` (`id`, `key`, `name`, `description`, `sort_order`, `updated_at`)
    SELECT UUID(), 'DELIVERY_METHOD', 'Delivery methods', 'How the finished document reaches the customer.', 4, CURRENT_TIMESTAMP(3) FROM DUAL
    WHERE NOT EXISTS (SELECT 1 FROM `legalization_option_lists` WHERE `key` = 'DELIVERY_METHOD');
UPDATE `legalization_option_lists` SET `key` = 'TRANSLATION_LANGUAGE', `sort_order` = 5 WHERE `name` = 'Translation languages';
INSERT INTO `legalization_option_lists` (`id`, `key`, `name`, `description`, `sort_order`, `updated_at`)
    SELECT UUID(), 'TRANSLATION_LANGUAGE', 'Translation languages', 'The languages to choose from under Translation options.', 5, CURRENT_TIMESTAMP(3) FROM DUAL
    WHERE NOT EXISTS (SELECT 1 FROM `legalization_option_lists` WHERE `key` = 'TRANSLATION_LANGUAGE');
UPDATE `legalization_option_lists` SET `sort_order` = 100 WHERE `key` IS NULL;
CREATE UNIQUE INDEX `legalization_option_lists_key_key` ON `legalization_option_lists`(`key`);

-- A question for each of them. Forms leave it out until the list has options.
INSERT INTO `legalization_fields` (`id`, `type`, `label`, `option_list_id`, `is_in_calculator`, `sort_order`, `updated_at`)
    SELECT UUID(), 'SELECT', 'Purpose of the application', list.`id`, true, 1, CURRENT_TIMESTAMP(3) FROM `legalization_option_lists` AS list
    WHERE list.`key` = 'APPLICATION_PURPOSE'
        AND NOT EXISTS (SELECT 1 FROM `legalization_fields` WHERE `option_list_id` = list.`id`);
INSERT INTO `legalization_fields` (`id`, `type`, `label`, `option_list_id`, `is_in_calculator`, `sort_order`, `updated_at`)
    SELECT UUID(), 'SELECT', 'Document type', list.`id`, true, 2, CURRENT_TIMESTAMP(3) FROM `legalization_option_lists` AS list
    WHERE list.`key` = 'DOCUMENT_TYPE'
        AND NOT EXISTS (SELECT 1 FROM `legalization_fields` WHERE `option_list_id` = list.`id`);
INSERT INTO `legalization_fields` (`id`, `type`, `label`, `option_list_id`, `is_in_calculator`, `sort_order`, `updated_at`)
    SELECT UUID(), 'SELECT', 'Translation requirement', list.`id`, true, 3, CURRENT_TIMESTAMP(3) FROM `legalization_option_lists` AS list
    WHERE list.`key` = 'TRANSLATION_REQUIREMENT'
        AND NOT EXISTS (SELECT 1 FROM `legalization_fields` WHERE `option_list_id` = list.`id`);
INSERT INTO `legalization_fields` (`id`, `type`, `label`, `option_list_id`, `is_in_calculator`, `sort_order`, `updated_at`)
    SELECT UUID(), 'SELECT', 'Delivery method', list.`id`, true, 4, CURRENT_TIMESTAMP(3) FROM `legalization_option_lists` AS list
    WHERE list.`key` = 'DELIVERY_METHOD'
        AND NOT EXISTS (SELECT 1 FROM `legalization_fields` WHERE `option_list_id` = list.`id`);

-- The languages become options.
INSERT INTO `legalization_options` (`id`, `option_list_id`, `label`, `updated_at`)
    SELECT UUID(), list.`id`, language.`name`, CURRENT_TIMESTAMP(3)
    FROM `legalization_option_lists` AS list
    JOIN (
        SELECT MIN(`name`) AS `name` FROM (
            SELECT `source_language` AS `name` FROM `legalization_translation_options`
            UNION ALL SELECT `target_language` FROM `legalization_translation_options`
        ) AS used GROUP BY `name`
    ) AS language
    WHERE list.`key` = 'TRANSLATION_LANGUAGE'
        AND NOT EXISTS (
            SELECT 1 FROM `legalization_options` AS existing
            WHERE existing.`option_list_id` = list.`id` AND existing.`label` = language.`name`
        );
ALTER TABLE `legalization_translation_options`
    ADD COLUMN `value` VARCHAR(60) NULL,
    ADD COLUMN `description` VARCHAR(500) NULL,
    ADD COLUMN `source_language_id` CHAR(36) NULL,
    ADD COLUMN `target_language_id` CHAR(36) NULL;
UPDATE `legalization_translation_options` AS translation
    JOIN `legalization_option_lists` AS list ON list.`key` = 'TRANSLATION_LANGUAGE'
    JOIN `legalization_options` AS source
        ON source.`option_list_id` = list.`id` AND source.`label` = translation.`source_language`
    JOIN `legalization_options` AS target
        ON target.`option_list_id` = list.`id` AND target.`label` = translation.`target_language`
    SET translation.`source_language_id` = source.`id`, translation.`target_language_id` = target.`id`;

-- Fixed values from the names, unique within a list.
UPDATE `legalization_options` SET `value` = LEFT(TRIM(BOTH '-' FROM LOWER(REGEXP_REPLACE(`label`, '[^A-Za-z0-9]+', '-'))), 50);
UPDATE `legalization_options` SET `value` = CONCAT('option-', LEFT(`id`, 8)) WHERE `value` = '';
UPDATE `legalization_options` AS item
    JOIN (SELECT `option_list_id`, `value`, MIN(`id`) AS first_id FROM `legalization_options` GROUP BY `option_list_id`, `value` HAVING COUNT(*) > 1) AS same
        ON same.`value` = item.`value` AND same.`option_list_id` = item.`option_list_id` AND same.first_id <> item.`id`
    SET item.`value` = CONCAT(item.`value`, '-', LEFT(item.`id`, 8));
ALTER TABLE `legalization_options` MODIFY `value` VARCHAR(60) NOT NULL;
UPDATE `legalization_visa_categories` SET `value` = LEFT(TRIM(BOTH '-' FROM LOWER(REGEXP_REPLACE(`name`, '[^A-Za-z0-9]+', '-'))), 50);
UPDATE `legalization_visa_categories` SET `value` = CONCAT('option-', LEFT(`id`, 8)) WHERE `value` = '';
UPDATE `legalization_visa_categories` AS item
    JOIN (SELECT `value`, MIN(`id`) AS first_id FROM `legalization_visa_categories` GROUP BY `value` HAVING COUNT(*) > 1) AS same
        ON same.`value` = item.`value` AND same.first_id <> item.`id`
    SET item.`value` = CONCAT(item.`value`, '-', LEFT(item.`id`, 8));
ALTER TABLE `legalization_visa_categories` MODIFY `value` VARCHAR(60) NOT NULL;
UPDATE `legalization_processing_options` SET `value` = LEFT(TRIM(BOTH '-' FROM LOWER(REGEXP_REPLACE(`name`, '[^A-Za-z0-9]+', '-'))), 50);
UPDATE `legalization_processing_options` SET `value` = CONCAT('option-', LEFT(`id`, 8)) WHERE `value` = '';
UPDATE `legalization_processing_options` AS item
    JOIN (SELECT `value`, MIN(`id`) AS first_id FROM `legalization_processing_options` GROUP BY `value` HAVING COUNT(*) > 1) AS same
        ON same.`value` = item.`value` AND same.first_id <> item.`id`
    SET item.`value` = CONCAT(item.`value`, '-', LEFT(item.`id`, 8));
ALTER TABLE `legalization_processing_options` MODIFY `value` VARCHAR(60) NOT NULL;
UPDATE `legalization_translation_options` SET `value` = LEFT(TRIM(BOTH '-' FROM LOWER(REGEXP_REPLACE(CONCAT(`source_language`, ' to ', `target_language`), '[^A-Za-z0-9]+', '-'))), 50);
UPDATE `legalization_translation_options` SET `value` = CONCAT('option-', LEFT(`id`, 8)) WHERE `value` = '';
UPDATE `legalization_translation_options` AS item
    JOIN (SELECT `value`, MIN(`id`) AS first_id FROM `legalization_translation_options` GROUP BY `value` HAVING COUNT(*) > 1) AS same
        ON same.`value` = item.`value` AND same.first_id <> item.`id`
    SET item.`value` = CONCAT(item.`value`, '-', LEFT(item.`id`, 8));
ALTER TABLE `legalization_translation_options` MODIFY `value` VARCHAR(60) NOT NULL;

-- Applications and enquiries keep the names that were chosen.
ALTER TABLE `legalization_applications` ADD COLUMN `labels` JSON NULL;
UPDATE `legalization_applications` AS item
    LEFT JOIN `legalization_visa_categories` AS visa ON visa.`id` = item.`visa_category_id`
    LEFT JOIN `legalization_processing_options` AS speed ON speed.`id` = item.`processing_option_id`
    LEFT JOIN `legalization_translation_options` AS translation ON translation.`id` = item.`translation_option_id`
    SET item.`labels` = JSON_OBJECT(
        'visaCategory', visa.`name`,
        'processingOption', speed.`name`,
        'translationOption', CONCAT(translation.`source_language`, ' to ', translation.`target_language`)
    );
ALTER TABLE `legalization_enquiries` ADD COLUMN `labels` JSON NULL;
UPDATE `legalization_enquiries` AS item
    LEFT JOIN `legalization_visa_categories` AS visa ON visa.`id` = item.`visa_category_id`
    LEFT JOIN `legalization_processing_options` AS speed ON speed.`id` = item.`processing_option_id`
    LEFT JOIN `legalization_translation_options` AS translation ON translation.`id` = item.`translation_option_id`
    SET item.`labels` = JSON_OBJECT(
        'visaCategory', visa.`name`,
        'processingOption', speed.`name`,
        'translationOption', CONCAT(translation.`source_language`, ' to ', translation.`target_language`)
    );

ALTER TABLE `legalization_translation_options`
    DROP INDEX `legalization_translation_options_source_language_target_lang_key`,
    DROP COLUMN `source_language`,
    DROP COLUMN `target_language`,
    MODIFY `source_language_id` CHAR(36) NOT NULL,
    MODIFY `target_language_id` CHAR(36) NOT NULL;

-- Where options are offered, and which options they depend on. An empty list means everywhere.
-- CreateTable
CREATE TABLE `_CountryToLegalizationOption` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_CountryToLegalizationOption_AB_unique`(`A`, `B`),
    INDEX `_CountryToLegalizationOption_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_CountryToLegalizationVisaCategory` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_CountryToLegalizationVisaCategory_AB_unique`(`A`, `B`),
    INDEX `_CountryToLegalizationVisaCategory_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_CountryToLegalizationProcessingOption` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_CountryToLegalizationProcessingOption_AB_unique`(`A`, `B`),
    INDEX `_CountryToLegalizationProcessingOption_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_CountryToLegalizationTranslationOption` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_CountryToLegalizationTranslationOption_AB_unique`(`A`, `B`),
    INDEX `_CountryToLegalizationTranslationOption_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_LegalizationServiceToLegalizationVisaCategory` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_LegalizationServiceToLegalizationVisaCategory_AB_unique`(`A`, `B`),
    INDEX `_LegalizationServiceToLegalizationVisaCategory_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_LegalizationServiceToLegalizationTranslationOption` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_LegalizationServiceToLegalizationTranslationOption_AB_unique`(`A`, `B`),
    INDEX `_LegalizationServiceToLegalizationTranslationOption_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_LegalizationVisaCategoryToState` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_LegalizationVisaCategoryToState_AB_unique`(`A`, `B`),
    INDEX `_LegalizationVisaCategoryToState_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_LegalizationProcessingOptionToLegalizationService` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_LegalizationProcessingOptionToLegalizationService_AB_unique`(`A`, `B`),
    INDEX `_LegalizationProcessingOptionToLegalizationService_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_LegalizationProcessingOptionToState` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_LegalizationProcessingOptionToState_AB_unique`(`A`, `B`),
    INDEX `_LegalizationProcessingOptionToState_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_LegalizationTranslationOptionToState` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_LegalizationTranslationOptionToState_AB_unique`(`A`, `B`),
    INDEX `_LegalizationTranslationOptionToState_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_LegalizationOptionToLegalizationService` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_LegalizationOptionToLegalizationService_AB_unique`(`A`, `B`),
    INDEX `_LegalizationOptionToLegalizationService_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_LegalizationOptionToState` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_LegalizationOptionToState_AB_unique`(`A`, `B`),
    INDEX `_LegalizationOptionToState_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_OptionDependencies` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_OptionDependencies_AB_unique`(`A`, `B`),
    INDEX `_OptionDependencies_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `legalization_options_option_list_id_value_key` ON `legalization_options`(`option_list_id`, `value`);

-- CreateIndex
CREATE UNIQUE INDEX `legalization_processing_options_value_key` ON `legalization_processing_options`(`value`);

-- CreateIndex
CREATE UNIQUE INDEX `legalization_translation_options_value_key` ON `legalization_translation_options`(`value`);

-- CreateIndex
CREATE UNIQUE INDEX `legalization_translation_options_source_language_id_target_l_key` ON `legalization_translation_options`(`source_language_id`, `target_language_id`);

-- CreateIndex
CREATE UNIQUE INDEX `legalization_visa_categories_value_key` ON `legalization_visa_categories`(`value`);

-- AddForeignKey
ALTER TABLE `legalization_translation_options` ADD CONSTRAINT `legalization_translation_options_source_language_id_fkey` FOREIGN KEY (`source_language_id`) REFERENCES `legalization_options`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_translation_options` ADD CONSTRAINT `legalization_translation_options_target_language_id_fkey` FOREIGN KEY (`target_language_id`) REFERENCES `legalization_options`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CountryToLegalizationOption` ADD CONSTRAINT `_CountryToLegalizationOption_A_fkey` FOREIGN KEY (`A`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CountryToLegalizationOption` ADD CONSTRAINT `_CountryToLegalizationOption_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CountryToLegalizationVisaCategory` ADD CONSTRAINT `_CountryToLegalizationVisaCategory_A_fkey` FOREIGN KEY (`A`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CountryToLegalizationVisaCategory` ADD CONSTRAINT `_CountryToLegalizationVisaCategory_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_visa_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CountryToLegalizationProcessingOption` ADD CONSTRAINT `_CountryToLegalizationProcessingOption_A_fkey` FOREIGN KEY (`A`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CountryToLegalizationProcessingOption` ADD CONSTRAINT `_CountryToLegalizationProcessingOption_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_processing_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CountryToLegalizationTranslationOption` ADD CONSTRAINT `_CountryToLegalizationTranslationOption_A_fkey` FOREIGN KEY (`A`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CountryToLegalizationTranslationOption` ADD CONSTRAINT `_CountryToLegalizationTranslationOption_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_translation_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationServiceToLegalizationVisaCategory` ADD CONSTRAINT `_LegalizationServiceToLegalizationVisaCategory_A_fkey` FOREIGN KEY (`A`) REFERENCES `legalization_services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationServiceToLegalizationVisaCategory` ADD CONSTRAINT `_LegalizationServiceToLegalizationVisaCategory_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_visa_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationServiceToLegalizationTranslationOption` ADD CONSTRAINT `_LegalizationServiceToLegalizationTranslationOption_A_fkey` FOREIGN KEY (`A`) REFERENCES `legalization_services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationServiceToLegalizationTranslationOption` ADD CONSTRAINT `_LegalizationServiceToLegalizationTranslationOption_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_translation_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationVisaCategoryToState` ADD CONSTRAINT `_LegalizationVisaCategoryToState_A_fkey` FOREIGN KEY (`A`) REFERENCES `legalization_visa_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationVisaCategoryToState` ADD CONSTRAINT `_LegalizationVisaCategoryToState_B_fkey` FOREIGN KEY (`B`) REFERENCES `states`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationProcessingOptionToLegalizationService` ADD CONSTRAINT `_LegalizationProcessingOptionToLegalizationService_A_fkey` FOREIGN KEY (`A`) REFERENCES `legalization_processing_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationProcessingOptionToLegalizationService` ADD CONSTRAINT `_LegalizationProcessingOptionToLegalizationService_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationProcessingOptionToState` ADD CONSTRAINT `_LegalizationProcessingOptionToState_A_fkey` FOREIGN KEY (`A`) REFERENCES `legalization_processing_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationProcessingOptionToState` ADD CONSTRAINT `_LegalizationProcessingOptionToState_B_fkey` FOREIGN KEY (`B`) REFERENCES `states`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationTranslationOptionToState` ADD CONSTRAINT `_LegalizationTranslationOptionToState_A_fkey` FOREIGN KEY (`A`) REFERENCES `legalization_translation_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationTranslationOptionToState` ADD CONSTRAINT `_LegalizationTranslationOptionToState_B_fkey` FOREIGN KEY (`B`) REFERENCES `states`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationOptionToLegalizationService` ADD CONSTRAINT `_LegalizationOptionToLegalizationService_A_fkey` FOREIGN KEY (`A`) REFERENCES `legalization_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationOptionToLegalizationService` ADD CONSTRAINT `_LegalizationOptionToLegalizationService_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationOptionToState` ADD CONSTRAINT `_LegalizationOptionToState_A_fkey` FOREIGN KEY (`A`) REFERENCES `legalization_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationOptionToState` ADD CONSTRAINT `_LegalizationOptionToState_B_fkey` FOREIGN KEY (`B`) REFERENCES `states`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_OptionDependencies` ADD CONSTRAINT `_OptionDependencies_A_fkey` FOREIGN KEY (`A`) REFERENCES `legalization_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_OptionDependencies` ADD CONSTRAINT `_OptionDependencies_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_options`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
