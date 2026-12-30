-- CreateTable
CREATE TABLE `cms_pages` (
    `id` CHAR(36) NOT NULL,
    `kind` ENUM('SERVICE', 'COUNTRY', 'STATE', 'CITY') NOT NULL,
    `target_key` VARCHAR(191) NOT NULL,
    `service_id` CHAR(36) NULL,
    `country_id` CHAR(36) NULL,
    `origin_country_id` CHAR(36) NULL,
    `state_id` CHAR(36) NULL,
    `city_id` CHAR(36) NULL,
    `draft_document` JSON NOT NULL,
    `draft_html` LONGTEXT NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `published_html` LONGTEXT NULL,
    `published_version` INTEGER NULL,
    `published_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `cms_pages_target_key_key`(`target_key`),
    INDEX `cms_pages_kind_service_id_idx`(`kind`, `service_id`),
    INDEX `cms_pages_updated_at_idx`(`updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cms_page_revisions` (
    `id` CHAR(36) NOT NULL,
    `page_id` CHAR(36) NOT NULL,
    `event` ENUM('AUTOSAVED', 'SAVED', 'IMPORTED', 'COPIED', 'RESTORED', 'PUBLISHED') NOT NULL,
    `version` INTEGER NOT NULL,
    `document` JSON NOT NULL,
    `html` LONGTEXT NOT NULL,
    `user_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `cms_page_revisions_page_id_created_at_idx`(`page_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `cms_pages` ADD CONSTRAINT `cms_pages_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cms_pages` ADD CONSTRAINT `cms_pages_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cms_pages` ADD CONSTRAINT `cms_pages_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cms_pages` ADD CONSTRAINT `cms_pages_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cms_pages` ADD CONSTRAINT `cms_pages_city_id_fkey` FOREIGN KEY (`city_id`) REFERENCES `cities`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cms_page_revisions` ADD CONSTRAINT `cms_page_revisions_page_id_fkey` FOREIGN KEY (`page_id`) REFERENCES `cms_pages`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cms_page_revisions` ADD CONSTRAINT `cms_page_revisions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

