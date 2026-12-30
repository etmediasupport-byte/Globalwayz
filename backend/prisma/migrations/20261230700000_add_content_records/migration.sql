-- AlterTable
ALTER TABLE `legalization_documents` ADD COLUMN `accepted_formats` JSON NOT NULL,
    ADD COLUMN `category_id` CHAR(36) NULL,
    ADD COLUMN `sample_file` VARCHAR(60) NULL,
    MODIFY `service_id` CHAR(36) NULL;
UPDATE `legalization_documents` SET `accepted_formats` = JSON_ARRAY();

-- AlterTable
ALTER TABLE `legalization_faqs` ADD COLUMN `answer_document` JSON NULL,
    ADD COLUMN `answer_html` MEDIUMTEXT NULL,
    ADD COLUMN `category_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `legalization_reviews` ADD COLUMN `application_id` CHAR(36) NULL,
    ADD COLUMN `image` VARCHAR(60) NULL,
    ADD COLUMN `is_source_checked` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `permission_note` VARCHAR(500) NULL,
    ADD COLUMN `review_date` DATE NULL,
    ADD COLUMN `source_name` VARCHAR(80) NULL,
    ADD COLUMN `source_url` VARCHAR(500) NULL,
    ADD COLUMN `status` ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    MODIFY `is_active` BOOLEAN NOT NULL DEFAULT false;
-- What an admin published before stays published. The rest waits for approval.
UPDATE `legalization_reviews` SET `review_date` = DATE(`created_at`),
    `status` = IF(`is_active` = true, 'APPROVED', 'PENDING');
ALTER TABLE `legalization_reviews` MODIFY `review_date` DATE NOT NULL;

-- AlterTable
ALTER TABLE `legalization_notifications` MODIFY `event` ENUM('ENQUIRY_TEAM', 'ENQUIRY_CUSTOMER', 'APPLICATION_CREATED', 'APPLICATION_UPDATED', 'APPLICATION_TEAM', 'REVIEW_REQUEST') NOT NULL;

-- AlterTable
ALTER TABLE `legalization_applications` ADD COLUMN `review_token_expires_at` DATETIME(3) NULL,
    ADD COLUMN `review_token_hash` CHAR(64) NULL;

-- CreateTable
CREATE TABLE `legalization_process_steps` (
    `id` CHAR(36) NOT NULL,
    `service_id` CHAR(36) NULL,
    `category_id` CHAR(36) NULL,
    `country_id` CHAR(36) NULL,
    `origin_country_id` CHAR(36) NULL,
    `state_id` CHAR(36) NULL,
    `step_number` INTEGER NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `icon` VARCHAR(40) NULL,
    `image` VARCHAR(60) NULL,
    `duration` VARCHAR(100) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `legalization_process_steps_service_id_is_active_sort_order_idx`(`service_id`, `is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `legalization_reviews_application_id_key` ON `legalization_reviews`(`application_id`);

-- CreateIndex
CREATE INDEX `legalization_reviews_status_review_date_idx` ON `legalization_reviews`(`status`, `review_date`);

-- CreateIndex
CREATE UNIQUE INDEX `legalization_applications_review_token_hash_key` ON `legalization_applications`(`review_token_hash`);

-- AddForeignKey
ALTER TABLE `legalization_documents` ADD CONSTRAINT `legalization_documents_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `legalization_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_process_steps` ADD CONSTRAINT `legalization_process_steps_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_process_steps` ADD CONSTRAINT `legalization_process_steps_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `legalization_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_process_steps` ADD CONSTRAINT `legalization_process_steps_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_process_steps` ADD CONSTRAINT `legalization_process_steps_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_process_steps` ADD CONSTRAINT `legalization_process_steps_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_faqs` ADD CONSTRAINT `legalization_faqs_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `legalization_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_reviews` ADD CONSTRAINT `legalization_reviews_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `legalization_applications`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Steps were lists inside groups. Each becomes a record, in the same order.
INSERT INTO `legalization_process_steps` (`id`, `service_id`, `country_id`, `origin_country_id`, `state_id`,
    `title`, `description`, `is_active`, `archived_at`, `sort_order`, `updated_at`)
SELECT UUID(), g.`service_id`, g.`country_id`, g.`origin_country_id`, g.`state_id`,
    JSON_UNQUOTE(JSON_EXTRACT(g.`items`, CONCAT('$[', n.`i`, '].title'))),
    NULLIF(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(g.`items`, CONCAT('$[', n.`i`, '].text'))), ''), 'null'),
    g.`is_active`, g.`archived_at`, LEAST(g.`sort_order`, 900) * 100 + n.`i` + 1, CURRENT_TIMESTAMP(3)
FROM `legalization_page_sections` g
JOIN (
    SELECT tens.`d` * 10 + ones.`d` AS `i`
    FROM (SELECT 0 AS `d` UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4) tens
    CROSS JOIN (SELECT 0 AS `d` UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
        UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9) ones
) n ON n.`i` < JSON_LENGTH(g.`items`)
WHERE g.`type` = 'STEPS';

-- The groups are kept as they were, but no longer used.
UPDATE `legalization_page_sections`
SET `is_active` = false, `archived_at` = COALESCE(`archived_at`, CURRENT_TIMESTAMP(3))
WHERE `type` = 'STEPS';

-- Off until an admin turns it on.
INSERT INTO `legalization_notifications` (`id`, `event`, `subject`, `body`, `is_active`, `updated_at`) VALUES
(UUID(), 'REVIEW_REQUEST', 'How did we do, {{name}}?', 'Dear {{name}},\n\nYour application {{reference}} for {{service}} is complete. We would like to hear how it went. You can write a review here:\n\n{{reviewLink}}\n\nThe link is only for you and works once.\n\nGlobalwayz', false, CURRENT_TIMESTAMP(3));
