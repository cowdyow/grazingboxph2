<?php

namespace App\Http\Services;

use Carbon\Carbon;

class OrderFormParserService
{
    public function parse(string $text): array
    {
        $text = preg_replace('/\s+/', ' ', trim($text));

        $customerName = $this->extract($text, 'Contact name', [
            'Contact number',
        ]);

        $contactNumber = $this->extract($text, 'Contact number', [
            'Delivery address',
        ]);

        $deliveryAddress = $this->extract($text, 'Delivery address', [
            'Size/s',
            'Sizes',
        ]);

        $sizes = $this->extract($text, 'Size/s', [
            'Date of delivery',
            'Dedication (optional)',
            'Delivery via',
            'Pick up',
        ]) ?? $this->extract($text, 'Sizes', [
            'Date of delivery',
            'Dedication (optional)',
            'Delivery via',
            'Pick up',
        ]);

        $deliveryDate = $this->extract($text, 'Date of delivery', [
            'Dedication (optional)',
            'Delivery via',
            'Pick up',
        ]);

        $dedication = $this->extract($text, 'Dedication (optional)', [
            'Delivery via',
            'Pick up',
            '🛵Delivery via',
        ]);

        $deliveryDetails = $this->extract($text, 'Delivery via', [
            'Pick up',
        ]);

        $pickupLocation = $this->extract($text, 'Pick up', []);

        $items = $this->parseSizes($sizes);

        $items = $this->parseProductDates($deliveryDate, $items);
        $items = $this->parseProductDedications($dedication, $items);

        return [
            'customer' => [
                'name' => $customerName,
                'contact_number' => $contactNumber,
            ],
            'orders' => array_map(fn ($item) => [
                'product_name' => $item['size'],
                'quantity' => $item['quantity'],
                'delivery_date' => $item['delivery_date'] ?? null,
                'delivery_months' => $this->parseDeliveryMonths($deliveryDate),
                'delivery_date_text' => $deliveryDate,
                'delivery_address' => $deliveryAddress,
                'dedication' => $item['dedication'] ?? null,
            ], $items),
            'delivery_method' => $this->parseDeliveryMethod($deliveryDetails),
            'pickup_location' => $pickupLocation,
        ];
    }

    private function extract(
        string $text,
        string $label,
        array $nextLabels
    ): ?string {
        $next = implode('|', array_map(
            fn ($item) => preg_quote($item, '/'),
            $nextLabels
        ));

        $lookahead = $next
            ? '(?=\s+(?:' . $next . ')\s*:?\s*|$)'
            : '$';

        $pattern = '/'
            . preg_quote($label, '/')
            . '\s*:?\s*(.*?)'
            . $lookahead
            . '/is';

        if (!preg_match($pattern, $text, $matches)) {
            return null;
        }

        return trim($matches[1]) ?: null;
    }

    
    private function parseSizes(?string $sizes): array
    {
        if (!$sizes) {
            return [];
        }

        $items = [];

        // Format: 1 Moyenne and 3 Grande
        preg_match_all(
            '/(\d+)\s+(Moyenne|Grande|Petite)\b/i',
            $sizes,
            $matches,
            PREG_SET_ORDER
        );

        foreach ($matches as $match) {
            $items[] = [
                'size' => ucfirst(strtolower($match[2])),
                'quantity' => (int) $match[1],
                'delivery_date' => null,
                'dedication' => null,
            ];
        }

        // Format: Moyenne Number of boxes 1
        if (empty($items)) {
            preg_match_all(
                '/\b(Moyenne|Grande|Petite)\b\s*(?:Number\s+of\s+boxes\s*:?\s*)?(\d+)\b/i',
                $sizes,
                $matches,
                PREG_SET_ORDER
            );

            foreach ($matches as $match) {
                $items[] = [
                    'size' => ucfirst(strtolower($match[1])),
                    'quantity' => (int) $match[2],
                    'delivery_date' => null,
                    'dedication' => null,
                ];
            }
        }

        // Format: Moyenne (without an explicit quantity)
        if (empty($items) && preg_match('/\b(Moyenne|Grande|Petite)\b/i', $sizes, $match)) {
            $items[] = [
                'size' => ucfirst(strtolower($match[1])),
                'quantity' => 1,
                'delivery_date' => null,
                'dedication' => null,
            ];
        }

        return $items;
    }


    
    
    

    
    private function parseProductDates(?string $dateText, array $items): array
    {
        if (!$dateText) {
            return $items;
        }

        if (count($items) === 1) {
            preg_match(
                '/\b(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?\b/i',
                $dateText,
                $match
            );

            if (!empty($match[0])) {
                $items[0]['delivery_date'] = $this->formatDate($match[0]);
            }

            return $items;
        }

        $months = 'January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec';

        $datePattern = '(?:'
            . '\b(?:' . $months . ')\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?\b'
            . '|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:' . $months . ')\.?(?:,?\s+\d{4})?\b'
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

        $explicitDates = [];

        // Find product-specific assignments before each date.
        foreach ($matches[0] as [$date, $position]) {
            $beforeDate = substr($dateText, 0, $position);

            foreach ($items as $index => $item) {
                $product = preg_quote($item['size'], '/');

                if (preg_match(
                    '/\b' . $product . '\s+(?:is|are|will be)\s*$/i',
                    $beforeDate
                )) {
                    $explicitDates[$index] = $this->formatDate($date);
                }
            }
        }

        // Apply general date assignments.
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

            foreach ($items as $itemIndex => $item) {
                $product = preg_quote($item['size'], '/');

                if (
                    preg_match('/\b' . $product . '\b/i', $segment) &&
                    (
                        !isset($explicitDates[$itemIndex]) ||
                        $explicitDates[$itemIndex] === $formattedDate
                    )
                ) {
                    $items[$itemIndex]['delivery_date'] = $formattedDate;
                }
            }
        }

        // Explicit assignments always take priority.
        foreach ($explicitDates as $index => $date) {
            if ($date) {
                $items[$index]['delivery_date'] = $date;
            }
        }

        return $items;
    }






   
    private function parseProductDedications(?string $dedicationText, array $items): array
    {
        if (!$dedicationText || empty($items)) {
            return $items;
        }

        // If there is only one product, assign the entire dedication.
        if (count($items) === 1 && !preg_match('/\bfor\s+(?:the\s+)?/i', $dedicationText)) {
            $items[0]['dedication'] = trim($dedicationText);

            return $items;
        }

        preg_match_all(
            '/(?:^|\s)for\s+(?:the\s+)?(.+?)(?=\s+for\s+(?:the\s+)?|$)/i',
            trim($dedicationText),
            $clauses
        );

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
            }
        }

        return $items;
    }


    
    
    private function formatDate(?string $date): ?string
    {
        if (!$date) {
            return null;
        }

        $date = trim(strtolower($date));
        $date = preg_replace('/(\d+)(st|nd|rd|th)\b/', '$1', $date);
        $date = str_replace('.', '', $date);

        $formats = [
            'F j Y',
            'F j, Y',
            'M j Y',
            'M j, Y',
            'j F Y',
            'j M Y',
            'Y-m-d',
            'm/d/Y',
            'n/j/Y',
            'd/m/Y',
            'j/n/Y',
            'm-d-Y',
            'd-m-Y',
            'F j',
            'M j',
            'j F',
            'j M',
        ];

        foreach ($formats as $format) {
            $hasYear = str_contains($format, 'Y');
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



    private function parseDeliveryMethod(?string $details): string
    {
        $details = strtolower($details ?? '');

        if (preg_match('/customer\s+(will\s+)?book/', $details)) {
            return 'customer_booked';
        }

        if (preg_match('/(you\s+book|we\s+book|staff\s+book)/', $details)) {
            return 'staff_booked';
        }

        if (preg_match('/\b(pick\s*up|pickup)\b/', $details)) {
            return 'pickup';
        }

        return 'staff_booked';
    }


    private function parseDeliveryMonths(?string $dateText): array
    {
        if (!$dateText) {
            return [];
        }

        $months = [
            'jan' => 'January',
            'feb' => 'February',
            'mar' => 'March',
            'apr' => 'April',
            'may' => 'May',
            'jun' => 'June',
            'jul' => 'July',
            'aug' => 'August',
            'sep' => 'September',
            'sept' => 'September',
            'oct' => 'October',
            'nov' => 'November',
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
