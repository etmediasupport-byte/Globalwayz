-- CreateTable
CREATE TABLE `countries` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `iso_code` CHAR(2) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `countries_name_key`(`name`),
    UNIQUE INDEX `countries_iso_code_key`(`iso_code`),
    INDEX `countries_is_active_sort_order_name_idx`(`is_active`, `sort_order`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `states` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `country_id` CHAR(36) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `states_country_id_name_key`(`country_id`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cities` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `state_id` CHAR(36) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `cities_state_id_name_key`(`state_id`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_categories` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `parent_id` CHAR(36) NULL,
    `description` VARCHAR(500) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_services` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `category_id` CHAR(36) NOT NULL,
    `parent_id` CHAR(36) NULL,
    `type` ENUM('APOSTILLE', 'ATTESTATION', 'LEGALIZATION') NOT NULL DEFAULT 'APOSTILLE',
    `slug` VARCHAR(120) NOT NULL,
    `summary` VARCHAR(300) NOT NULL,
    `description` TEXT NULL,
    `icon` VARCHAR(40) NULL,
    `thumbnail` VARCHAR(60) NULL,
    `hero_image` VARCHAR(60) NULL,
    `is_published` BOOLEAN NOT NULL DEFAULT false,
    `is_featured` BOOLEAN NOT NULL DEFAULT false,
    `show_in_nav` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_services_slug_key`(`slug`),
    INDEX `legalization_services_is_active_is_published_sort_order_idx`(`is_active`, `is_published`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_visa_categories` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `description` VARCHAR(500) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_visa_categories_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_service_mappings` (
    `id` CHAR(36) NOT NULL,
    `service_id` CHAR(36) NOT NULL,
    `country_id` CHAR(36) NOT NULL,
    `state_id` CHAR(36) NULL,
    `visa_category_id` CHAR(36) NULL,
    `scope_key` VARCHAR(120) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_service_mappings_service_id_country_id_scope_ke_key`(`service_id`, `country_id`, `scope_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_prices` (
    `id` CHAR(36) NOT NULL,
    `service_id` CHAR(36) NOT NULL,
    `country_id` CHAR(36) NULL,
    `state_id` CHAR(36) NULL,
    `scope_key` VARCHAR(120) NOT NULL,
    `service_fee` DECIMAL(10, 2) NOT NULL,
    `government_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_prices_service_id_scope_key_key`(`service_id`, `scope_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_processing_times` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `service_id` CHAR(36) NOT NULL,
    `country_id` CHAR(36) NULL,
    `scope_key` VARCHAR(40) NOT NULL,
    `days_min` INTEGER NOT NULL,
    `days_max` INTEGER NOT NULL,
    `extra_fee` DECIMAL(10, 2) NOT NULL DEFAULT 0,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_processing_times_service_id_scope_key_name_key`(`service_id`, `scope_key`, `name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_translation_options` (
    `id` CHAR(36) NOT NULL,
    `source_language` VARCHAR(60) NOT NULL,
    `target_language` VARCHAR(60) NOT NULL,
    `price_per_page` DECIMAL(10, 2) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_translation_options_source_language_target_lang_key`(`source_language`, `target_language`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_page_sections` (
    `id` CHAR(36) NOT NULL,
    `service_id` CHAR(36) NULL,
    `type` ENUM('INTRO', 'TEXT', 'LIST', 'STEPS') NOT NULL,
    `heading` VARCHAR(200) NOT NULL,
    `body` TEXT NULL,
    `items` JSON NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `legalization_page_sections_service_id_is_active_sort_order_idx`(`service_id`, `is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_faqs` (
    `id` CHAR(36) NOT NULL,
    `service_id` CHAR(36) NULL,
    `question` VARCHAR(300) NOT NULL,
    `answer` TEXT NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `legalization_faqs_service_id_is_active_sort_order_idx`(`service_id`, `is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_reviews` (
    `id` CHAR(36) NOT NULL,
    `service_id` CHAR(36) NULL,
    `customer_name` VARCHAR(120) NOT NULL,
    `rating` TINYINT NOT NULL,
    `text` TEXT NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `legalization_reviews_service_id_is_active_sort_order_idx`(`service_id`, `is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_seo` (
    `id` CHAR(36) NOT NULL,
    `service_id` CHAR(36) NULL,
    `page_key` VARCHAR(36) NOT NULL,
    `title` VARCHAR(120) NOT NULL,
    `description` VARCHAR(320) NOT NULL,
    `is_indexed` BOOLEAN NOT NULL DEFAULT true,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_seo_page_key_key`(`page_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_option_lists` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_option_lists_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_options` (
    `id` CHAR(36) NOT NULL,
    `option_list_id` CHAR(36) NOT NULL,
    `label` VARCHAR(150) NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_options_option_list_id_label_key`(`option_list_id`, `label`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_fields` (
    `id` CHAR(36) NOT NULL,
    `service_id` CHAR(36) NULL,
    `option_list_id` CHAR(36) NULL,
    `type` ENUM('TEXT', 'TEXTAREA', 'NUMBER', 'EMAIL', 'PHONE', 'DATE', 'CHECKBOX', 'SELECT', 'FILE') NOT NULL,
    `label` VARCHAR(150) NOT NULL,
    `help_text` VARCHAR(300) NULL,
    `is_required` BOOLEAN NOT NULL DEFAULT false,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `sort_order` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `legalization_fields_service_id_is_active_sort_order_idx`(`service_id`, `is_active`, `sort_order`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_notifications` (
    `id` CHAR(36) NOT NULL,
    `event` ENUM('ENQUIRY_TEAM', 'ENQUIRY_CUSTOMER', 'APPLICATION_CREATED', 'APPLICATION_UPDATED') NOT NULL,
    `recipient` VARCHAR(191) NULL,
    `subject` VARCHAR(200) NOT NULL,
    `body` TEXT NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_notifications_event_key`(`event`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_enquiries` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(30) NULL,
    `message` TEXT NOT NULL,
    `service_id` CHAR(36) NULL,
    `country_id` CHAR(36) NULL,
    `status` ENUM('NEW', 'CONTACTED', 'CONVERTED', 'CLOSED') NOT NULL DEFAULT 'NEW',
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `legalization_enquiries_archived_at_status_created_at_idx`(`archived_at`, `status`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_applications` (
    `id` CHAR(36) NOT NULL,
    `number` INTEGER NOT NULL AUTO_INCREMENT,
    `enquiry_id` CHAR(36) NULL,
    `customer_name` VARCHAR(120) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(30) NULL,
    `service_id` CHAR(36) NOT NULL,
    `country_id` CHAR(36) NULL,
    `state_id` CHAR(36) NULL,
    `city_id` CHAR(36) NULL,
    `visa_category_id` CHAR(36) NULL,
    `processing_time_id` CHAR(36) NULL,
    `translation_option_id` CHAR(36) NULL,
    `translation_pages` INTEGER NOT NULL DEFAULT 0,
    `answers` JSON NOT NULL,
    `quote` JSON NULL,
    `total` DECIMAL(12, 2) NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `archived_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `legalization_applications_number_key`(`number`),
    UNIQUE INDEX `legalization_applications_enquiry_id_key`(`enquiry_id`),
    INDEX `legalization_applications_archived_at_status_created_at_idx`(`archived_at`, `status`, `created_at`),
    INDEX `legalization_applications_email_idx`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `legalization_application_events` (
    `id` CHAR(36) NOT NULL,
    `application_id` CHAR(36) NOT NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'COMPLETED', 'CANCELLED') NOT NULL,
    `note` VARCHAR(1000) NULL,
    `created_by_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `legalization_application_events_application_id_created_at_idx`(`application_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_CountryToLegalizationService` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_CountryToLegalizationService_AB_unique`(`A`, `B`),
    INDEX `_CountryToLegalizationService_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_CityToLegalizationService` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_CityToLegalizationService_AB_unique`(`A`, `B`),
    INDEX `_CityToLegalizationService_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_LegalizationServiceToState` (
    `A` CHAR(36) NOT NULL,
    `B` CHAR(36) NOT NULL,

    UNIQUE INDEX `_LegalizationServiceToState_AB_unique`(`A`, `B`),
    INDEX `_LegalizationServiceToState_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `states` ADD CONSTRAINT `states_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cities` ADD CONSTRAINT `cities_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_categories` ADD CONSTRAINT `legalization_categories_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `legalization_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_services` ADD CONSTRAINT `legalization_services_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `legalization_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_services` ADD CONSTRAINT `legalization_services_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_service_mappings` ADD CONSTRAINT `legalization_service_mappings_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_service_mappings` ADD CONSTRAINT `legalization_service_mappings_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_service_mappings` ADD CONSTRAINT `legalization_service_mappings_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_service_mappings` ADD CONSTRAINT `legalization_service_mappings_visa_category_id_fkey` FOREIGN KEY (`visa_category_id`) REFERENCES `legalization_visa_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_prices` ADD CONSTRAINT `legalization_prices_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_prices` ADD CONSTRAINT `legalization_prices_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_prices` ADD CONSTRAINT `legalization_prices_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_processing_times` ADD CONSTRAINT `legalization_processing_times_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_processing_times` ADD CONSTRAINT `legalization_processing_times_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_page_sections` ADD CONSTRAINT `legalization_page_sections_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_faqs` ADD CONSTRAINT `legalization_faqs_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_reviews` ADD CONSTRAINT `legalization_reviews_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_seo` ADD CONSTRAINT `legalization_seo_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_options` ADD CONSTRAINT `legalization_options_option_list_id_fkey` FOREIGN KEY (`option_list_id`) REFERENCES `legalization_option_lists`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_fields` ADD CONSTRAINT `legalization_fields_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_fields` ADD CONSTRAINT `legalization_fields_option_list_id_fkey` FOREIGN KEY (`option_list_id`) REFERENCES `legalization_option_lists`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_enquiries` ADD CONSTRAINT `legalization_enquiries_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_enquiries` ADD CONSTRAINT `legalization_enquiries_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_enquiry_id_fkey` FOREIGN KEY (`enquiry_id`) REFERENCES `legalization_enquiries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `legalization_services`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_country_id_fkey` FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_state_id_fkey` FOREIGN KEY (`state_id`) REFERENCES `states`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_city_id_fkey` FOREIGN KEY (`city_id`) REFERENCES `cities`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_visa_category_id_fkey` FOREIGN KEY (`visa_category_id`) REFERENCES `legalization_visa_categories`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_processing_time_id_fkey` FOREIGN KEY (`processing_time_id`) REFERENCES `legalization_processing_times`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_applications` ADD CONSTRAINT `legalization_applications_translation_option_id_fkey` FOREIGN KEY (`translation_option_id`) REFERENCES `legalization_translation_options`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_application_events` ADD CONSTRAINT `legalization_application_events_application_id_fkey` FOREIGN KEY (`application_id`) REFERENCES `legalization_applications`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `legalization_application_events` ADD CONSTRAINT `legalization_application_events_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CountryToLegalizationService` ADD CONSTRAINT `_CountryToLegalizationService_A_fkey` FOREIGN KEY (`A`) REFERENCES `countries`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CountryToLegalizationService` ADD CONSTRAINT `_CountryToLegalizationService_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CityToLegalizationService` ADD CONSTRAINT `_CityToLegalizationService_A_fkey` FOREIGN KEY (`A`) REFERENCES `cities`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_CityToLegalizationService` ADD CONSTRAINT `_CityToLegalizationService_B_fkey` FOREIGN KEY (`B`) REFERENCES `legalization_services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationServiceToState` ADD CONSTRAINT `_LegalizationServiceToState_A_fkey` FOREIGN KEY (`A`) REFERENCES `legalization_services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_LegalizationServiceToState` ADD CONSTRAINT `_LegalizationServiceToState_B_fkey` FOREIGN KEY (`B`) REFERENCES `states`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

