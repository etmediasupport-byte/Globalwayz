-- AlterTable
ALTER TABLE `legalization_applications` ADD COLUMN `form_answers` JSON NULL,
    ADD COLUMN `form_version_id` CHAR(36) NULL;

-- CreateTable
CREATE TABLE `legalization_form_templates` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `description` VARCHAR(500) NULL,
    `draft_steps` JSON NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `published_version_id` CHAR(36) NULL,
    `published_draft` INTEGER NULL,
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_form_templates_published_version_id_key`(`published_version_id`),
    INDEX `legalization_form_templates_archived_at_updated_at_idx`(`archived_at`, `updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_form_versions` (
    `id` CHAR(36) NOT NULL,
    `template_id` CHAR(36) NOT NULL,
    `number` INTEGER NOT NULL,
    `steps` JSON NOT NULL,
    `published_by_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `legalization_form_versions_template_id_number_key`(`template_id`, `number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_form_assignments` (
    `id` CHAR(36) NOT NULL,
    `template_id` CHAR(36) NOT NULL,
    `target_key` VARCHAR(191) NOT NULL,
    `service_id` CHAR(36) NULL,
    `country_id` CHAR(36) NULL,
    `origin_country_id` CHAR(36) NULL,
    `state_id` CHAR(36) NULL,

    UNIQUE INDEX `legalization_form_assignments_target_key_key`(`target_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_files` (
    `id` CHAR(36) NOT NULL,
    `enquiry_id` CHAR(36) NULL,
    `application_id` CHAR(36) NULL,
    `field_id` CHAR(36) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `stored_name` VARCHAR(60) NOT NULL,
    `size` INTEGER NOT NULL,
    `is_attached` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_files_stored_name_key`(`stored_name`),
    INDEX `legalization_files_is_attached_updated_at_idx`(`is_attached`, `updated_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_form_version_id_fkey` FOREIGN KEY (`form_version_id`) REFERENCES `legalization_form_versions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_form_templates` ADD CONSTRAINT `legalization_form_templates_published_version_id_fkey` FOREIGN KEY (`published_version_id`) REFERENCES `legalization_form_versions`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_form_versions` ADD CONSTRAINT `legalization_form_versions_template_id_fkey` FOREIGN KEY (`template_id`) REFERENCES `legalization_form_templates`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_form_versions` ADD CONSTRAINT `legalization_form_versions_published_by_id_fkey` FOREIGN KEY (`published_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_form_assignments` ADD CONSTRAINT `legalization_form_assignments_template_id_fkey` FOREIGN KEY (`template_id`) REFERENCES `legalization_form_templates`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_form_assignments` ADD CONSTRAINT `legalization_form_assignments_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_form_assignments` ADD CONSTRAINT `legalization_form_assignments_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_form_assignments` ADD CONSTRAINT `legalization_form_assignments_origin_country_id_fkey` FOREIGN KEY (`origin_country_id`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_form_assignments` ADD CONSTRAINT `legalization_form_assignments_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_files` ADD CONSTRAINT `legalization_files_enquiry_id_fkey` FOREIGN KEY (`enquiry_id`) REFERENCES `legalization_enquiries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_files` ADD CONSTRAINT `legalization_files_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `legalization_applications`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

