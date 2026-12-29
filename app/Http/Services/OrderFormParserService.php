<?php

namespace App\Http\Services;

use Carbon\Carbon;

class OrderFormParserService
{
    private const PRODUCT_SIZES = 'Moyenne|Mayenne|Moyene|Moyen|Mayen|Grande|Grand|Petite|Petit|Platters?|Medium|Med';

    private const SIZE_ALIASES = [
        'moyenne' => 'Moyenne',
        'mayenne' => 'Moyenne',
        'moyene' => 'Moyenne',
        'moyen' => 'Moyenne',
        'mayen' => 'Moyenne',
        'grande' => 'Grande',
        'grand' => 'Grande',
        'petite' => 'Petite',
        'petit' => 'Petite',
        'platter' => 'Platter',
        'platters' => 'Platter',
        'medium' => 'Medium',
        'med' => 'Medium',
    ];

    private const NUMBER_WORDS = [
        'a' => 1,
        'an' => 1,
        'one' => 1,
        'two' => 2,
        'three' => 3,
        'four' => 4,
        'five' => 5,
        'six' => 6,
        'seven' => 7,
        'eight' => 8,
        'nine' => 9,
        'ten' => 10,
    ];

    private const MONTHS_PATTERN = 'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';

    /**
     * Label aliases mapped to canonical field names.
     * Each entry is [alias, allowWithoutColon].
     */
    private const FIELD_LABELS = [
        ['Contact name', 'customer_name', true],
        ['Customer name', 'customer_name', true],
        ['Full name', 'customer_name', true],
        ['Receiver name', 'customer_name', true],
        ['Recipient name', 'customer_name', true],
        ['Name', 'customer_name', false],

        ['Contact number', 'contact_number', true],
        ['Contact no.', 'contact_number', true],
        ['Contact no', 'contact_number', true],
        ['Contact #', 'contact_number', true],
        ['Mobile number', 'contact_number', true],
        ['Mobile no.', 'contact_number', true],
        ['Mobile no', 'contact_number', true],
        ['Phone number', 'contact_number', true],
        ['Phone no.', 'contact_number', true],
        ['Phone no', 'contact_number', true],
        ['CP #', 'contact_number', true],
        ['CP no.', 'contact_number', true],
        ['CP no', 'contact_number', true],
        ['Phone', 'contact_number', false],

        ['Delivery address', 'delivery_address', true],
        ['Drop-off address', 'delivery_address', true],
        ['Drop off address', 'delivery_address', true],
        ['Drop-off', 'delivery_address', false],
        ['Drop off', 'delivery_address', false],
        ['Address', 'delivery_address', false],

        ['Box size/s', 'sizes', true],
        ['Box sizes', 'sizes', true],
        ['Box size', 'sizes', true],
        ['Size/s', 'sizes', true],
        ['Sizes', 'sizes', true],
        ['Size', 'sizes', false],
        ['Order/s', 'sizes', false],
        ['Orders', 'sizes', false],
        ['Order', 'sizes', false],

        ['Number of boxes', 'number_of_boxes', true],
        ['Number of box', 'number_of_boxes', true],
        ['No. of boxes', 'number_of_boxes', true],
        ['No of boxes', 'number_of_boxes', true],
        ['No. of box', 'number_of_boxes', true],
        ['No of box', 'number_of_boxes', true],
        ['Quantity', 'number_of_boxes', false],
        ['Qty', 'number_of_boxes', false],

        ['Date of delivery', 'delivery_date', true],
        ['Delivery date', 'delivery_date', true],
        ['Date of pick up', 'delivery_date', true],
        ['Date of pick-up', 'delivery_date', true],
        ['Date of pickup', 'delivery_date', true],
        ['Pick up date', 'delivery_date', true],
        ['Pick-up date', 'delivery_date', true],
        ['Pickup date', 'delivery_date', true],
        ['Date & time', 'delivery_date', true],
        ['Date and time', 'delivery_date', true],
        ['Date/time', 'delivery_date', true],
        ['Date', 'delivery_date', false],

        ['Time of delivery', 'delivery_time', true],
        ['Delivery time', 'delivery_time', true],
        ['Time of pick up', 'delivery_time', true],
        ['Time of pick-up', 'delivery_time', true],
        ['Time of pickup', 'delivery_time', true],
        ['Pick up time', 'delivery_time', true],
        ['Pick-up time', 'delivery_time', true],
        ['Pickup time', 'delivery_time', true],
        ['Time', 'delivery_time', false],

        ['Dedication (optional)', 'dedication', true],
        ['Note/Dedication', 'dedication', true],
        ['Card message', 'dedication', true],
        ['Dedication', 'dedication', false],
        ['Message', 'dedication', false],
        ['Note', 'dedication', false],

        ['Delivery via', 'delivery_details', true],
        ['Delivery method', 'delivery_details', true],
        ['Mode of delivery', 'delivery_details', true],
        ['Courier', 'delivery_details', false],
        ['MOD', 'delivery_details', false],

        ['Pick up pin', 'pickup_location', true],
        ['Pick-up pin', 'pickup_location', true],
        ['Pickup pin', 'pickup_location', true],
        ['Pick up location', 'pickup_location', true],
        ['Pick-up location', 'pickup_location', true],
        ['Pickup location', 'pickup_location', true],
        ['Pick up address', 'pickup_location', true],
        ['Pick-up address', 'pickup_location', true],
        ['Pickup address', 'pickup_location', true],
        ['Pick up at', 'pickup_location', false],
        ['Pick-up at', 'pickup_location', false],
        ['Pickup at', 'pickup_location', false],
        ['Pick up', 'pickup_location', false],
        ['Pick-up', 'pickup_location', false],
        ['Pickup', 'pickup_location', false],
    ];

    public function parse(string $text): array
    {
        $normalized = $this->normalizeText($text);
        $fields = $this->extractFields($normalized);

        if (empty($fields)) {
            $fields = $this->extractUnlabeledFields($normalized);
        }

        $customerName = $fields['customer_name'] ?? null;
        $contactNumber = $fields['contact_number'] ?? null;
        $deliveryAddress = $fields['delivery_address'] ?? null;
        $sizes = $fields['sizes'] ?? null;
        $numberOfBoxes = $fields['number_of_boxes'] ?? null;
        $deliveryDate = $fields['delivery_date'] ?? null;
        $deliveryTime = $fields['delivery_time'] ?? null;
        $dedication = $fields['dedication'] ?? null;
        $deliveryDetails = $fields['delivery_details'] ?? null;
        $pickupLocation = $fields['pickup_location'] ?? null;

        $deliveryDateText = $this->combineDateAndTimeText($deliveryDate, $deliveryTime);

        $items = $this->parseSizes($sizes, $numberOfBoxes);
        $items = $this->parseProductDates($deliveryDate, $items, $deliveryTime);
        $items = $this->parseProductDedications($dedication, $items);

        $deliveryMonths = $this->parseDeliveryMonths($deliveryDateText);

        if (empty($deliveryMonths)) {
            $deliveryMonths = array_values(array_unique(array_filter(array_map(function ($item) {
                if (empty($item['delivery_date'])) {
                    return null;
                }

                return Carbon::parse($item['delivery_date'])->format('F');
            }, $items))));
        }

        return [
            'customer' => [
                'name' => $customerName,
                'contact_number' => $contactNumber,
            ],
            'orders' => array_map(fn ($item) => [
                'product_name' => $item['size'],
                'quantity' => $item['quantity'],
                'delivery_date' => $item['delivery_date'] ?? null,
                'delivery_months' => $deliveryMonths,
                'delivery_date_text' => $deliveryDateText,
                'delivery_address' => $deliveryAddress,
                'dedication' => $item['dedication'] ?? null,
            ], $items),
            'delivery_method' => $this->parseDeliveryMethod(
                $deliveryDetails,
                $pickupLocation,
                $deliveryAddress,
                $deliveryDateText
            ),
            'pickup_location' => $pickupLocation,
        ];
    }

    private function normalizeText(string $text): string
    {
        if (function_exists('mb_check_encoding') && !mb_check_encoding($text, 'UTF-8')) {
            $converted = mb_convert_encoding($text, 'UTF-8', 'Windows-1252');
            if (is_string($converted)) {
                $text = $converted;
            }
        }

        $text = str_replace(["\r\n", "\r"], "\n", $text);
        $text = preg_replace('/[\x{200B}-\x{200D}\x{FEFF}]/u', '', $text) ?? $text;
        $text = preg_replace('/[\x{00A0}\x{2007}\x{202F}]/u', ' ', $text) ?? $text;

        return trim($text);
    }

    /**
     * Tokenize the entire form into known labeled sections in a single left-to-right pass.
     *
     * @return array<string, ?string>
     */
    private function extractFields(string $text): array
    {
        if ($text === '') {
            return [];
        }

        $entries = self::FIELD_LABELS;
        usort($entries, fn ($a, $b) => strlen($b[0]) <=> strlen($a[0]));

        $aliasToField = [];
        $allAliases = [];
        $unambiguousAliases = [];

        foreach ($entries as [$alias, $field, $allowWithoutColon]) {
            $aliasToField[strtolower($alias)] = $field;
            $escaped = preg_quote($alias, '/');
            $allAliases[] = $escaped;

            if ($allowWithoutColon) {
                $unambiguousAliases[] = $escaped;
            }
        }

        $prefix = '(?:(?:^|\s)[*•\-–—\p{So}\p{Sk}\x{FE0F}]*\s*|[\p{So}\x{FE0F}]+\s*)';
        $linePrefix = '(?:(?:^|\n)[ \t]*[*•\-–—\p{So}\p{Sk}\x{FE0F}]*[ \t]*)';
        $colonLabels = '(?:' . implode('|', $allAliases) . ')\s*:';
        $bareLabels = '(?:' . implode('|', $unambiguousAliases) . ')(?=\s|$)';
        $lineBareLabels = '(?:' . implode('|', $allAliases) . ')(?=[ \t]+\S)';

        $pattern = '/(?:'
            . $prefix . '(?<label>' . $colonLabels . '|' . $bareLabels . ')'
            . '|'
            . $linePrefix . '(?<line_label>' . $lineBareLabels . ')'
            . ')/iu';

        if (!preg_match_all($pattern, $text, $matches, PREG_OFFSET_CAPTURE)) {
            return [];
        }

        $tokens = [];
        $count = count($matches[0]);

        for ($i = 0; $i < $count; $i++) {
            $fullMatch = $matches[0][$i][0];
            $fullOffset = $matches[0][$i][1];
            $labelRaw = $matches['label'][$i][0] ?? '';
            if ($labelRaw === '' && isset($matches['line_label'][$i][0])) {
                $labelRaw = $matches['line_label'][$i][0];
            }

            $labelKey = strtolower(trim(rtrim($labelRaw, ':')));
            $field = $aliasToField[$labelKey] ?? null;

            if (!$field) {
                continue;
            }

            $tokens[] = [
                'field' => $field,
                'start' => $fullOffset,
                'value_start' => $fullOffset + strlen($fullMatch),
            ];
        }

        $fields = [];
        $tokenCount = count($tokens);

        for ($i = 0; $i < $tokenCount; $i++) {
            $field = $tokens[$i]['field'];
            $valueStart = $tokens[$i]['value_start'];
            $valueEnd = $tokens[$i + 1]['start'] ?? strlen($text);

            $rawValue = substr($text, $valueStart, $valueEnd - $valueStart);
            $cleanValue = preg_replace('/\s+/u', ' ', trim($rawValue));
            $cleanValue = $cleanValue !== '' ? $cleanValue : null;

            // Keep the first non-empty match for each canonical field.
            if (!isset($fields[$field]) && $cleanValue !== null) {
                $fields[$field] = $cleanValue;
            }
        }

        return $fields;
    }

    /**
     * Fallback parser for label-less order forms (one value per line), e.g.:
     *   Almira Perez
     *   09217102817
     *   Platter
     *   1
     *   December 31, 2026
     *
     * @return array<string, ?string>
     */
    private function extractUnlabeledFields(string $text): array
    {
        if ($text === '') {
            return [];
        }

        $rawLines = preg_split('/\n+/u', $text) ?: [];
        $lines = array_values(array_filter(array_map(
            fn ($line) => trim(preg_replace('/\s+/u', ' ', preg_replace('/^[•*\-–—]+\s*/u', '', trim($line)) ?? '') ?? ''),
            $rawLines
        ), fn ($line) => $line !== ''));

        if (empty($lines)) {
            return [];
        }

        $datePattern = '/(?:'
            . '\b(?:' . self::MONTHS_PATTERN . ')\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4}|\s*,\s*\d{2})?\b'
            . '|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:' . self::MONTHS_PATTERN . ')\.?(?:,?\s*\d{4}|\s*,\s*\d{2})?\b'
            . '|\b\d{4}-\d{1,2}-\d{1,2}\b'
            . '|\b\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}\b'
            . ')/i';

        $wordPattern = implode('|', array_keys(self::NUMBER_WORDS));

        $fields = [];
        $sizeLines = [];
        $unclassified = [];

        foreach ($lines as $line) {
            // Standalone phone number (e.g., 09217102817, +63 921 710 2817, 0921-710-2817).
            $digitsOnly = preg_replace('/\D+/', '', $line) ?? '';
            if (
                !isset($fields['contact_number'])
                && preg_match('/^[\d\s()+\-\.]+$/', $line)
                && strlen($digitsOnly) >= 10
                && strlen($digitsOnly) <= 13
            ) {
                $fields['contact_number'] = $line;
                continue;
            }

            // Product size line (e.g., Platter, 2 Grande, Mayenne size - PHP 1,400, Moyenne 8x7.5" box).
            $looksLikeStreetAddress = (bool) preg_match('/\b(?:st\.?|street|ave\.?|avenue|rd\.?|road|blvd\.?|mall|brgy\.?|barangay|subd\.?|village|city|phase|blk|block|lot|unit|tower|condo|bldg\.?|building|flr|floor)\b/i', $line);
            if (!$looksLikeStreetAddress && preg_match('/\b(?:' . self::PRODUCT_SIZES . ')\b/i', $line)) {
                $sizeLines[] = $line;
                continue;
            }

            // Skip standalone price lines (e.g., "PHP 1,400", "PHP 1400", "₱2,000").
            if (preg_match('/^(?:(?:\b(?:php|p(?=\s*\d))|₱)\s*\d+(?:,\d{3})*(?:\.\d{1,2})?|\b\d+(?:,\d{3})*(?:\.\d{1,2})?\s*(?:php|pesos?)\b)$/iu', $line)) {
                continue;
            }

            // Date (optionally with time on the same line).
            if (!isset($fields['delivery_date']) && preg_match($datePattern, $line)) {
                $fields['delivery_date'] = $line;
                continue;
            }

            // Standalone quantity line (e.g., 1, 2, two).
            if (
                !isset($fields['number_of_boxes'])
                && (
                    preg_match('/^\d{1,3}$/', $line)
                    || preg_match('/^(?:' . $wordPattern . ')$/i', $line)
                )
            ) {
                $fields['number_of_boxes'] = $line;
                continue;
            }

            // Standalone time line (e.g., 3pm, 4-6pm, 12nn, 16:00).
            if (
                !isset($fields['delivery_time'])
                && strlen($line) <= 20
                && $this->parseTime($line) !== null
            ) {
                $fields['delivery_time'] = $line;
                continue;
            }

            // Delivery method hint line (e.g., "Pick up", "Customer will book Lalamove").
            $lower = strtolower($line);
            if (
                !isset($fields['delivery_details'])
                && strlen($line) <= 40
                && (
                    $this->isCustomerBookedText($lower)
                    || $this->isPickupText($lower)
                    || $this->isStaffBookedText($lower)
                )
            ) {
                $fields['delivery_details'] = $line;
                continue;
            }

            $unclassified[] = $line;
        }

        if (!empty($sizeLines)) {
            $fields['sizes'] = implode("\n", $sizeLines);
        }

        // Guard against treating unrelated short messages as unlabeled orders.
        $structuredCount = 0;
        foreach (['contact_number', 'sizes', 'delivery_date'] as $key) {
            if (!empty($fields[$key])) {
                $structuredCount++;
            }
        }

        if ($structuredCount < 2) {
            return [];
        }

        foreach ($unclassified as $line) {
            $looksLikeAddress = (bool) preg_match('/\d|,|\b(?:st\.?|street|ave\.?|avenue|rd\.?|road|blvd\.?|brgy\.?|barangay|subd\.?|village|city|phase|blk|block|lot|unit|flr|floor)\b/i', $line);

            if (!isset($fields['customer_name']) && !$looksLikeAddress && strlen($line) <= 60) {
                $fields['customer_name'] = $line;
            } elseif (!isset($fields['delivery_address'])) {
                $fields['delivery_address'] = $line;
            }
        }

        return $fields;
    }

    private function parseSizes(?string $sizes, ?string $numberOfBoxes = null): array
    {
        if (!$sizes) {
            return [];
        }

        $normalized = str_replace(
            ['“', '”', '″', '‘', '’', '′'],
            ['"', '"', '"', "'", "'", "'"],
            $sizes
        );

        // Strip box dimensions (e.g., 8x7.5", 8 x 7.5 in, 10×10 box) so numbers inside
        // dimensions are never mistaken for quantities.
        $normalized = preg_replace(
            '/(?<![a-zA-Z0-9])\d+(?:\.\d+)?\s*(?:["\']|in(?:ch(?:es)?)?\.?|cm)?\s*[x×\*]\s*\d+(?:\.\d+)?\s*(?:["\']|in(?:ch(?:es)?)?\.?|cm)?(?:\s*box(?:es)?)?/iu',
            ' ',
            $normalized
        ) ?? $normalized;

        // Remove empty parentheses left over after stripping dimensions (e.g., "(8x7.5\")").
        $normalized = preg_replace('/\(\s*\)/', ' ', $normalized) ?? $normalized;

        // Strip currency / price amounts (e.g., "PHP 1,400", "PHP 1400", "₱1,400", "P950", "1,400 pesos", "1,400")
        // so prices are never mistaken for quantities.
        $normalized = preg_replace(
            '/(?:(?:\b(?:php|p(?=\s*\d))|₱)\s*\d+(?:,\d{3})*(?:\.\d{1,2})?|\b\d+(?:,\d{3})*(?:\.\d{1,2})?\s*(?:php|pesos?)\b)/iu',
            ' ',
            $normalized
        ) ?? $normalized;

        $normalized = preg_replace(
            '/\b\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?\b/',
            ' ',
            $normalized
        ) ?? $normalized;

        // Strip serving hints (e.g., "good for 4-6 pax", "serves 4", "4-6 persons").
        $normalized = preg_replace(
            '/\b(?:serves|good\s+for)\s+\d+(?:\s*[-–to]+\s*\d+)?(?:\s*(?:pax|persons?|people))?\b/iu',
            ' ',
            $normalized
        ) ?? $normalized;

        $normalized = preg_replace(
            '/\b\d+(?:\s*[-–to]+\s*\d+)?\s*(?:pax|persons?|people)\b/iu',
            ' ',
            $normalized
        ) ?? $normalized;

        if (!preg_match_all(
            '/\b(' . self::PRODUCT_SIZES . ')\b/i',
            $normalized,
            $sizeMatches,
            PREG_OFFSET_CAPTURE
        )) {
            return [];
        }

        $items = [];
        $cursor = 0;
        $matchCount = count($sizeMatches[0]);
        $wordPattern = implode('|', array_keys(self::NUMBER_WORDS));

        for ($i = 0; $i < $matchCount; $i++) {
            [$rawSize, $pos] = $sizeMatches[0][$i];
            $endPos = $pos + strlen($rawSize);
            $nextStart = $sizeMatches[0][$i + 1][1] ?? strlen($normalized);

            $before = substr($normalized, $cursor, $pos - $cursor);
            $after = substr($normalized, $endPos, $nextStart - $endPos);

            $quantity = null;
            $hasExplicitQty = false;

            // Format: 2 Moyenne, 2x Moyenne, 2 boxes of Moyenne, Two Moyenne, 2 - Moyenne
            if (preg_match(
                '/(?:^|[\s,(;&+]|\band\s+)(\d+)(?!\s*(?:st|nd|rd|th)\b)\s*(?:x|×|\*|pcs?\.?|pieces?|box(?:es)?)?\s*(?:of\s+|[-–:]\s*)?$/iu',
                $before,
                $qtyMatch
            )) {
                $qty = (int) $qtyMatch[1];
                if ($qty > 0) {
                    $quantity = $qty;
                    $hasExplicitQty = true;
                }
            } elseif (preg_match(
                '/(?:^|[\s,(;&+]|\band\s+)(' . $wordPattern . ')\s*(?:pcs?\.?|pieces?|box(?:es)?)?\s*(?:of\s+)?$/iu',
                $before,
                $qtyMatch
            )) {
                $quantity = self::NUMBER_WORDS[strtolower($qtyMatch[1])];
                $hasExplicitQty = true;
            }

            $cursor = $endPos;

            // Format: Moyenne 2, Moyenne x 2, Moyenne (2), Moyenne - 2 boxes, Moyenne Number of boxes 1
            if (!$hasExplicitQty && preg_match(
                '/^\s*(?:box(?:es)?\s*)?(?:number\s+of\s+box(?:es)?\s*:?\s*|no\.?\s+of\s+box(?:es)?\s*:?\s*|qty\s*:?\s*|quantity\s*:?\s*|x|×|\*|:|-|–|\()?[\s]*(\d+)(?!\s*(?:st|nd|rd|th)\b)(?:\s*(?:x|×|pcs?\.?|pieces?|box(?:es)?))?\s*\)?/iu',
                $after,
                $qtyMatch,
                PREG_OFFSET_CAPTURE
            )) {
                $qty = (int) $qtyMatch[1][0];
                if ($qty > 0) {
                    $quantity = $qty;
                    $hasExplicitQty = true;
                    // Advance past the consumed trailing quantity so the next item cannot reuse it.
                    $cursor = $endPos + strlen($qtyMatch[0][0]);
                }
            }

            $items[] = [
                'size' => $this->canonicalizeSize($rawSize),
                'quantity' => $quantity ?? 1,
                'has_explicit_quantity' => $hasExplicitQty,
                'delivery_date' => null,
                'dedication' => null,
            ];
        }

        // Apply separate "Number of boxes" field when there is a single item without an explicit quantity.
        $parsedBoxCount = $this->parseQuantityValue($numberOfBoxes);

        if ($parsedBoxCount !== null && count($items) === 1 && !$items[0]['has_explicit_quantity']) {
            $items[0]['quantity'] = $parsedBoxCount;
            $items[0]['has_explicit_quantity'] = true;
        }

        return array_map(function ($item) {
            unset($item['has_explicit_quantity']);

            return $item;
        }, $items);
    }

    private function canonicalizeSize(string $rawSize): string
    {
        $key = strtolower(trim($rawSize));

        return self::SIZE_ALIASES[$key] ?? ucfirst($key);
    }

    private function parseQuantityValue(?string $value): ?int
    {
        if (!$value) {
            return null;
        }

        if (preg_match('/\b(\d+)\b/', $value, $match)) {
            $qty = (int) $match[1];

            return $qty > 0 ? $qty : null;
        }

        $wordPattern = implode('|', array_keys(self::NUMBER_WORDS));

        if (preg_match('/\b(' . $wordPattern . ')\b/i', $value, $match)) {
            return self::NUMBER_WORDS[strtolower($match[1])];
        }

        return null;
    }

    private function combineDateAndTimeText(?string $dateText, ?string $timeText): ?string
    {
        if (!$dateText && !$timeText) {
            return null;
        }

        if ($dateText && !$timeText) {
            return $dateText;
        }

        if (!$dateText && $timeText) {
            return $timeText;
        }

        return $dateText . ' ' . $timeText;
    }

    private function parseProductDates(?string $dateText, array $items, ?string $separateTimeText = null): array
    {
        if (!$dateText || empty($items)) {
            return $items;
        }

        $datePattern = '(?:'
            . '\b(?:' . self::MONTHS_PATTERN . ')\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4}|\s*,\s*\d{2})?\b'
            . '|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:' . self::MONTHS_PATTERN . ')\.?(?:,?\s*\d{4}|\s*,\s*\d{2})?\b'
            . '|\b\d{4}-\d{1,2}-\d{1,2}\b'
            . '|\b\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}\b'
            . ')';

        preg_match_all(
            '/' . $datePattern . '/i',
            $dateText,
            $matches,
            PREG_OFFSET_CAPTURE
        );

        if (empty($matches[0])) {
            return $items;
        }

        $defaultTime = $this->parseTime($separateTimeText) ?? $this->parseTime($dateText);

        if (count($items) === 1) {
            $formattedDate = $this->formatDate($matches[0][0][0]);

            if ($formattedDate) {
                $items[0]['delivery_date'] = $this->attachTime($formattedDate, $defaultTime);
            }

            return $items;
        }

        $explicitDates = [];
        $explicitTimes = [];
        $fallbackTime = $this->parseTime($separateTimeText);

        // Find product-specific assignments before each date (e.g., "Moyenne is Dec 24").
        foreach ($matches[0] as $matchIndex => [$date, $position]) {
            $beforeDate = substr($dateText, 0, $position);
            $nextPosition = $matches[0][$matchIndex + 1][1] ?? strlen($dateText);
            $afterDate = substr(
                $dateText,
                $position + strlen($date),
                $nextPosition - ($position + strlen($date))
            );
            $segmentTime = $this->parseTime($afterDate) ?? $fallbackTime;

            foreach ($items as $index => $item) {
                $product = preg_quote($item['size'], '/');

                if (preg_match(
                    '/\b' . $product . '\s+(?:is|are|will\s+be|:|-|–)\s*$/iu',
                    $beforeDate
                )) {
                    $explicitDates[$index] = $this->formatDate($date);
                    $explicitTimes[$index] = $segmentTime;
                }
            }
        }

        // Apply general date assignments (e.g., "Dec 24 for Moyenne").
        foreach ($matches[0] as $index => [$date, $position]) {
            $nextPosition = $matches[0][$index + 1][1] ?? strlen($dateText);

            $segment = substr(
                $dateText,
                $position + strlen($date),
                $nextPosition - ($position + strlen($date))
            );

            $formattedDate = $this->formatDate($date);

            if (!$formattedDate) {
                continue;
            }

            $segmentTime = $this->parseTime($segment) ?? $fallbackTime;

            foreach ($items as $itemIndex => $item) {
                $product = preg_quote($item['size'], '/');

                if (
                    preg_match('/\b' . $product . '\b/i', $segment) &&
                    (
                        !isset($explicitDates[$itemIndex]) ||
                        $explicitDates[$itemIndex] === $formattedDate
                    )
                ) {
                    $items[$itemIndex]['delivery_date'] = $this->attachTime(
                        $formattedDate,
                        $segmentTime
                    );
                }
            }
        }

        // Explicit assignments always take priority.
        foreach ($explicitDates as $index => $date) {
            if ($date) {
                $items[$index]['delivery_date'] = $this->attachTime(
                    $date,
                    $explicitTimes[$index] ?? $fallbackTime
                );
            }
        }

        // If a single date was provided without naming specific products, apply it to all items.
        if (count($matches[0]) === 1) {
            $formattedDate = $this->formatDate($matches[0][0][0]);

            if ($formattedDate) {
                $value = $this->attachTime($formattedDate, $defaultTime);

                foreach ($items as $index => $item) {
                    if (empty($item['delivery_date'])) {
                        $items[$index]['delivery_date'] = $value;
                    }
                }
            }
        }

        return $items;
    }

    private function attachTime(string $date, ?string $time): string
    {
        return $time ? $date . 'T' . $time : $date;
    }

    private function parseTime(?string $text): ?string
    {
        if (!$text) {
            return null;
        }

        // Named midday/midnight shorthand (e.g., "12nn", "12 noon", "12mn", "12 midnight").
        if (preg_match('/(?<![\d\/:-])(\d{1,2})\s*(?:nn|noon)\b/i', $text, $match) && (int) $match[1] === 12) {
            return '12:00';
        }

        if (preg_match('/(?<![\d\/:-])(\d{1,2})\s*(?:mn|midnight)\b/i', $text, $match) && (int) $match[1] === 12) {
            return '00:00';
        }

        // 12-hour format with AM/PM (supports ranges like "4-6pm" -> start time 16:00).
        if (preg_match(
            '/(?<![\d\/:-])(\d{1,2})(?:[:.](\d{2}))?\s*(?:[-–]\s*\d{1,2}(?:[:.]\d{2})?\s*)?(a\.?m\.?|p\.?m\.?)(?![a-zA-Z0-9])/i',
            $text,
            $match
        )) {
            $hour = (int) $match[1];
            $minute = isset($match[2]) && $match[2] !== '' ? (int) $match[2] : 0;
            $meridian = strtolower(str_replace('.', '', $match[3]));

            if ($hour < 1 || $hour > 12 || $minute < 0 || $minute > 59) {
                return null;
            }

            if ($meridian === 'pm' && $hour < 12) {
                $hour += 12;
            } elseif ($meridian === 'am' && $hour === 12) {
                $hour = 0;
            }

            return sprintf('%02d:%02d', $hour, $minute);
        }

        // 24-hour format (e.g., "16:00", "09:30").
        if (preg_match('/(?<![\d\/:-])([01]?\d|2[0-3]):([0-5]\d)(?![\d\/:-])/', $text, $match)) {
            return sprintf('%02d:%02d', (int) $match[1], (int) $match[2]);
        }

        return null;
    }

    private function parseProductDedications(?string $dedicationText, array $items): array
    {
        if (!$dedicationText || empty($items)) {
            return $items;
        }

        $dedicationText = trim($dedicationText);
        $assignedAny = false;

        if (preg_match_all(
            '/(?:^|\s)for\s+(?:the\s+)?(.+?)(?=\s+for\s+(?:the\s+)?|$)/i',
            $dedicationText,
            $clauses
        )) {
            foreach ($clauses[1] as $clause) {
                $mentionedProducts = [];
                $lastProductPosition = -1;

                foreach ($items as $index => $item) {
                    $product = preg_quote($item['size'], '/');

                    if (preg_match(
                        '/\b' . $product . '\b/i',
                        $clause,
                        $match,
                        PREG_OFFSET_CAPTURE
                    )) {
                        $mentionedProducts[] = $index;

                        $lastProductPosition = max(
                            $lastProductPosition,
                            $match[0][1] + strlen($match[0][0])
                        );
                    }
                }

                if (!$mentionedProducts || $lastProductPosition < 0) {
                    continue;
                }

                $dedication = trim(
                    substr($clause, $lastProductPosition),
                    " \t\n\r\0\x0B:,-"
                );

                if ($dedication === '') {
                    continue;
                }

                foreach ($mentionedProducts as $index) {
                    $items[$index]['dedication'] = $dedication;
                    $assignedAny = true;
                }
            }
        }

        // For a single product, if no product-specific "for <size>" clause matched,
        // assign the entire dedication (even if it contains the word "for", e.g., "Thank you for everything!").
        if (count($items) === 1 && !$assignedAny) {
            $items[0]['dedication'] = $dedicationText;
        }

        return $items;
    }

    private function formatDate(?string $date): ?string
    {
        if (!$date) {
            return null;
        }

        $date = trim(strtolower($date));
        $date = preg_replace('/(\d+)(st|nd|rd|th)\b/', '$1', $date) ?? $date;
        $date = preg_replace('/\bof\b/', ' ', $date) ?? $date;
        $date = preg_replace('/\bsept\.?\b/', 'sep', $date) ?? $date;
        $date = str_replace('.', '', $date);
        $date = preg_replace('/\s*,\s*/', ', ', $date) ?? $date;
        $date = preg_replace('/\s+/', ' ', trim($date)) ?? $date;

        $formats = [
            'F j Y',
            'F j, Y',
            'M j Y',
            'M j, Y',
            'F j, y',
            'M j, y',
            'j F Y',
            'j F, Y',
            'j M Y',
            'j M, Y',
            'Y-m-d',
            'm/d/Y',
            'n/j/Y',
            'd/m/Y',
            'j/n/Y',
            'm/d/y',
            'n/j/y',
            'd/m/y',
            'j/n/y',
            'm-d-Y',
            'd-m-Y',
            'm-d-y',
            'd-m-y',
            'F j',
            'M j',
            'j F',
            'j M',
        ];

        foreach ($formats as $format) {
            $hasYear = str_contains($format, 'Y') || str_contains($format, 'y');
            $input = $hasYear ? $date : $date . ' ' . now()->year;
            $parseFormat = $hasYear ? '!' . $format : '!' . $format . ' Y';

            try {
                $parsed = Carbon::createFromFormat($parseFormat, $input);

                $errors = Carbon::getLastErrors();

                if (!$parsed || ($errors && (
                    $errors['warning_count'] > 0 ||
                    $errors['error_count'] > 0
                ))) {
                    continue;
                }

                if (strtolower($parsed->format(
                    $hasYear ? $format : $format . ' Y'
                )) !== strtolower($input)) {
                    continue;
                }

                if (!$hasYear && $parsed->isBefore(today())) {
                    $parsed->addYear();
                }

                return $parsed->format('Y-m-d');
            } catch (\Throwable $e) {
                continue;
            }
        }

        return null;
    }

    private function parseDeliveryMethod(
        ?string $details,
        ?string $pickupLocation = null,
        ?string $deliveryAddress = null,
        ?string $deliveryDateText = null
    ): string {
        $detailsLower = strtolower($details ?? '');

        if ($detailsLower !== '') {
            if ($this->isCustomerBookedText($detailsLower)) {
                return 'customer_booked';
            }

            if ($this->isPickupText($detailsLower)) {
                return 'pickup';
            }

            if ($this->isStaffBookedText($detailsLower)) {
                return 'staff_booked';
            }
        }

        // Check date/pickup text for explicit booking/pickup instructions when no "Delivery via" is given.
        $secondaryHints = strtolower(trim(($pickupLocation ?? '') . ' ' . ($deliveryDateText ?? '')));

        if ($secondaryHints !== '' && $this->isCustomerBookedText($secondaryHints)) {
            return 'customer_booked';
        }

        if ($deliveryDateText && !$deliveryAddress && $this->isPickupText(strtolower($deliveryDateText))) {
            return 'pickup';
        }

        // A pickup pin without a delivery address or delivery courier instruction indicates pickup.
        if ($pickupLocation && !$deliveryAddress) {
            return 'pickup';
        }

        return 'staff_booked';
    }

    private function isCustomerBookedText(string $text): bool
    {
        return (bool) preg_match(
            '/\b(customer\s+(?:will\s+|to\s+)?book(?:ing)?|client\s+(?:will\s+)?book(?:ing)?|buyer\s+(?:will\s+)?book(?:ing)?|i(?:\s*\'?\s*ll|\s+will)\s+book|will\s+book\s+(?:my\s+)?own|self[\s-]*book(?:ed|ing)?|own\s+(?:courier|booking|rider|lalamove|grab)|book\s+(?:my\s+)?own)\b/i',
            $text
        );
    }

    private function isStaffBookedText(string $text): bool
    {
        return (bool) preg_match(
            '/\b(you\s+book|we\s+book|staff\s+book(?:ed|ing)?|seller\s+book(?:ed|ing)?|store\s+book(?:ed|ing)?|please\s+book|pls\.?\s+book|paki[\s-]*book|pa[\s-]*book)\b/i',
            $text
        );
    }

    private function isPickupText(string $text): bool
    {
        return (bool) preg_match('/\b(pick[\s-]*up|self[\s-]*pick[\s-]*up)\b/i', $text);
    }

    private function parseDeliveryMonths(?string $dateText): array
    {
        if (!$dateText) {
            return [];
        }

        $months = [
            'january' => 'January',
            'jan' => 'January',
            'february' => 'February',
            'feb' => 'February',
            'march' => 'March',
            'mar' => 'March',
            'april' => 'April',
            'apr' => 'April',
            'may' => 'May',
            'june' => 'June',
            'jun' => 'June',
            'july' => 'July',
            'jul' => 'July',
            'august' => 'August',
            'aug' => 'August',
            'september' => 'September',
            'sept' => 'September',
            'sep' => 'September',
            'october' => 'October',
            'oct' => 'October',
            'november' => 'November',
            'nov' => 'November',
            'december' => 'December',
            'dec' => 'December',
        ];

        preg_match_all(
            '/\b(' . implode('|', array_keys($months)) . ')\b/i',
            $dateText,
            $matches
        );

        return array_values(array_unique(array_map(
            fn ($month) => $months[strtolower($month)],
            $matches[1]
        )));
    }
}
