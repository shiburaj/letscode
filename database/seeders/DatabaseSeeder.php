<?php

namespace Database\Seeders;

use App\Models\JudgeLanguage;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Artisan;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        Artisan::call('admin:sync');

        if (JudgeLanguage::count() === 0) {
            try {
                Artisan::call('judge0:sync-languages');
            } catch (\Throwable) {
                // Fallback if Judge0 is offline during seeding
                $defaults = [
                    ['judge0_id' => 71, 'name' => 'Python (3.8.1)', 'monaco_language' => 'python'],
                    ['judge0_id' => 54, 'name' => 'C++ (GCC 9.2.0)', 'monaco_language' => 'cpp'],
                    ['judge0_id' => 63, 'name' => 'JavaScript (Node.js 12.14.0)', 'monaco_language' => 'javascript'],
                    ['judge0_id' => 62, 'name' => 'Java (OpenJDK 13.0.1)', 'monaco_language' => 'java'],
                ];
                foreach ($defaults as $lang) {
                    JudgeLanguage::updateOrCreate(['judge0_id' => $lang['judge0_id']], $lang + ['is_active' => true]);
                }
            }
        }

        $teacher = User::updateOrCreate(
            ['email' => 'teacher@letscode.test'],
            [
                'name' => 'Prof. Ada Lovelace',
                'password' => 'password',
                'role' => User::ROLE_TEACHER,
            ]
        );

        User::updateOrCreate(
            ['email' => 'student@letscode.test'],
            [
                'name' => 'Alex Student',
                'password' => 'password',
                'role' => User::ROLE_STUDENT,
            ]
        );

        $python = JudgeLanguage::where('judge0_id', 71)->first();
        $cLang = JudgeLanguage::where('judge0_id', 50)->first();
        $cpp = JudgeLanguage::where('judge0_id', 54)->first();
        $js = JudgeLanguage::where('judge0_id', 63)->first();
        $java = JudgeLanguage::where('judge0_id', 62)->first();
        $php = JudgeLanguage::where('judge0_id', 68)->first();

        // Task 1: Two Sum (Stdin)
        $twoSum = Task::updateOrCreate(
            ['slug' => 'two-sum-stdin'],
            [
                'teacher_id' => $teacher->id,
                'title' => 'Two Sum',
                'description' => <<<'MD'
Given an array of integers `nums` and an integer `target`, print the **0-based indices** of the two numbers such that they add up to `target`, separated by a space (`i j` where `i < j`).

You may assume that each input has **exactly one solution**, and you may not use the same element twice.

### Input Format
- First line: two space-separated integers `n` and `target`
- Second line: `n` space-separated integers `nums[0..n-1]`

### Output Format
- Two space-separated integers `i j` (`i < j`)

### Constraints
- `2 <= n <= 10^4`
- `-10^9 <= nums[i], target <= 10^9`
MD,
                'difficulty' => 'easy',
                'time_limit_sec' => 2.0,
                'memory_limit_kb' => 128000,
                'is_published' => true,
            ]
        );

        $twoSumLangs = [];
        if ($python) {
            $twoSumLangs[$python->id] = ['starter_code' => "import sys\n\ndef solve():\n    data = sys.stdin.read().split()\n    if not data:\n        return\n    n = int(data[0])\n    target = int(data[1])\n    nums = list(map(int, data[2:2+n]))\n    # Print two indices i j (i < j)\n\nif __name__ == '__main__':\n    solve()\n"];
        }
        if ($cpp) {
            $twoSumLangs[$cpp->id] = ['starter_code' => "#include <iostream>\n#include <vector>\n#include <unordered_map>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    int n;\n    long long target;\n    if (!(cin >> n >> target)) return 0;\n    vector<long long> nums(n);\n    for (int i = 0; i < n; i++) cin >> nums[i];\n    // Print two indices i j (i < j)\n    return 0;\n}\n"];
        }
        if ($js) {
            $twoSumLangs[$js->id] = ['starter_code' => "const fs = require('fs');\nconst tokens = fs.readFileSync(0, 'utf-8').trim().split(/\\s+/);\nconst n = Number(tokens[0]);\nconst target = Number(tokens[1]);\nconst nums = tokens.slice(2, 2 + n).map(Number);\n\n// Print two indices i j (i < j)\n"];
        }
        if ($java) {
            $twoSumLangs[$java->id] = ['starter_code' => "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        int n = sc.nextInt();\n        long target = sc.nextLong();\n        long[] nums = new long[n];\n        for (int i = 0; i < n; i++) nums[i] = sc.nextLong();\n        // Print two indices i j (i < j)\n    }\n}\n"];
        }
        if ($cLang) {
            $twoSumLangs[$cLang->id] = ['starter_code' => "#include <stdio.h>\n\nint main(void) {\n    int n;\n    long long target;\n    if (scanf(\"%d %lld\", &n, &target) != 2) return 0;\n    // Read n integers and print two indices i j (i < j)\n    return 0;\n}\n"];
        }
        if ($php) {
            $twoSumLangs[$php->id] = ['starter_code' => "<?php\n\$tokens = preg_split('/\\s+/', trim(stream_get_contents(STDIN)));\n\$n = (int) \$tokens[0];\n\$target = (int) \$tokens[1];\n\$nums = array_map('intval', array_slice(\$tokens, 2, \$n));\n// Print two indices i j (i < j)\n"];
        }
        $twoSum->languages()->sync($twoSumLangs);

        if ($twoSum->testCases()->count() === 0) {
            $twoSum->testCases()->createMany([
                ['stdin' => "4 9\n2 7 11 15\n", 'expected_output' => "0 1\n", 'is_sample' => true, 'points' => 25, 'sort_order' => 1],
                ['stdin' => "3 6\n3 2 4\n", 'expected_output' => "1 2\n", 'is_sample' => true, 'points' => 25, 'sort_order' => 2],
                ['stdin' => "2 6\n3 3\n", 'expected_output' => "0 1\n", 'is_sample' => false, 'points' => 25, 'sort_order' => 3],
                ['stdin' => "5 0\n-3 4 3 90 1\n", 'expected_output' => "0 2\n", 'is_sample' => false, 'points' => 25, 'sort_order' => 4],
            ]);
        }

        // Task 2: Sum of Multiples
        $sumMultiples = Task::updateOrCreate(
            ['slug' => 'sum-of-multiples'],
            [
                'teacher_id' => $teacher->id,
                'title' => 'Sum of Multiples of 3 or 5',
                'description' => <<<'MD'
Given a positive integer `N`, calculate the sum of all integers from `1` to `N` (inclusive) that are divisible by **3** or **5**.

### Input Format
- A single integer `N`

### Output Format
- A single integer representing the sum

### Example
For `N = 10`, the multiples are `3, 5, 6, 9, 10`, and their sum is `33`.
MD,
                'difficulty' => 'easy',
                'time_limit_sec' => 1.0,
                'memory_limit_kb' => 64000,
                'is_published' => true,
            ]
        );

        $multiplesLangs = [];
        if ($python) {
            $multiplesLangs[$python->id] = ['starter_code' => "import sys\n\nn = int(sys.stdin.read().strip())\n# Compute and print the sum\n"];
        }
        if ($cpp) {
            $multiplesLangs[$cpp->id] = ['starter_code' => "#include <iostream>\nusing namespace std;\n\nint main() {\n    long long n;\n    cin >> n;\n    // Compute and print the sum\n    return 0;\n}\n"];
        }
        if ($js) {
            $multiplesLangs[$js->id] = ['starter_code' => "const fs = require('fs');\nconst n = Number(fs.readFileSync(0, 'utf-8').trim());\n// Compute and print the sum\n"];
        }
        if ($cLang) {
            $multiplesLangs[$cLang->id] = ['starter_code' => "#include <stdio.h>\n\nint main(void) {\n    long long n;\n    if (scanf(\"%lld\", &n) != 1) return 0;\n    // Compute and print the sum\n    return 0;\n}\n"];
        }
        if ($java) {
            $multiplesLangs[$java->id] = ['starter_code' => "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        long n = sc.nextLong();\n        // Compute and print the sum\n    }\n}\n"];
        }
        if ($php) {
            $multiplesLangs[$php->id] = ['starter_code' => "<?php\n\$n = (int) trim(stream_get_contents(STDIN));\n// Compute and print the sum\n"];
        }
        $sumMultiples->languages()->sync($multiplesLangs);

        if ($sumMultiples->testCases()->count() === 0) {
            $sumMultiples->testCases()->createMany([
                ['stdin' => "10\n", 'expected_output' => "33\n", 'is_sample' => true, 'points' => 25, 'sort_order' => 1],
                ['stdin' => "1\n", 'expected_output' => "0\n", 'is_sample' => true, 'points' => 25, 'sort_order' => 2],
                ['stdin' => "100\n", 'expected_output' => "2418\n", 'is_sample' => false, 'points' => 25, 'sort_order' => 3],
                ['stdin' => "1000\n", 'expected_output' => "234168\n", 'is_sample' => false, 'points' => 25, 'sort_order' => 4],
            ]);
        }

        $this->call(CodingTaskSeeder::class);
    }
}
