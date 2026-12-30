-- A page is now a list of sections. The text written so far moves into the overview section of the
-- standard page, whose other sections show what the old page templates showed.
ALTER TABLE `cms_pages` ADD COLUMN `published_document` JSON NULL;

UPDATE `cms_pages`
SET `published_document` = JSON_SET(
    '{"type":"page","sections":[{"id":"hero","type":"hero"},{"id":"overview","type":"overview"},{"id":"related","type":"related"},{"id":"eligibility","type":"eligibility"},{"id":"documents","type":"documents"},{"id":"steps","type":"steps"},{"id":"timeline","type":"timeline"},{"id":"faqs","type":"faqs"},{"id":"reviews","type":"reviews"},{"id":"contact","type":"contact"}]}',
    '$.sections[1].text', JSON_OBJECT('html', `published_html`)
)
WHERE `published_version` IS NOT NULL;

UPDATE `cms_pages`
SET `draft_document` = JSON_SET(
    '{"type":"page","sections":[{"id":"hero","type":"hero"},{"id":"overview","type":"overview"},{"id":"related","type":"related"},{"id":"eligibility","type":"eligibility"},{"id":"documents","type":"documents"},{"id":"steps","type":"steps"},{"id":"timeline","type":"timeline"},{"id":"faqs","type":"faqs"},{"id":"reviews","type":"reviews"},{"id":"contact","type":"contact"}]}',
    '$.sections[1].text', JSON_OBJECT('document', JSON_EXTRACT(`draft_document`, '$'), 'html', `draft_html`)
)
WHERE JSON_UNQUOTE(JSON_EXTRACT(`draft_document`, '$.type')) = 'doc';

UPDATE `cms_page_revisions`
SET `document` = JSON_SET(
    '{"type":"page","sections":[{"id":"hero","type":"hero"},{"id":"overview","type":"overview"},{"id":"related","type":"related"},{"id":"eligibility","type":"eligibility"},{"id":"documents","type":"documents"},{"id":"steps","type":"steps"},{"id":"timeline","type":"timeline"},{"id":"faqs","type":"faqs"},{"id":"reviews","type":"reviews"},{"id":"contact","type":"contact"}]}',
    '$.sections[1].text', JSON_OBJECT('document', JSON_EXTRACT(`document`, '$'), 'html', `html`)
)
WHERE JSON_UNQUOTE(JSON_EXTRACT(`document`, '$.type')) = 'doc';

ALTER TABLE `cms_pages` DROP COLUMN `draft_html`, DROP COLUMN `published_html`;
ALTER TABLE `cms_page_revisions` DROP COLUMN `html`;
