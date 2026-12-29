-- Starting reference data. Everything can be edited in the admin dashboard afterwards.
-- Only India is switched on; the admin chooses which destinations are offered.
INSERT INTO `countries` (`id`, `name`, `iso_code`, `is_active`, `updated_at`) VALUES
(UUID(), 'Afghanistan', 'AF', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Åland Islands', 'AX', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Albania', 'AL', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Algeria', 'DZ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'American Samoa', 'AS', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Andorra', 'AD', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Angola', 'AO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Anguilla', 'AI', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Antarctica', 'AQ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Antigua & Barbuda', 'AG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Argentina', 'AR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Armenia', 'AM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Aruba', 'AW', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Australia', 'AU', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Austria', 'AT', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Azerbaijan', 'AZ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Bahamas', 'BS', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Bahrain', 'BH', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Bangladesh', 'BD', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Barbados', 'BB', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Belarus', 'BY', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Belgium', 'BE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Belize', 'BZ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Benin', 'BJ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Bermuda', 'BM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Bhutan', 'BT', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Bolivia', 'BO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Caribbean Netherlands', 'BQ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Bosnia & Herzegovina', 'BA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Botswana', 'BW', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Bouvet Island', 'BV', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Brazil', 'BR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'British Indian Ocean Territory', 'IO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Brunei', 'BN', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Bulgaria', 'BG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Burkina Faso', 'BF', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Burundi', 'BI', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Cape Verde', 'CV', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Cambodia', 'KH', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Cameroon', 'CM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Canada', 'CA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Cayman Islands', 'KY', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Central African Republic', 'CF', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Chad', 'TD', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Chile', 'CL', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'China', 'CN', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Christmas Island', 'CX', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Cocos (Keeling) Islands', 'CC', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Colombia', 'CO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Comoros', 'KM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Congo - Brazzaville', 'CG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Congo - Kinshasa', 'CD', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Cook Islands', 'CK', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Costa Rica', 'CR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Côte d’Ivoire', 'CI', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Croatia', 'HR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Cuba', 'CU', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Curaçao', 'CW', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Cyprus', 'CY', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Czechia', 'CZ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Denmark', 'DK', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Djibouti', 'DJ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Dominica', 'DM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Dominican Republic', 'DO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Ecuador', 'EC', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Egypt', 'EG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'El Salvador', 'SV', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Equatorial Guinea', 'GQ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Eritrea', 'ER', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Estonia', 'EE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Eswatini', 'SZ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Ethiopia', 'ET', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Falkland Islands', 'FK', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Faroe Islands', 'FO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Fiji', 'FJ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Finland', 'FI', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'France', 'FR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'French Guiana', 'GF', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'French Polynesia', 'PF', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'French Southern Territories', 'TF', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Gabon', 'GA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Gambia', 'GM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Georgia', 'GE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Germany', 'DE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Ghana', 'GH', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Gibraltar', 'GI', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Greece', 'GR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Greenland', 'GL', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Grenada', 'GD', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Guadeloupe', 'GP', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Guam', 'GU', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Guatemala', 'GT', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Guernsey', 'GG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Guinea', 'GN', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Guinea-Bissau', 'GW', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Guyana', 'GY', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Haiti', 'HT', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Heard & McDonald Islands', 'HM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Vatican City', 'VA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Honduras', 'HN', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Hong Kong SAR China', 'HK', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Hungary', 'HU', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Iceland', 'IS', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'India', 'IN', true, CURRENT_TIMESTAMP(3)),
(UUID(), 'Indonesia', 'ID', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Iran', 'IR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Iraq', 'IQ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Ireland', 'IE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Isle of Man', 'IM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Israel', 'IL', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Italy', 'IT', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Jamaica', 'JM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Japan', 'JP', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Jersey', 'JE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Jordan', 'JO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Kazakhstan', 'KZ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Kenya', 'KE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Kiribati', 'KI', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'North Korea', 'KP', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'South Korea', 'KR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Kuwait', 'KW', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Kyrgyzstan', 'KG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Laos', 'LA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Latvia', 'LV', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Lebanon', 'LB', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Lesotho', 'LS', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Liberia', 'LR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Libya', 'LY', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Liechtenstein', 'LI', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Lithuania', 'LT', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Luxembourg', 'LU', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Macao SAR China', 'MO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Madagascar', 'MG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Malawi', 'MW', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Malaysia', 'MY', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Maldives', 'MV', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Mali', 'ML', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Malta', 'MT', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Marshall Islands', 'MH', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Martinique', 'MQ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Mauritania', 'MR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Mauritius', 'MU', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Mayotte', 'YT', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Mexico', 'MX', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Micronesia', 'FM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Moldova', 'MD', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Monaco', 'MC', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Mongolia', 'MN', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Montenegro', 'ME', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Montserrat', 'MS', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Morocco', 'MA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Mozambique', 'MZ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Myanmar (Burma)', 'MM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Namibia', 'NA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Nauru', 'NR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Nepal', 'NP', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Netherlands', 'NL', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'New Caledonia', 'NC', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'New Zealand', 'NZ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Nicaragua', 'NI', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Niger', 'NE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Nigeria', 'NG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Niue', 'NU', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Norfolk Island', 'NF', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'North Macedonia', 'MK', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Northern Mariana Islands', 'MP', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Norway', 'NO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Oman', 'OM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Pakistan', 'PK', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Palau', 'PW', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Palestinian Territories', 'PS', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Panama', 'PA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Papua New Guinea', 'PG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Paraguay', 'PY', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Peru', 'PE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Philippines', 'PH', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Pitcairn Islands', 'PN', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Poland', 'PL', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Portugal', 'PT', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Puerto Rico', 'PR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Qatar', 'QA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Réunion', 'RE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Romania', 'RO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Russia', 'RU', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Rwanda', 'RW', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'St. Barthélemy', 'BL', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'St. Helena', 'SH', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'St. Kitts & Nevis', 'KN', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'St. Lucia', 'LC', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'St. Martin', 'MF', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'St. Pierre & Miquelon', 'PM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'St. Vincent & Grenadines', 'VC', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Samoa', 'WS', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'San Marino', 'SM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'São Tomé & Príncipe', 'ST', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Saudi Arabia', 'SA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Senegal', 'SN', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Serbia', 'RS', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Seychelles', 'SC', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Sierra Leone', 'SL', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Singapore', 'SG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Sint Maarten', 'SX', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Slovakia', 'SK', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Slovenia', 'SI', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Solomon Islands', 'SB', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Somalia', 'SO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'South Africa', 'ZA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'South Georgia & South Sandwich Islands', 'GS', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'South Sudan', 'SS', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Spain', 'ES', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Sri Lanka', 'LK', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Sudan', 'SD', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Suriname', 'SR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Svalbard & Jan Mayen', 'SJ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Sweden', 'SE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Switzerland', 'CH', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Syria', 'SY', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Taiwan', 'TW', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Tajikistan', 'TJ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Tanzania', 'TZ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Thailand', 'TH', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Timor-Leste', 'TL', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Togo', 'TG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Tokelau', 'TK', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Tonga', 'TO', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Trinidad & Tobago', 'TT', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Tunisia', 'TN', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Türkiye', 'TR', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Turkmenistan', 'TM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Turks & Caicos Islands', 'TC', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Tuvalu', 'TV', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Uganda', 'UG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Ukraine', 'UA', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'United Arab Emirates', 'AE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'United Kingdom', 'GB', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'United States', 'US', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'U.S. Outlying Islands', 'UM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Uruguay', 'UY', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Uzbekistan', 'UZ', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Vanuatu', 'VU', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Venezuela', 'VE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Vietnam', 'VN', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'British Virgin Islands', 'VG', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'U.S. Virgin Islands', 'VI', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Wallis & Futuna', 'WF', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Western Sahara', 'EH', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Yemen', 'YE', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Zambia', 'ZM', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'Zimbabwe', 'ZW', false, CURRENT_TIMESTAMP(3));

INSERT INTO `states` (`id`, `country_id`, `name`, `updated_at`)
SELECT UUID(), `countries`.`id`, `names`.`name`, CURRENT_TIMESTAMP(3)
FROM `countries`
JOIN (
  SELECT 'Andhra Pradesh' AS `name` UNION ALL
  SELECT 'Arunachal Pradesh' UNION ALL
  SELECT 'Assam' UNION ALL
  SELECT 'Bihar' UNION ALL
  SELECT 'Chhattisgarh' UNION ALL
  SELECT 'Goa' UNION ALL
  SELECT 'Gujarat' UNION ALL
  SELECT 'Haryana' UNION ALL
  SELECT 'Himachal Pradesh' UNION ALL
  SELECT 'Jharkhand' UNION ALL
  SELECT 'Karnataka' UNION ALL
  SELECT 'Kerala' UNION ALL
  SELECT 'Madhya Pradesh' UNION ALL
  SELECT 'Maharashtra' UNION ALL
  SELECT 'Manipur' UNION ALL
  SELECT 'Meghalaya' UNION ALL
  SELECT 'Mizoram' UNION ALL
  SELECT 'Nagaland' UNION ALL
  SELECT 'Odisha' UNION ALL
  SELECT 'Punjab' UNION ALL
  SELECT 'Rajasthan' UNION ALL
  SELECT 'Sikkim' UNION ALL
  SELECT 'Tamil Nadu' UNION ALL
  SELECT 'Telangana' UNION ALL
  SELECT 'Tripura' UNION ALL
  SELECT 'Uttar Pradesh' UNION ALL
  SELECT 'Uttarakhand' UNION ALL
  SELECT 'West Bengal' UNION ALL
  SELECT 'Andaman and Nicobar Islands' UNION ALL
  SELECT 'Chandigarh' UNION ALL
  SELECT 'Dadra and Nagar Haveli and Daman and Diu' UNION ALL
  SELECT 'Delhi' UNION ALL
  SELECT 'Jammu and Kashmir' UNION ALL
  SELECT 'Ladakh' UNION ALL
  SELECT 'Lakshadweep' UNION ALL
  SELECT 'Puducherry'
) AS `names`
WHERE `countries`.`iso_code` = 'IN';

INSERT INTO `legalization_categories` (`id`, `name`, `description`, `sort_order`, `updated_at`) VALUES
(UUID(), 'Educational Documents', 'Degrees, diplomas, mark sheets and school certificates.', 1, CURRENT_TIMESTAMP(3)),
(UUID(), 'Personal Documents', 'Birth, marriage and other papers about a person.', 2, CURRENT_TIMESTAMP(3)),
(UUID(), 'Commercial Documents', 'Papers issued by or for a company.', 3, CURRENT_TIMESTAMP(3)),
(UUID(), 'Overseas Documents', 'Documents issued outside India.', 4, CURRENT_TIMESTAMP(3));

-- Drafts, so the admin can check the wording and prices before publishing.
INSERT INTO `legalization_services` (`id`, `name`, `slug`, `category_id`, `icon`, `summary`, `sort_order`, `updated_at`)
SELECT UUID(), `new`.`name`, `new`.`slug`, `legalization_categories`.`id`, `new`.`icon`, `new`.`summary`, `new`.`sort_order`, CURRENT_TIMESTAMP(3)
FROM (
  SELECT 'Bank Statement' AS `name`, 'bank-statement' AS `slug`, 'Personal Documents' AS `category`, 'landmark' AS `icon`, 'Get your bank statement certified for use in another country.' AS `summary`, 1 AS `sort_order` UNION ALL
  SELECT 'Birth Certificate', 'birth-certificate', 'Personal Documents', 'baby', 'Get your birth certificate certified for use in another country.', 2 UNION ALL
  SELECT 'Board Resolution', 'board-resolution', 'Commercial Documents', 'gavel', 'Get your board resolution certified for use in another country.', 3 UNION ALL
  SELECT 'Certificate of No Impediment', 'certificate-of-no-impediment', 'Personal Documents', 'heart', 'Get your certificate of no impediment certified for use in another country.', 4 UNION ALL
  SELECT 'Commercial Document', 'commercial-document', 'Commercial Documents', 'briefcase', 'Get your commercial documents certified for use in another country.', 5 UNION ALL
  SELECT 'Death Certificate', 'death-certificate', 'Personal Documents', 'file', 'Get a death certificate certified for use in another country.', 6 UNION ALL
  SELECT 'Degree Certificate', 'degree-certificate', 'Educational Documents', 'graduation-cap', 'Get your degree certificate certified for use in another country.', 7 UNION ALL
  SELECT 'Divorce Decree', 'divorce-decree', 'Personal Documents', 'scale', 'Get your divorce decree certified for use in another country.', 8 UNION ALL
  SELECT 'Driving License', 'driving-license', 'Personal Documents', 'car', 'Get your driving license certified for use in another country.', 9 UNION ALL
  SELECT 'GKS Scholarship', 'gks-scholarship', 'Educational Documents', 'award', 'Get your documents for the GKS scholarship certified for use in another country.', 10 UNION ALL
  SELECT 'GST Certificate', 'gst-certificate', 'Commercial Documents', 'receipt', 'Get your GST certificate certified for use in another country.', 11 UNION ALL
  SELECT 'Incorporation Certificate', 'incorporation-certificate', 'Commercial Documents', 'building', 'Get your incorporation certificate certified for use in another country.', 12 UNION ALL
  SELECT 'Diploma Certificate', 'diploma-certificate', 'Educational Documents', 'graduation-cap', 'Get your diploma certificate certified for use in another country.', 13 UNION ALL
  SELECT 'Marriage Certificate', 'marriage-certificate', 'Personal Documents', 'heart', 'Get your marriage certificate certified for use in another country.', 14 UNION ALL
  SELECT 'Medical Certificate', 'medical-certificate', 'Personal Documents', 'stethoscope', 'Get your medical certificate certified for use in another country.', 15 UNION ALL
  SELECT 'Memorandum of Association', 'memorandum-of-association', 'Commercial Documents', 'briefcase', 'Get your memorandum of association certified for use in another country.', 16 UNION ALL
  SELECT 'No Objection Certificate', 'no-objection-certificate', 'Personal Documents', 'file-check', 'Get your no objection certificate certified for use in another country.', 17 UNION ALL
  SELECT 'One and the Same Person Affidavit', 'one-and-the-same-person-affidavit', 'Personal Documents', 'user', 'Get your one and the same person affidavit certified for use in another country.', 18 UNION ALL
  SELECT 'Passport', 'passport', 'Personal Documents', 'globe', 'Get your passport copy certified for use in another country.', 19 UNION ALL
  SELECT 'Police Clearance Certificate', 'police-clearance-certificate', 'Personal Documents', 'shield', 'Get your police clearance certificate certified for use in another country.', 20 UNION ALL
  SELECT 'Power of Attorney', 'power-of-attorney', 'Personal Documents', 'pen', 'Get your power of attorney certified for use in another country.', 21 UNION ALL
  SELECT 'SSLC and HSC', 'sslc-and-hsc', 'Educational Documents', 'school', 'Get your SSLC and HSC certificates certified for use in another country.', 22 UNION ALL
  SELECT 'Single Status Certificate', 'single-status-certificate', 'Personal Documents', 'user', 'Get your single status certificate certified for use in another country.', 23 UNION ALL
  SELECT 'Same Name Certificate for Italian DOV', 'same-name-certificate-for-italian-dov', 'Personal Documents', 'file-check', 'Get your same name certificate for an Italian DOV certified for use in another country.', 24 UNION ALL
  SELECT 'Transcript', 'transcript', 'Educational Documents', 'scroll', 'Get your academic transcript certified for use in another country.', 25 UNION ALL
  SELECT 'Unmarried Certificate', 'unmarried-certificate', 'Personal Documents', 'user', 'Get your unmarried certificate certified for use in another country.', 26 UNION ALL
  SELECT 'FBI Background Check', 'fbi-background-check', 'Overseas Documents', 'shield', 'Get your FBI background check certified for use in another country.', 27 UNION ALL
  SELECT 'UK Documents', 'uk-documents', 'Overseas Documents', 'globe', 'Get documents issued in the United Kingdom certified for use in another country.', 28 UNION ALL
  SELECT 'US Documents', 'us-documents', 'Overseas Documents', 'globe', 'Get documents issued in the United States certified for use in another country.', 29 UNION ALL
  SELECT 'US Birth Certificate', 'us-birth-certificate', 'Overseas Documents', 'baby', 'Get your US birth certificate certified for use in another country.', 30 UNION ALL
  SELECT 'Delaware Incorporation Apostille', 'delaware-incorporation-apostille', 'Overseas Documents', 'building', 'Get your Delaware incorporation papers certified for use in another country.', 31
) AS `new`
JOIN `legalization_categories` ON `legalization_categories`.`name` = `new`.`category`;

UPDATE `legalization_services` AS `nested`
JOIN `legalization_services` AS `main` ON `main`.`slug` = 'us-documents'
SET `nested`.`parent_id` = `main`.`id`
WHERE `nested`.`slug` IN ('fbi-background-check', 'us-birth-certificate', 'delaware-incorporation-apostille');

INSERT INTO `legalization_page_sections` (`id`, `service_id`, `type`, `heading`, `body`, `items`, `updated_at`) VALUES
(UUID(), NULL, 'INTRO', 'Apostille, attestation and document legalization', 'Get your documents ready to be used in another country.', '[]', CURRENT_TIMESTAMP(3));

-- Emails are off until the admin turns them on.
INSERT INTO `legalization_notifications` (`id`, `event`, `subject`, `body`, `is_active`, `updated_at`) VALUES
(UUID(), 'ENQUIRY_TEAM', 'New enquiry from {{name}}', 'Name: {{name}}\nEmail: {{email}}\nPhone: {{phone}}\nService: {{service}}\n\n{{message}}', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'ENQUIRY_CUSTOMER', 'We received your enquiry', 'Hello {{name}},\n\nThank you for contacting Globalwayz. We have received your enquiry and will reply by email.', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'APPLICATION_CREATED', 'Your application {{reference}}', 'Hello {{name}},\n\nWe have opened your application for {{service}}. Your reference is {{reference}}.', false, CURRENT_TIMESTAMP(3)),
(UUID(), 'APPLICATION_UPDATED', 'Update on your application {{reference}}', 'Hello {{name}},\n\nYour application for {{service}} is now: {{status}}.\n\n{{note}}', false, CURRENT_TIMESTAMP(3));
