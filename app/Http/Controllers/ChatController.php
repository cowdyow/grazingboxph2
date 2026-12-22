<?php

namespace App\Http\Controllers;

use App\Http\Services\ChatService;
use App\Models\Conversation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class ChatController extends Controller
{
    public function index()
    {
        $user = Auth::user();

        if (!$user) {
            return redirect()->route('login');
        }

        $conversations = Conversation::query()
            ->where('user_id', $user->id)
            ->latest('updated_at')
            ->get();

        return inertia('chat/index', [
            'conversations' => $conversations,
        ]);
    }

    public function show(Request $request, Conversation $conversation)
    {
        $conversation->load([
            'messages' => function ($query) {
                $query->orderBy('id');
            },
        ]);

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json($conversation);
        }

        $user = Auth::user();
        $conversations = $user
            ? Conversation::query()
                ->where('user_id', $user->id)
                ->latest('updated_at')
                ->get()
            : collect();

        return inertia('chat/index', [
            'conversations' => $conversations,
            'activeConversation' => $conversation,
        ]);
    }

    public function store(Request $request)
    {
        //dd($request->all());
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
        ]);

        $conversation = Conversation::create([
            'user_id' => auth()->id(),
            'title' => $validated['title'],
        ]);

        return response()->json($conversation, 201);
    }

    public function message(
        Request $request,
        Conversation $conversation,
        ChatService $chatService,
    ) {
        /* abort_unless(
            $conversation->user_id === auth()->id(),
            403
        ); */

        $validated = $request->validate([
            'message' => ['required', 'string'],
        ]);

        $reply = $chatService->send(
            $conversation,
            $validated['message'],
        );

        $assistantMessage = $conversation->messages()
            ->where('role', 'assistant')
            ->latest('id')
            ->first();

        return response()->json([
            'message' => $assistantMessage,
        ]);
    }

    public function destroy(Conversation $conversation)
    {
        $conversation->messages()->delete();
        $conversation->delete();

        return response()->json(['deleted' => true]);
    }
}
