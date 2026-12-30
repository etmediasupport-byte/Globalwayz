-- Statuses become records that the admin can change. Enquiries and applications keep the closest one.
-- CreateTable
CREATE TABLE `legalization_statuses` (
    `id` CHAR(36) NOT NULL,
    `key` VARCHAR(40) NULL,
    `name` VARCHAR(80) NOT NULL,
    `description` VARCHAR(300) NULL,
    `stage` ENUM('NEW', 'WAITING', 'WORKING', 'COMPLETED', 'CLOSED') NOT NULL,
    `is_for_enquiries` BOOLEAN NOT NULL DEFAULT false,
    `is_for_applications` BOOLEAN NOT NULL DEFAULT true,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_statuses_key_key`(`key`),
    INDEX `legalization_statuses_sort_order_idx`(`sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_events` (
    `id` CHAR(36) NOT NULL,
    `enquiry_id` CHAR(36) NULL,
    `application_id` CHAR(36) NULL,
    `type` ENUM('CREATED', 'STATUS', 'NOTE', 'MESSAGE', 'EDITED', 'ASSIGNED', 'QUOTE_REVISED', 'DOCUMENTS_REQUESTED', 'DOCUMENT_RECEIVED', 'DOCUMENT_CHECKED', 'FILE_OPENED', 'ARCHIVED', 'RESTORED', 'EXPORTED') NOT NULL,
    `actor` ENUM('STAFF', 'CUSTOMER', 'SYSTEM') NOT NULL,
    `status_id` CHAR(36) NULL,
    `status_name` VARCHAR(80) NULL,
    `note` TEXT NULL,
    `details` JSON NULL,
    `is_shared` BOOLEAN NOT NULL DEFAULT false,
    `created_by_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `legalization_events_application_id_created_at_idx`(`application_id`, `created_at`),
    INDEX `legalization_events_enquiry_id_created_at_idx`(`enquiry_id`, `created_at`),
    INDEX `legalization_events_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_document_requests` (
    `id` CHAR(36) NOT NULL,
    `application_id` CHAR(36) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `note` VARCHAR(1000) NULL,
    `status` ENUM('OPEN', 'SENT', 'ACCEPTED', 'CANCELLED') NOT NULL DEFAULT 'OPEN',
    `problem` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `legalization_document_requests_application_id_created_at_idx`(`application_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `email_codes` (
    `id` CHAR(36) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `code_hash` CHAR(64) NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `expires_at` DATETIME(3) NOT NULL,
    `used_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `email_codes_email_created_at_idx`(`email`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `legalization_statuses` (`id`, `key`, `name`, `description`, `stage`, `is_for_enquiries`, `is_for_applications`,
    `sort_order`, `updated_at`) VALUES
(UUID(), 'ENQUIRY_RECEIVED', 'Enquiry Received', 'We have your enquiry and will answer it soon.', 'NEW', true, false, 1, CURRENT_TIMESTAMP(3)),
(UUID(), 'QUOTATION_GENERATED', 'Quotation Generated', 'Your price is ready. You can continue with your application.', 'NEW', true, false, 2, CURRENT_TIMESTAMP(3)),
(UUID(), 'APPLICATION_SUBMITTED', 'Application Submitted', 'We have your application and will check it.', 'NEW', false, true, 3, CURRENT_TIMESTAMP(3)),
(UUID(), 'DOCUMENTS_AWAITED', 'Documents Awaited', 'We need documents from you before we can continue.', 'WAITING', false, true, 4, CURRENT_TIMESTAMP(3)),
(UUID(), 'DOCUMENTS_RECEIVED', 'Documents Received', 'We have the documents we asked you for.', 'WORKING', false, true, 5, CURRENT_TIMESTAMP(3)),
(UUID(), 'UNDER_VERIFICATION', 'Under Verification', 'We are checking your documents.', 'WORKING', false, true, 6, CURRENT_TIMESTAMP(3)),
(UUID(), 'PROCESSING', 'Processing', 'Your documents are being processed.', 'WORKING', false, true, 7, CURRENT_TIMESTAMP(3)),
(UUID(), 'APOSTILLE_COMPLETED', 'Apostille Completed', 'Your documents are ready to be sent to you.', 'WORKING', false, true, 8, CURRENT_TIMESTAMP(3)),
(UUID(), 'DISPATCHED', 'Dispatched', 'Your documents are on their way to you.', 'WORKING', false, true, 9, CURRENT_TIMESTAMP(3)),
(UUID(), 'DELIVERED', 'Delivered', 'Your documents were delivered.', 'COMPLETED', false, true, 10, CURRENT_TIMESTAMP(3)),
(UUID(), 'ON_HOLD', 'On Hold', 'We cannot continue at the moment. We will tell you why.', 'WAITING', true, true, 11, CURRENT_TIMESTAMP(3)),
(UUID(), 'REJECTED', 'Rejected', 'We cannot do this for you.', 'CLOSED', true, true, 12, CURRENT_TIMESTAMP(3)),
(UUID(), 'CANCELLED', 'Cancelled', 'This was cancelled.', 'CLOSED', true, true, 13, CURRENT_TIMESTAMP(3));
-- Only when it is needed, because it is not part of the standard statuses.
INSERT INTO `legalization_statuses` (`id`, `key`, `name`, `description`, `stage`, `is_for_enquiries`, `is_for_applications`,
    `sort_order`, `updated_at`)
SELECT UUID(), 'CONTACTED', 'Contacted', 'We have contacted you.', 'WORKING', true, false, 14, CURRENT_TIMESTAMP(3)
FROM `legalization_enquiries` WHERE `status` = 'CONTACTED' LIMIT 1;

-- AlterTable
ALTER TABLE `legalization_applications` ADD COLUMN `assigned_to_id` CHAR(36) NULL,
    ADD COLUMN `has_customer_news` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `status_id` CHAR(36) NULL;
UPDATE `legalization_applications` SET `updated_at` = `updated_at`, `status_id` = CASE `status`
    WHEN 'PENDING' THEN (SELECT `id` FROM `legalization_statuses` WHERE `key` = 'APPLICATION_SUBMITTED')
    WHEN 'PROCESSING' THEN (SELECT `id` FROM `legalization_statuses` WHERE `key` = 'PROCESSING')
    WHEN 'COMPLETED' THEN (SELECT `id` FROM `legalization_statuses` WHERE `key` = 'DELIVERED')
    ELSE (SELECT `id` FROM `legalization_statuses` WHERE `key` = 'CANCELLED') END;

-- AlterTable
ALTER TABLE `legalization_enquiries` ADD COLUMN `assigned_to_id` CHAR(36) NULL,
    ADD COLUMN `has_customer_news` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `status_id` CHAR(36) NULL;
UPDATE `legalization_enquiries` SET `updated_at` = `updated_at`, `status_id` = CASE
    WHEN `status` = 'CONVERTED' THEN (SELECT `id` FROM `legalization_statuses` WHERE `key` = 'APPLICATION_SUBMITTED')
    WHEN `status` = 'CONTACTED' THEN (SELECT `id` FROM `legalization_statuses` WHERE `key` = 'CONTACTED')
    WHEN `status` = 'CLOSED' THEN (SELECT `id` FROM `legalization_statuses` WHERE `key` = 'CANCELLED')
    WHEN `total` IS NOT NULL THEN (SELECT `id` FROM `legalization_statuses` WHERE `key` = 'QUOTATION_GENERATED')
    ELSE (SELECT `id` FROM `legalization_statuses` WHERE `key` = 'ENQUIRY_RECEIVED') END;
-- Questions get a reference too.
UPDATE `legalization_enquiries` SET `updated_at` = `updated_at`, `reference` = CONCAT(IF(`kind` = 'QUOTE', 'GWQ-', 'GWE-'),
    SUBSTRING('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', FLOOR(1 + RAND() * 32), 1),
    SUBSTRING('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', FLOOR(1 + RAND() * 32), 1),
    SUBSTRING('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', FLOOR(1 + RAND() * 32), 1),
    SUBSTRING('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', FLOOR(1 + RAND() * 32), 1), '-',
    SUBSTRING('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', FLOOR(1 + RAND() * 32), 1),
    SUBSTRING('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', FLOOR(1 + RAND() * 32), 1),
    SUBSTRING('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', FLOOR(1 + RAND() * 32), 1),
    SUBSTRING('23456789ABCDEFGHJKLMNPQRSTUVWXYZ', FLOOR(1 + RAND() * 32), 1))
WHERE `reference` IS NULL;

-- The history is moved. What was written with a status stays with the staff, because not every note was sent.
INSERT INTO `legalization_events` (`id`, `application_id`, `type`, `actor`, `status_id`, `status_name`, `is_shared`,
    `created_by_id`, `created_at`)
SELECT e.`id`, e.`application_id`,
    IF(e.`note` IN ('Application created', 'Sent by the customer from the website'), 'CREATED', 'STATUS'),
    CASE WHEN e.`created_by_id` IS NOT NULL THEN 'STAFF' WHEN e.`status` = 'PENDING' THEN 'CUSTOMER' ELSE 'SYSTEM' END, s.`id`, s.`name`, true, e.`created_by_id`, e.`created_at`
FROM `legalization_application_events` e
JOIN `legalization_statuses` s ON s.`key` = CASE e.`status`
    WHEN 'PENDING' THEN 'APPLICATION_SUBMITTED' WHEN 'COMPLETED' THEN 'DELIVERED' ELSE e.`status` END;
INSERT INTO `legalization_events` (`id`, `application_id`, `type`, `actor`, `note`, `created_by_id`, `created_at`)
SELECT UUID(), `application_id`, 'NOTE', IF(`created_by_id` IS NULL, 'SYSTEM', 'STAFF'), `note`, `created_by_id`, `created_at`
FROM `legalization_application_events`
WHERE `note` IS NOT NULL AND `note` NOT IN ('Application created', 'Sent by the customer from the website');
INSERT INTO `legalization_events` (`id`, `enquiry_id`, `type`, `actor`, `is_shared`, `created_at`)
SELECT UUID(), `id`, 'CREATED', 'CUSTOMER', true, `created_at` FROM `legalization_enquiries`;

-- DropForeignKey
ALTER TABLE `legalization_application_events` DROP FOREIGN KEY `legalization_application_events_application_id_fkey`;

-- DropForeignKey
ALTER TABLE `legalization_application_events` DROP FOREIGN KEY `legalization_application_events_created_by_id_fkey`;

-- DropTable
DROP TABLE `legalization_application_events`;

-- DropIndex
DROP INDEX `legalization_applications_archived_at_status_created_at_idx` ON `legalization_applications`;

-- DropIndex
DROP INDEX `legalization_enquiries_archived_at_status_created_at_idx` ON `legalization_enquiries`;

-- AlterTable
ALTER TABLE `legalization_applications` DROP COLUMN `status`,
    MODIFY `status_id` CHAR(36) NOT NULL;

-- AlterTable
ALTER TABLE `legalization_enquiries` DROP COLUMN `status`,
    MODIFY `status_id` CHAR(36) NOT NULL,
    MODIFY `reference` VARCHAR(20) NOT NULL;

-- AlterTable
ALTER TABLE `legalization_files` ADD COLUMN `request_id` CHAR(36) NULL,
    MODIFY `field_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `legalization_notifications` MODIFY `event` ENUM('ENQUIRY_TEAM', 'ENQUIRY_CUSTOMER', 'APPLICATION_CREATED', 'APPLICATION_UPDATED', 'APPLICATION_TEAM', 'REVIEW_REQUEST', 'STAFF_MESSAGE', 'DOCUMENTS_REQUESTED', 'QUOTE_REVISED', 'CUSTOMER_NEWS') NOT NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `email_verified_at` DATETIME(3) NULL;

-- CreateIndex
CREATE INDEX `legalization_applications_archived_at_status_id_created_at_idx` ON `legalization_applications`(`archived_at`, `status_id`, `created_at`);

-- CreateIndex
CREATE INDEX `legalization_enquiries_archived_at_status_id_created_at_idx` ON `legalization_enquiries`(`archived_at`, `status_id`, `created_at`);

-- CreateIndex
CREATE INDEX `legalization_enquiries_email_idx` ON `legalization_enquiries`(`email`);

-- AddForeignKey
ALTER TABLE `legalization_enquiries` ADD CONSTRAINT `legalization_enquiries_status_id_fkey` FOREIGN KEY (`status_id`) REFERENCES `legalization_statuses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_enquiries` ADD CONSTRAINT `legalization_enquiries_assigned_to_id_fkey` FOREIGN KEY (`assigned_to_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_status_id_fkey` FOREIGN KEY (`status_id`) REFERENCES `legalization_statuses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_assigned_to_id_fkey` FOREIGN KEY (`assigned_to_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_events` ADD CONSTRAINT `legalization_events_enquiry_id_fkey` FOREIGN KEY (`enquiry_id`) REFERENCES `legalization_enquiries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_events` ADD CONSTRAINT `legalization_events_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `legalization_applications`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_events` ADD CONSTRAINT `legalization_events_status_id_fkey` FOREIGN KEY (`status_id`) REFERENCES `legalization_statuses`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_events` ADD CONSTRAINT `legalization_events_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_document_requests` ADD CONSTRAINT `legalization_document_requests_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `legalization_applications`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_files` ADD CONSTRAINT `legalization_files_request_id_fkey` FOREIGN KEY (`request_id`) REFERENCES `legalization_document_requests`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO `legalization_notifications` (`id`, `event`, `subject`, `body`, `is_active`, `updated_at`) VALUES
(UUID(), 'STAFF_MESSAGE', 'A message about {{reference}}', 'Dear {{name}},\n\n{{message}}\n\nYou can answer and see your application here:\n{{trackingLink}}\n\nGlobalwayz', true, CURRENT_TIMESTAMP(3)),
(UUID(), 'DOCUMENTS_REQUESTED', 'We need documents for {{reference}}', 'Dear {{name}},\n\nWe need these documents for your application {{reference}}:\n\n{{requested}}\n\nPlease upload them here:\n{{trackingLink}}\n\nGlobalwayz', true, CURRENT_TIMESTAMP(3)),
(UUID(), 'QUOTE_REVISED', 'New price for {{reference}}', 'Dear {{name}},\n\nThe price of {{reference}} for {{service}} is now {{price}}.\n\n{{reason}}\n\nYou can see all details here:\n{{trackingLink}}\n\nGlobalwayz', true, CURRENT_TIMESTAMP(3));
-- To the team, at the address that already gets new applications.
INSERT INTO `legalization_notifications` (`id`, `event`, `recipient`, `subject`, `body`, `is_active`, `updated_at`)
SELECT UUID(), 'CUSTOMER_NEWS', MAX(`recipient`), 'News from the customer of {{reference}}', '{{name}} sent something for {{reference}}:\n\n{{news}}\n\nOpen it in the dashboard to answer.', COALESCE(MAX(`is_active` AND `recipient` IS NOT NULL), false), CURRENT_TIMESTAMP(3)
FROM `legalization_notifications` WHERE `event` = 'APPLICATION_TEAM';
