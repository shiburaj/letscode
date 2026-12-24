<?php

namespace App\Http\Controllers;

use App\Support\LeaderboardBuilder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LeaderboardController extends Controller
{
    public function index(Request $request): Response
    {
        $period = LeaderboardBuilder::normalizePeriod((string) $request->string('period'));
        $data = LeaderboardBuilder::global($period, $request->user());

        return Inertia::render('Leaderboard/Index', [
            'period' => $period,
            'performers' => $data['performers'],
            'summary' => $data['summary'],
            'my_standing' => $data['my_standing'],
        ]);
    }
}
