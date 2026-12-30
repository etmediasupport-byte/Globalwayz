-- Speeds are now the same for every service. A service or place can change the time and charge.
CREATE TABLE `legalization_processing_options` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `description` VARCHAR(500) NULL,
    `days_min` INTEGER NOT NULL,
    `days_max` INTEGER NOT NULL,
    `extra_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `extra_fee_per` ENUM('DOCUMENT', 'APPLICATION') NOT NULL DEFAULT 'APPLICATION',
    `currency` CHAR(3) NOT NULL DEFAULT 'INR',
    `is_for_all_services` BOOLEAN NOT NULL DEFAULT true,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_processing_options_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Every name used so far becomes one option, offered only where it was offered before.
INSERT INTO `legalization_processing_options`
    (`id`, `name`, `days_min`, `days_max`, `extra_fee`, `is_for_all_services`, `is_active`, `archived_at`, `sort_order`, `updated_at`)
SELECT MIN(`id`), MIN(`name`), MIN(`days_min`), MAX(`days_max`), MIN(`extra_fee`), false, MAX(`is_active`),
    IF(COUNT(`archived_at`) = COUNT(*), MAX(`archived_at`), NULL), MIN(`sort_order`), CURRENT_TIMESTAMP(3)
FROM `legalization_processing_times`
GROUP BY `name`;

ALTER TABLE `legalization_processing_times` ADD COLUMN `processing_option_id` CHAR(36) NULL,
    ADD COLUMN `is_available` BOOLEAN NOT NULL DEFAULT true,
    MODIFY `days_min` INTEGER NULL,
    MODIFY `days_max` INTEGER NULL,
    MODIFY `extra_fee` DECIMAL(10, 2) NULL;
UPDATE `legalization_processing_times`
JOIN `legalization_processing_options` ON `legalization_processing_options`.`name` = `legalization_processing_times`.`name`
SET `legalization_processing_times`.`processing_option_id` = `legalization_processing_options`.`id`;

ALTER TABLE `legalization_applications` DROP FOREIGN KEY `legalization_applications_processing_time_id_fkey`;
ALTER TABLE `legalization_applications` ADD COLUMN `processing_option_id` CHAR(36) NULL,
    ADD COLUMN `document_count` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `pricing_snapshot` JSON NULL,
    ADD COLUMN `currency` CHAR(3) NULL,
    MODIFY `total` DECIMAL(16, 2) NULL;
UPDATE `legalization_applications`
JOIN `legalization_processing_times` ON `legalization_processing_times`.`id` = `legalization_applications`.`processing_time_id`
SET `legalization_applications`.`processing_option_id` = `legalization_processing_times`.`processing_option_id`;
ALTER TABLE `legalization_applications` DROP COLUMN `processing_time_id`;

-- The new index comes first, because the foreign key on the service needs one.
CREATE UNIQUE INDEX `legalization_processing_times_service_id_scope_key_processin_key` ON `legalization_processing_times`(`service_id`, `scope_key`, `processing_option_id`);
DROP INDEX `legalization_processing_times_service_id_scope_key_name_key` ON `legalization_processing_times`;
ALTER TABLE `legalization_processing_times` MODIFY `processing_option_id` CHAR(36) NOT NULL,
    DROP COLUMN `name`,
    DROP COLUMN `sort_order`;

-- Prices become pricing rules with any number of charges.
ALTER TABLE `legalization_prices` ADD COLUMN `name` VARCHAR(120) NULL,
    ADD COLUMN `processing_option_id` CHAR(36) NULL,
    ADD COLUMN `mode` ENUM('FIXED', 'CUSTOM_QUOTE') NOT NULL DEFAULT 'FIXED',
    ADD COLUMN `currency` CHAR(3) NOT NULL DEFAULT 'INR',
    ADD COLUMN `quantity_min` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `quantity_max` INTEGER NULL,
    ADD COLUMN `starts_on` DATE NULL,
    ADD COLUMN `ends_on` DATE NULL,
    ADD COLUMN `charges` JSON NULL,
    ADD COLUMN `discounts` JSON NULL,
    ADD COLUMN `taxes` JSON NULL,
    ADD COLUMN `is_published` BOOLEAN NOT NULL DEFAULT false;

-- Existing prices stay in use, but only for one document: they never said what more would cost.
UPDATE `legalization_prices`
SET `is_published` = true,
    `quantity_max` = 1,
    `discounts` = JSON_ARRAY(),
    `taxes` = JSON_ARRAY(),
    `charges` = JSON_ARRAY(
        JSON_OBJECT('type', 'SERVICE', 'name', '', 'amount', CAST(`service_fee` AS CHAR), 'per', 'APPLICATION', 'isTaxable', JSON_EXTRACT('true', '$')),
        JSON_OBJECT('type', 'GOVERNMENT', 'name', '', 'amount', CAST(`government_fee` AS CHAR), 'per', 'APPLICATION', 'isTaxable', JSON_EXTRACT('false', '$'))
    );

CREATE INDEX `legalization_prices_service_id_country_id_idx` ON `legalization_prices`(`service_id`, `country_id`);
DROP INDEX `legalization_prices_service_id_scope_key_key` ON `legalization_prices`;
ALTER TABLE `legalization_prices` MODIFY `charges` JSON NOT NULL,
    MODIFY `discounts` JSON NOT NULL,
    MODIFY `taxes` JSON NOT NULL,
    DROP COLUMN `service_fee`,
    DROP COLUMN `government_fee`,
    DROP COLUMN `scope_key`;

-- Prices agreed so far keep their amounts, written in the new form.
UPDATE `legalization_applications`
SET `currency` = 'INR',
    `quote` = JSON_OBJECT(
        'isOffered', JSON_EXTRACT('true', '$'), 'mode', 'FIXED', 'documentCount', 1, 'processingOptionId', `processing_option_id`,
        'processingOptions', JSON_ARRAY(), 'currency', 'INR',
        'lines', JSON_ARRAY(
            JSON_OBJECT('type', 'SERVICE', 'name', 'Service fee', 'per', 'APPLICATION', 'quantity', 1, 'unitAmount', JSON_UNQUOTE(JSON_EXTRACT(`quote`, '$.serviceFee')), 'amount', JSON_UNQUOTE(JSON_EXTRACT(`quote`, '$.serviceFee'))),
            JSON_OBJECT('type', 'GOVERNMENT', 'name', 'Government or authority fee', 'per', 'APPLICATION', 'quantity', 1, 'unitAmount', JSON_UNQUOTE(JSON_EXTRACT(`quote`, '$.governmentFee')), 'amount', JSON_UNQUOTE(JSON_EXTRACT(`quote`, '$.governmentFee'))),
            JSON_OBJECT('type', 'PROCESSING', 'name', 'Processing', 'per', 'APPLICATION', 'quantity', 1, 'unitAmount', JSON_UNQUOTE(JSON_EXTRACT(`quote`, '$.speedFee')), 'amount', JSON_UNQUOTE(JSON_EXTRACT(`quote`, '$.speedFee'))),
            JSON_OBJECT('type', 'TRANSLATION', 'name', 'Translation fee', 'per', 'APPLICATION', 'quantity', 1, 'unitAmount', JSON_UNQUOTE(JSON_EXTRACT(`quote`, '$.translationFee')), 'amount', JSON_UNQUOTE(JSON_EXTRACT(`quote`, '$.translationFee')))
        ),
        'subtotal', CAST(`total` AS CHAR), 'discounts', JSON_ARRAY(), 'taxes', JSON_ARRAY(), 'total', CAST(`total` AS CHAR)
    )
WHERE `total` IS NOT NULL;
UPDATE `legalization_applications`
SET `quote` = JSON_OBJECT(
        'isOffered', JSON_EXTRACT('true', '$'), 'mode', 'CUSTOM_QUOTE', 'documentCount', 1, 'processingOptionId', `processing_option_id`,
        'processingOptions', JSON_ARRAY(), 'total', NULL
    )
WHERE `total` IS NULL AND `quote` IS NOT NULL;

ALTER TABLE `legalization_translation_options` ADD COLUMN `currency` CHAR(3) NOT NULL DEFAULT 'INR';

-- Requests for a quote keep the choices and the price the customer was given.
ALTER TABLE `legalization_enquiries` ADD COLUMN `city_id` CHAR(36) NULL,
    ADD COLUMN `currency` CHAR(3) NULL,
    ADD COLUMN `document_count` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `kind` ENUM('QUESTION', 'QUOTE') NOT NULL DEFAULT 'QUESTION',
    ADD COLUMN `pricing_snapshot` JSON NULL,
    ADD COLUMN `processing_option_id` CHAR(36) NULL,
    ADD COLUMN `quote` JSON NULL,
    ADD COLUMN `total` DECIMAL(16, 2) NULL,
    ADD COLUMN `translation_option_id` CHAR(36) NULL,
    ADD COLUMN `translation_pages` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `visa_category_id` CHAR(36) NULL;

-- AddForeignKey
ALTER TABLE `legalization_prices` ADD CONSTRAINT `legalization_prices_processing_option_id_fkey` FOREIGN KEY (`processing_option_id`) REFERENCES `legalization_processing_options`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_processing_times` ADD CONSTRAINT `legalization_processing_times_processing_option_id_fkey` FOREIGN KEY (`processing_option_id`) REFERENCES `legalization_processing_options`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_enquiries` ADD CONSTRAINT `legalization_enquiries_city_id_fkey` FOREIGN KEY (`city_id`) REFERENCES `cities`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_enquiries` ADD CONSTRAINT `legalization_enquiries_visa_category_id_fkey` FOREIGN KEY (`visa_category_id`) REFERENCES `legalization_visa_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_enquiries` ADD CONSTRAINT `legalization_enquiries_processing_option_id_fkey` FOREIGN KEY (`processing_option_id`) REFERENCES `legalization_processing_options`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_enquiries` ADD CONSTRAINT `legalization_enquiries_translation_option_id_fkey` FOREIGN KEY (`translation_option_id`) REFERENCES `legalization_translation_options`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_processing_option_id_fkey` FOREIGN KEY (`processing_option_id`) REFERENCES `legalization_processing_options`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
