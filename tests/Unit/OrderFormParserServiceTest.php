<?php

use App\Http\Services\OrderFormParserService;
use Carbon\Carbon;

beforeEach(function () {
    Carbon::setTestNow(Carbon::create(2026, 12, 23, 15, 0, 0, 'Asia/Manila'));
    $this->parser = new OrderFormParserService();
});

afterEach(function () {
    Carbon::setTestNow();
});

it('parses the December pickup order form exactly as pasted', function () {
    $form = <<<'TEXT'
For December dates, orders are for pick up or customer booking of courier 

To order, kindly send:

Contact name: Dearie Jean Martinez

Contact number: 09209814142

Size: Moyenne 8x7.5” box

Number of boxes: 1 

Date: December 24,2026 at 4pm

*Pick up pin: The Grazing Box Ph 
7001 A bonifacio st. San Dionisio Paranaque
TEXT;

    $result = $this->parser->parse($form);

    expect($result)->toBe([
        'customer' => [
            'name' => 'Dearie Jean Martinez',
            'contact_number' => '09209814142',
        ],
        'orders' => [
            [
                'product_name' => 'Moyenne',
                'quantity' => 1,
                'delivery_date' => '2026-12-24T16:00',
                'delivery_months' => ['December'],
                'delivery_date_text' => 'December 24,2026 at 4pm',
                'delivery_address' => null,
                'dedication' => null,
            ],
        ],
        'delivery_method' => 'pickup',
        'pickup_location' => 'The Grazing Box Ph 7001 A bonifacio st. San Dionisio Paranaque',
    ]);
});

it('does not confuse box dimensions or serving hints with quantities', function (string $sizeLine, ?string $boxCountLine, array $expected) {
    $form = "Contact name: Test\nContact number: 09171234567\nSize: {$sizeLine}\n";
    if ($boxCountLine !== null) {
        $form .= "Number of boxes: {$boxCountLine}\n";
    }
    $form .= "Date: December 24, 2026";

    $result = $this->parser->parse($form);

    $actual = array_map(
        fn ($o) => ['product_name' => $o['product_name'], 'quantity' => $o['quantity']],
        $result['orders']
    );

    expect($actual)->toBe($expected);
})->with([
    'smart quotes dimension + box count' => ['Moyenne 8x7.5” box', '3', [['product_name' => 'Moyenne', 'quantity' => 3]]],
    'ascii quotes dimension + no box count' => ['Moyenne 8x7.5" box', null, [['product_name' => 'Moyenne', 'quantity' => 1]]],
    'spaced dimension in parentheses + trailing qty' => ['Moyenne (8 x 7.5 in.) - 2 boxes', null, [['product_name' => 'Moyenne', 'quantity' => 2]]],
    'dimension + multiplication sign + leading qty' => ['2x Grande 10×10"', null, [['product_name' => 'Grande', 'quantity' => 2]]],
    'dimension + trailing x qty' => ['Moyenne 8x7.5" box x 4', null, [['product_name' => 'Moyenne', 'quantity' => 4]]],
    'serving hint pax ignored' => ['Petite 6x6 good for 4-6 pax', '2', [['product_name' => 'Petite', 'quantity' => 2]]],
    'explicit qty not multiplied by box count' => ['2 Moyenne', '2', [['product_name' => 'Moyenne', 'quantity' => 2]]],
    'word box count' => ['Moyenne 8x7.5” box', 'two', [['product_name' => 'Moyenne', 'quantity' => 2]]],
    'multiple sizes with box count equal to count' => ['Moyenne and Grande', '2', [
        ['product_name' => 'Moyenne', 'quantity' => 1],
        ['product_name' => 'Grande', 'quantity' => 1],
    ]],
    '1 Moyenne and 3 Grande' => ['1 Moyenne and 3 Grande', null, [
        ['product_name' => 'Moyenne', 'quantity' => 1],
        ['product_name' => 'Grande', 'quantity' => 3],
    ]],
    'Moyenne Number of boxes 1 inline' => ['Moyenne Number of boxes 1', null, [
        ['product_name' => 'Moyenne', 'quantity' => 1],
    ]],
    'Moyenne 2 Grande 3' => ['Moyenne 2 Grande 3', null, [
        ['product_name' => 'Moyenne', 'quantity' => 2],
        ['product_name' => 'Grande', 'quantity' => 3],
    ]],
    'Moyenne x 2, Petite x 1' => ['Moyenne x 2, Petite x 1', null, [
        ['product_name' => 'Moyenne', 'quantity' => 2],
        ['product_name' => 'Petite', 'quantity' => 1],
    ]],
    'Moyenne (2) and Grande (1)' => ['Moyenne (2) and Grande (1)', null, [
        ['product_name' => 'Moyenne', 'quantity' => 2],
        ['product_name' => 'Grande', 'quantity' => 1],
    ]],
    '2x Moyenne, 1x Grande' => ['2x Moyenne, 1x Grande', null, [
        ['product_name' => 'Moyenne', 'quantity' => 2],
        ['product_name' => 'Grande', 'quantity' => 1],
    ]],
    '2 Moyenne and Grande mixed' => ['2 Moyenne and Grande', null, [
        ['product_name' => 'Moyenne', 'quantity' => 2],
        ['product_name' => 'Grande', 'quantity' => 1],
    ]],
    'Moyenne, 3 Grande' => ['Moyenne, 3 Grande', null, [
        ['product_name' => 'Moyenne', 'quantity' => 1],
        ['product_name' => 'Grande', 'quantity' => 3],
    ]],
    'One Moyenne word qty' => ['One Moyenne', null, [
        ['product_name' => 'Moyenne', 'quantity' => 1],
    ]],
    'Moyenne 2x and 3 Grande' => ['Moyenne 2x and 3 Grande', null, [
        ['product_name' => 'Moyenne', 'quantity' => 2],
        ['product_name' => 'Grande', 'quantity' => 3],
    ]],
    'size only lowercase' => ['petite', null, [
        ['product_name' => 'Petite', 'quantity' => 1],
    ]],
]);

it('parses all date and time format variations', function (string $dateLine, string $expectedDate, array $expectedMonths) {
    $form = "Contact name: Test\nContact number: 09171234567\nSize: Moyenne\nDate: {$dateLine}";

    $result = $this->parser->parse($form);

    expect($result['orders'][0]['delivery_date'])->toBe($expectedDate)
        ->and($result['orders'][0]['delivery_months'])->toBe($expectedMonths);
})->with([
    'no space after comma with pm' => ['December 24,2026 at 4pm', '2026-12-24T16:00', ['December']],
    'space after comma with minutes' => ['Dec 24, 2026 at 4:30 pm', '2026-12-24T16:30', ['December']],
    'day month of year with 24h time' => ['24th of December, 2026 16:00', '2026-12-24T16:00', ['December']],
    'iso date no time' => ['2026-12-24', '2026-12-24', ['December']],
    'slash date 4 digit year' => ['12/24/2026', '2026-12-24', ['December']],
    'slash date 2 digit year with time' => ['12/24/26 at 9am', '2026-12-24T09:00', ['December']],
    'sept abbreviation' => ['Sept 24, 2027', '2027-09-24', ['September']],
    'time range uses start time' => ['December 24, 2026 4-6pm', '2026-12-24T16:00', ['December']],
    'time range full am/pm' => ['Dec 24, 2026 (10:00am - 12:00pm)', '2026-12-24T10:00', ['December']],
    '12 noon shorthand' => ['December 24, 2026 at 12nn', '2026-12-24T12:00', ['December']],
    '12 midnight shorthand' => ['December 24, 2026 at 12mn', '2026-12-24T00:00', ['December']],
    'date without year rolls over if past' => ['January 10', '2027-01-10', ['January']],
    'date without year keeps current year if upcoming' => ['December 30', '2026-12-30', ['December']],
    'full month name without year' => ['February 14 at 2pm', '2027-02-14T14:00', ['February']],
]);

it('combines a separate Time field with Date', function () {
    $form = <<<'TEXT'
Contact name: Anna Reyes
Contact number: 09171234567
Size: Grande
Number of boxes: 2
Date: December 24, 2026
Time: 4:30pm
Pick up pin: The Grazing Box Ph
TEXT;

    $result = $this->parser->parse($form);

    expect($result['orders'][0]['delivery_date'])->toBe('2026-12-24T16:30')
        ->and($result['orders'][0]['delivery_months'])->toBe(['December'])
        ->and($result['orders'][0]['quantity'])->toBe(2)
        ->and($result['delivery_method'])->toBe('pickup');
});

it('applies single date to all items in a multi-product order', function () {
    $form = <<<'TEXT'
Contact name: Jose Rizal
Contact number: 09171234567
Size/s: 1 Moyenne and 2 Grande
Date of delivery: December 24, 2026 at 4pm
Delivery via: Customer will book Lalamove
TEXT;

    $result = $this->parser->parse($form);

    expect($result['delivery_method'])->toBe('customer_booked')
        ->and($result['orders'])->toHaveCount(2)
        ->and($result['orders'][0]['delivery_date'])->toBe('2026-12-24T16:00')
        ->and($result['orders'][1]['delivery_date'])->toBe('2026-12-24T16:00')
        ->and($result['orders'][0]['delivery_months'])->toBe(['December']);
});

it('assigns per-product dates and times correctly', function () {
    $form = <<<'TEXT'
Contact name: Maria Clara
Contact number: 09171234567
Delivery address: 123 Makati Ave
Size/s: 1 Moyenne and 1 Grande
Date of delivery: Moyenne is Dec 24, 2026 at 4pm, Grande is Dec 25, 2026 at 10am
Dedication (optional): for Moyenne Happy Birthday for Grande Merry Christmas
Delivery via: You book
TEXT;

    $result = $this->parser->parse($form);

    expect($result['delivery_method'])->toBe('staff_booked')
        ->and($result['orders'][0]['delivery_date'])->toBe('2026-12-24T16:00')
        ->and($result['orders'][0]['dedication'])->toBe('Happy Birthday')
        ->and($result['orders'][1]['delivery_date'])->toBe('2026-12-25T10:00')
        ->and($result['orders'][1]['dedication'])->toBe('Merry Christmas');
});

it('assigns full dedication to single product even when containing the word "for"', function () {
    $form = <<<'TEXT'
Contact name: Bea Alonzo
Contact number: 09171234567
Size: Moyenne
Date: Dec 24, 2026
Dedication (optional): Thank you for everything! Happy Holidays!
TEXT;

    $result = $this->parser->parse($form);

    expect($result['orders'][0]['dedication'])->toBe('Thank you for everything! Happy Holidays!');
});

it('parses the standard legacy single-line form with emojis', function () {
    $form = 'Contact name: Juan Dela Cruz Contact number: 09171234567 Delivery address: 123 Main St, QC Size/s: 2 Petite Date of delivery: Dec 25, 2026 Dedication (optional): Merry Christmas 🛵Delivery via: You book';

    $result = $this->parser->parse($form);

    expect($result['customer'])->toBe([
        'name' => 'Juan Dela Cruz',
        'contact_number' => '09171234567',
    ])
        ->and($result['orders'][0]['product_name'])->toBe('Petite')
        ->and($result['orders'][0]['quantity'])->toBe(2)
        ->and($result['orders'][0]['delivery_date'])->toBe('2026-12-25')
        ->and($result['orders'][0]['delivery_address'])->toBe('123 Main St, QC')
        ->and($result['orders'][0]['dedication'])->toBe('Merry Christmas')
        ->and($result['delivery_method'])->toBe('staff_booked');
});

it('determines delivery method across all wording possibilities', function (string $extra, string $expected) {
    $form = "Contact name: Test\nContact number: 09171234567\nSize: Moyenne\n{$extra}";

    $result = $this->parser->parse($form);

    expect($result['delivery_method'])->toBe($expected);
})->with([
    'pickup pin only' => ["Date: December 24, 2026\n*Pick up pin: The Grazing Box Ph", 'pickup'],
    'emoji pickup pin only' => ["Date: December 24, 2026\n📍 Pick up pin: The Grazing Box Ph", 'pickup'],
    'delivery via pick up' => ["Date: December 24, 2026\nDelivery via: Pick up", 'pickup'],
    'delivery via self-pickup' => ["Date: December 24, 2026\nDelivery via: Self-pickup", 'pickup'],
    'delivery via customer will book' => ["Date: December 24, 2026\nDelivery via: Customer will book Lalamove", 'customer_booked'],
    'delivery via customer booking' => ["Date: December 24, 2026\nDelivery via: Customer booking of courier", 'customer_booked'],
    'delivery via I will book' => ["Date: December 24, 2026\nDelivery via: I will book Grab", 'customer_booked'],
    'delivery via own courier' => ["Date: December 24, 2026\nDelivery via: Own courier", 'customer_booked'],
    'delivery via self book' => ["Date: December 24, 2026\nDelivery via: Self-book Lalamove", 'customer_booked'],
    'delivery via you book' => ["Date: December 24, 2026\nDelivery via: You book", 'staff_booked'],
    'delivery via we book' => ["Date: December 24, 2026\nDelivery via: We book", 'staff_booked'],
    'delivery via pls book' => ["Date: December 24, 2026\nDelivery via: Pls book Lalamove", 'staff_booked'],
    'delivery via paki book' => ["Date: December 24, 2026\nDelivery via: Paki book po", 'staff_booked'],
    'address + pickup pin without delivery via defaults staff_booked' => ["Date: December 24, 2026\nDelivery address: 123 Makati\n*Pick up pin: The Grazing Box Ph", 'staff_booked'],
    'pickup pin + customer book delivery via' => ["Date: December 24, 2026\n*Pick up pin: The Grazing Box Ph\nDelivery via: Customer will book Lalamove", 'customer_booked'],
    'date hints customer will book' => ["Date: December 24, 2026 (customer will book)\n*Pick up pin: The Grazing Box Ph", 'customer_booked'],
    'date hints pick up without address' => ['Date: December 24, 2026 - pick up', 'pickup'],
    'address only defaults staff_booked' => ["Date: December 24, 2026\nDelivery address: BGC Taguig", 'staff_booked'],
]);

it('handles alternative label aliases and reordered fields', function () {
    $form = <<<'TEXT'
Date of pick up: Dec 24, 2026 at 3pm
Qty: 3
Box size: Grande 10x10”
Mobile no.: +63 920 981 4142
Name: Liza Soberano
Courier: Own rider
Pick-up location: 7001 A Bonifacio St, Paranaque
TEXT;

    $result = $this->parser->parse($form);

    expect($result['customer'])->toBe([
        'name' => 'Liza Soberano',
        'contact_number' => '+63 920 981 4142',
    ])
        ->and($result['orders'][0]['product_name'])->toBe('Grande')
        ->and($result['orders'][0]['quantity'])->toBe(3)
        ->and($result['orders'][0]['delivery_date'])->toBe('2026-12-24T15:00')
        ->and($result['delivery_method'])->toBe('customer_booked')
        ->and($result['pickup_location'])->toBe('7001 A Bonifacio St, Paranaque');
});

it('handles bulleted multiline sizes, missing contact name, day-first dates, and @ time', function () {
    $form = <<<'TEXT'
Contact number: 09209814142
Delivery address:
Size:
- 1 Moyenne 8x7.5” box
- 2 Grande 10x10” box
Date: 24/12/2026 @ 4pm
*Pick up pin: The Grazing Box Ph
TEXT;

    $result = $this->parser->parse($form);

    expect($result['customer'])->toBe([
        'name' => null,
        'contact_number' => '09209814142',
    ])
        ->and($result['orders'])->toHaveCount(2)
        ->and($result['orders'][0]['product_name'])->toBe('Moyenne')
        ->and($result['orders'][0]['quantity'])->toBe(1)
        ->and($result['orders'][0]['delivery_date'])->toBe('2026-12-24T16:00')
        ->and($result['orders'][0]['delivery_months'])->toBe(['December'])
        ->and($result['orders'][0]['delivery_address'])->toBeNull()
        ->and($result['orders'][1]['product_name'])->toBe('Grande')
        ->and($result['orders'][1]['quantity'])->toBe(2)
        ->and($result['orders'][1]['delivery_date'])->toBe('2026-12-24T16:00')
        ->and($result['delivery_method'])->toBe('pickup');
});

it('handles inline Size and Number of boxes and Dec. @ time', function () {
    $form = 'Contact name: Test User Contact number: 09171234567 Size: Moyenne 8x7.5" box Number of boxes: 3 Date: Dec. 24, 2026 @ 4pm *Pick up pin: The Grazing Box Ph';

    $result = $this->parser->parse($form);

    expect($result['orders'][0]['product_name'])->toBe('Moyenne')
        ->and($result['orders'][0]['quantity'])->toBe(3)
        ->and($result['orders'][0]['delivery_date'])->toBe('2026-12-24T16:00')
        ->and($result['delivery_method'])->toBe('pickup')
        ->and($result['pickup_location'])->toBe('The Grazing Box Ph');
});

it('handles line-start labels without colons such as Size and Date', function () {
    $form = <<<'TEXT'
Contact name Rhona Cardiño
Contact number 09957668000
Size Grande
Number of boxes 2
Date Dec 30, 2026
TEXT;

    $result = $this->parser->parse($form);

    expect($result['customer'])->toBe([
        'name' => 'Rhona Cardiño',
        'contact_number' => '09957668000',
    ])
        ->and($result['orders'])->toHaveCount(1)
        ->and($result['orders'][0]['product_name'])->toBe('Grande')
        ->and($result['orders'][0]['quantity'])->toBe(2)
        ->and($result['orders'][0]['delivery_date'])->toBe('2026-12-30')
        ->and($result['orders'][0]['delivery_months'])->toBe(['December']);
});

it('handles unlabeled order forms one value per line including Platter', function () {
    $form = <<<'TEXT'
Almira Perez
09217102817
Platter
1
December 31, 2026
TEXT;

    $result = $this->parser->parse($form);

    expect($result['customer'])->toBe([
        'name' => 'Almira Perez',
        'contact_number' => '09217102817',
    ])
        ->and($result['orders'])->toHaveCount(1)
        ->and($result['orders'][0]['product_name'])->toBe('Platter')
        ->and($result['orders'][0]['quantity'])->toBe(1)
        ->and($result['orders'][0]['delivery_date'])->toBe('2026-12-31')
        ->and($result['orders'][0]['delivery_months'])->toBe(['December']);
});

it('handles size typos and trailing prices without mistaking price for quantity', function () {
    $form = <<<'TEXT'
Jillian Faye Cabiladas
09354459968
Mayenne size - PHP 1,400
December 31, 2026
TEXT;

    $result = $this->parser->parse($form);

    expect($result['customer'])->toBe([
        'name' => 'Jillian Faye Cabiladas',
        'contact_number' => '09354459968',
    ])
        ->and($result['orders'])->toHaveCount(1)
        ->and($result['orders'][0]['product_name'])->toBe('Moyenne')
        ->and($result['orders'][0]['quantity'])->toBe(1)
        ->and($result['orders'][0]['delivery_date'])->toBe('2026-12-31')
        ->and($result['orders'][0]['delivery_months'])->toBe(['December']);
});
