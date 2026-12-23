<?php

namespace App\Http\Controllers;

use App\Http\Services\OrderFormParserService;
use Illuminate\Http\Request;

class OrderFormParserController extends Controller
{
    public function __invoke(
        Request $request,
        OrderFormParserService $parser
    ) {
        $validated = $request->validate([
            'text' => ['required', 'string'],
        ]);

        return response()->json(
            $parser->parse($validated['text'])
        );
    }
}
