-- Quotes get a reference for people and a secret link, of which only a hash is kept.
ALTER TABLE `legalization_enquiries`
    ADD COLUMN `reference` VARCHAR(20) NULL,
    ADD COLUMN `token_hash` CHAR(64) NULL,
    ADD COLUMN `token_expires_at` DATETIME(3) NULL,
    ADD COLUMN `answers` JSON NULL;

CREATE UNIQUE INDEX `legalization_enquiries_reference_key` ON `legalization_enquiries`(`reference`);
CREATE UNIQUE INDEX `legalization_enquiries_token_hash_key` ON `legalization_enquiries`(`token_hash`);

-- Questions that the calculator asks too. None until an admin chooses them.
ALTER TABLE `legalization_fields` ADD COLUMN `is_in_calculator` BOOLEAN NOT NULL DEFAULT false;
