<?php

namespace Database\Seeders;

use App\Models\JudgeLanguage;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Seeder;

class CodingTaskSeeder extends Seeder
{
    public function run(): void
    {
        $teacher = User::whereIn('role', [User::ROLE_TEACHER, User::ROLE_ADMIN])
            ->orderByRaw("FIELD(role, 'teacher', 'admin')")
            ->first();

        if (! $teacher) {
            $teacher = User::create([
                'name' => 'Prof. Ada Lovelace',
                'email' => 'teacher@letscode.test',
                'password' => 'password',
                'role' => User::ROLE_TEACHER,
            ]);
        }

        $requiredLanguages = [
            ['judge0_id' => 50, 'name' => 'C (GCC 9.2.0)', 'monaco_language' => 'c', 'default_template' => "#include <stdio.h>\n\nint main(void) {\n    // Write your solution here\n    return 0;\n}\n"],
            ['judge0_id' => 62, 'name' => 'Java (OpenJDK 13.0.1)', 'monaco_language' => 'java', 'default_template' => "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write your solution here\n    }\n}\n"],
            ['judge0_id' => 63, 'name' => 'JavaScript (Node.js 12.14.0)', 'monaco_language' => 'javascript', 'default_template' => "const fs = require('fs');\nconst input = fs.readFileSync(0, 'utf-8').trim();\n\n// Write your solution here\nconsole.log(input);\n"],
            ['judge0_id' => 68, 'name' => 'PHP (7.4.1)', 'monaco_language' => 'php', 'default_template' => "<?php\n\$input = trim(stream_get_contents(STDIN));\n// Write your solution here\necho \$input . PHP_EOL;\n"],
            ['judge0_id' => 71, 'name' => 'Python (3.8.1)', 'monaco_language' => 'python', 'default_template' => "import sys\n\ndef solve():\n    data = sys.stdin.read().strip()\n    # Write your solution here\n    print(data)\n\nif __name__ == '__main__':\n    solve()\n"],
        ];

        $defaultLangs = [];
        foreach ($requiredLanguages as $meta) {
            $lang = JudgeLanguage::firstOrCreate(
                ['judge0_id' => $meta['judge0_id']],
                [
                    'name' => $meta['name'],
                    'monaco_language' => $meta['monaco_language'],
                    'default_template' => $meta['default_template'],
                    'is_active' => true,
                ]
            );
            $defaultLangs[$lang->id] = [
                'starter_code' => $lang->default_template ?: $meta['default_template'],
            ];
        }

        // Also include C++ if already synced
        $cpp = JudgeLanguage::where('judge0_id', 54)->first();
        if ($cpp) {
            $defaultLangs[$cpp->id] = [
                'starter_code' => $cpp->default_template ?? '',
            ];
        }

        foreach ($this->tasks() as $def) {
            $task = Task::updateOrCreate(
                ['slug' => $def['slug']],
                [
                    'teacher_id' => $teacher->id,
                    'title' => $def['title'],
                    'description' => $def['description'],
                    'difficulty' => $def['difficulty'],
                    'time_limit_sec' => $def['time_limit_sec'] ?? 2.0,
                    'memory_limit_kb' => $def['memory_limit_kb'] ?? 128000,
                    'is_published' => true,
                    'visibility' => Task::VISIBILITY_PUBLIC,
                ]
            );

            if ($defaultLangs !== []) {
                $task->languages()->sync($defaultLangs);
            }

            if ($task->testCases()->count() === 0) {
                $order = 1;
                foreach ($def['test_cases'] as $tc) {
                    $task->testCases()->create([
                        'stdin' => $tc['stdin'],
                        'expected_output' => $tc['expected_output'],
                        'is_sample' => $tc['is_sample'],
                        'points' => $tc['points'],
                        'sort_order' => $order++,
                    ]);
                }
            }
        }

        $this->command?->info('Seeded 30 coding tasks (10 easy, 10 medium, 10 hard) with sample & hidden test cases.');
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function tasks(): array
    {
        return [
            // =========================================================
            // EASY TASKS (10)
            // =========================================================
            [
                'slug' => 'even-or-odd',
                'title' => 'Even or Odd',
                'difficulty' => 'easy',
                'time_limit_sec' => 1.0,
                'description' => <<<'MD'
Given an integer `N`, determine whether it is **Even** or **Odd**.

### Input Format
- A single integer `N`.

### Output Format
- Print `Even` if `N` is divisible by 2, otherwise print `Odd`. (Case-sensitive, no extra text.)

### Constraints
- `-10^12 <= N <= 10^12`
MD,
                'test_cases' => [
                    ['stdin' => "4\n", 'expected_output' => "Even\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "7\n", 'expected_output' => "Odd\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "0\n", 'expected_output' => "Even\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "-3\n", 'expected_output' => "Odd\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "1000000001\n", 'expected_output' => "Odd\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'celsius-to-fahrenheit',
                'title' => 'Celsius to Fahrenheit',
                'difficulty' => 'easy',
                'time_limit_sec' => 1.0,
                'description' => <<<'MD'
Convert a temperature from Celsius (`C`) to Fahrenheit (`F`) using the formula:

`F = (C * 9 / 5) + 32`

### Input Format
- A single number `C` representing the temperature in Celsius.

### Output Format
- Print the temperature in Fahrenheit rounded to **exactly 2 decimal places**.

### Constraints
- `-273.15 <= C <= 1000`
MD,
                'test_cases' => [
                    ['stdin' => "0\n", 'expected_output' => "32.00\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "100\n", 'expected_output' => "212.00\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "-40\n", 'expected_output' => "-40.00\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "37\n", 'expected_output' => "98.60\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "25\n", 'expected_output' => "77.00\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'fizz-buzz-lines',
                'title' => 'FizzBuzz Sequence',
                'difficulty' => 'easy',
                'time_limit_sec' => 1.0,
                'description' => <<<'MD'
Given a positive integer `N`, print the numbers from `1` to `N` (one per line) with the following substitutions:
- For multiples of `3`, print `Fizz`.
- For multiples of `5`, print `Buzz`.
- For multiples of both `3` and `5`, print `FizzBuzz`.
- Otherwise, print the number itself.

### Input Format
- A single positive integer `N`.

### Output Format
- `N` lines following the rules above.

### Constraints
- `1 <= N <= 1000`
MD,
                'test_cases' => [
                    ['stdin' => "5\n", 'expected_output' => "1\n2\nFizz\n4\nBuzz\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "3\n", 'expected_output' => "1\n2\nFizz\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "1\n", 'expected_output' => "1\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "15\n", 'expected_output' => "1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "16\n", 'expected_output' => "1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz\n16\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'count-vowels',
                'title' => 'Count Vowels',
                'difficulty' => 'easy',
                'time_limit_sec' => 1.0,
                'description' => <<<'MD'
Given a single line of text, count how many English vowels (`a`, `e`, `i`, `o`, `u`) appear in it. Counting is **case-insensitive**.

### Input Format
- A single line string `S`.

### Output Format
- A single integer representing the total number of vowels.

### Constraints
- `1 <= |S| <= 10^5`
MD,
                'test_cases' => [
                    ['stdin' => "Hello World\n", 'expected_output' => "3\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "Rhythm\n", 'expected_output' => "0\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "AEIOUaeiou\n", 'expected_output' => "10\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "LetsCode Platform\n", 'expected_output' => "5\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "12345!@#\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'palindrome-check',
                'title' => 'Palindrome Check',
                'difficulty' => 'easy',
                'time_limit_sec' => 1.0,
                'description' => <<<'MD'
Determine if a given string is a palindrome after converting all letters to lowercase and removing all non-alphanumeric characters.

### Input Format
- A single line string `S`.

### Output Format
- Print `YES` if it is a palindrome, otherwise print `NO`.

### Constraints
- `1 <= |S| <= 10^5`
MD,
                'test_cases' => [
                    ['stdin' => "RaceCar\n", 'expected_output' => "YES\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "hello\n", 'expected_output' => "NO\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "A man, a plan, a canal: Panama\n", 'expected_output' => "YES\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "12321\n", 'expected_output' => "YES\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "ab\n", 'expected_output' => "NO\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'factorial-number',
                'title' => 'Factorial of N',
                'difficulty' => 'easy',
                'time_limit_sec' => 1.0,
                'description' => <<<'MD'
Compute `N!` (factorial of `N`), defined as `1 * 2 * ... * N` with `0! = 1`.

### Input Format
- A single non-negative integer `N`.

### Output Format
- A single integer: `N!`.

### Constraints
- `0 <= N <= 20` (fits inside a signed 64-bit integer).
MD,
                'test_cases' => [
                    ['stdin' => "0\n", 'expected_output' => "1\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "5\n", 'expected_output' => "120\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "1\n", 'expected_output' => "1\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "10\n", 'expected_output' => "3628800\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "20\n", 'expected_output' => "2432902008176640000\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'reverse-integer',
                'title' => 'Reverse Integer',
                'difficulty' => 'easy',
                'time_limit_sec' => 1.0,
                'description' => <<<'MD'
Given a signed integer `N`, reverse its digits while keeping its sign and dropping any leading zeros in the reversed result.

### Input Format
- A single integer `N`.

### Output Format
- A single integer representing the reversed digits of `N`.

### Constraints
- `-10^9 <= N <= 10^9`
MD,
                'test_cases' => [
                    ['stdin' => "1234\n", 'expected_output' => "4321\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "-560\n", 'expected_output' => "-65\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "0\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "1000\n", 'expected_output' => "1\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "-1203\n", 'expected_output' => "-3021\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'find-maximum-array',
                'title' => 'Maximum in Array',
                'difficulty' => 'easy',
                'time_limit_sec' => 1.0,
                'description' => <<<'MD'
Given an array of `N` integers, find and print the maximum element.

### Input Format
- First line: integer `N`.
- Second line: `N` space-separated integers.

### Output Format
- A single integer: the maximum value in the array.

### Constraints
- `1 <= N <= 10^5`
- `-10^9 <= A[i] <= 10^9`
MD,
                'test_cases' => [
                    ['stdin' => "5\n3 7 2 9 1\n", 'expected_output' => "9\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "3\n-5 -2 -9\n", 'expected_output' => "-2\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "1\n42\n", 'expected_output' => "42\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "4\n-100 0 100 50\n", 'expected_output' => "100\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "5\n7 7 7 7 7\n", 'expected_output' => "7\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'sum-of-digits',
                'title' => 'Sum of Digits',
                'difficulty' => 'easy',
                'time_limit_sec' => 1.0,
                'description' => <<<'MD'
Given an integer `N`, calculate the sum of the digits of `|N|` (its absolute value).

### Input Format
- A single integer `N`.

### Output Format
- A single integer representing the sum of digits.

### Constraints
- `-10^18 <= N <= 10^18`
MD,
                'test_cases' => [
                    ['stdin' => "1234\n", 'expected_output' => "10\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "-905\n", 'expected_output' => "14\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "0\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "99999\n", 'expected_output' => "45\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "1000000000\n", 'expected_output' => "1\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'second-largest-distinct',
                'title' => 'Second Largest Distinct',
                'difficulty' => 'easy',
                'time_limit_sec' => 1.0,
                'description' => <<<'MD'
Given an array of `N` integers, find the **second largest distinct** value. If fewer than two distinct values exist, print `NONE`.

### Input Format
- First line: integer `N`.
- Second line: `N` space-separated integers.

### Output Format
- The second largest distinct integer, or `NONE`.

### Constraints
- `1 <= N <= 10^5`
- `-10^9 <= A[i] <= 10^9`
MD,
                'test_cases' => [
                    ['stdin' => "5\n10 20 20 8 15\n", 'expected_output' => "15\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "3\n5 5 5\n", 'expected_output' => "NONE\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "2\n-10 -20\n", 'expected_output' => "-20\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "4\n1 2 3 4\n", 'expected_output' => "3\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "6\n100 50 100 99 99 1\n", 'expected_output' => "99\n", 'is_sample' => false, 'points' => 20],
                ],
            ],

            // =========================================================
            // MEDIUM TASKS (10)
            // =========================================================
            [
                'slug' => 'valid-parentheses',
                'title' => 'Valid Parentheses',
                'difficulty' => 'medium',
                'time_limit_sec' => 1.5,
                'description' => <<<'MD'
Given a string containing only the bracket characters `(`, `)`, `{`, `}`, `[`, and `]`, determine whether the brackets are validly matched and properly nested.

### Input Format
- A single line string `S`.

### Output Format
- Print `YES` if valid, otherwise `NO`.

### Constraints
- `1 <= |S| <= 10^5`
MD,
                'test_cases' => [
                    ['stdin' => "({[]})\n", 'expected_output' => "YES\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "([)]\n", 'expected_output' => "NO\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "()[]{}\n", 'expected_output' => "YES\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "(((\n", 'expected_output' => "NO\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "{[()()]}\n", 'expected_output' => "YES\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'anagram-check',
                'title' => 'Valid Anagram',
                'difficulty' => 'medium',
                'time_limit_sec' => 1.5,
                'description' => <<<'MD'
Given two strings, check if they are anagrams of each other after ignoring spaces and letter case.

### Input Format
- First line: string `A`.
- Second line: string `B`.

### Output Format
- Print `YES` if `A` and `B` are anagrams, otherwise `NO`.

### Constraints
- `1 <= |A|, |B| <= 10^5`
MD,
                'test_cases' => [
                    ['stdin' => "listen\nsilent\n", 'expected_output' => "YES\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "hello\nworld\n", 'expected_output' => "NO\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "Dormitory\nDirty room\n", 'expected_output' => "YES\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "aabb\nabab\n", 'expected_output' => "YES\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "abc\nabcd\n", 'expected_output' => "NO\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'fibonacci-nth',
                'title' => 'Nth Fibonacci Number',
                'difficulty' => 'medium',
                'time_limit_sec' => 1.5,
                'description' => <<<'MD'
Compute the `N`-th Fibonacci number `F(N)` where `F(0) = 0`, `F(1) = 1`, and `F(N) = F(N-1) + F(N-2)` for `N >= 2`.

*Hint:* Use iteration or memoization—naive recursion will time out for large `N`.

### Input Format
- A single integer `N`.

### Output Format
- A single integer `F(N)`.

### Constraints
- `0 <= N <= 70` (fits inside a signed 64-bit integer).
MD,
                'test_cases' => [
                    ['stdin' => "0\n", 'expected_output' => "0\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "10\n", 'expected_output' => "55\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "1\n", 'expected_output' => "1\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "30\n", 'expected_output' => "832040\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "50\n", 'expected_output' => "12586269025\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'rotate-array-right',
                'title' => 'Rotate Array Right',
                'difficulty' => 'medium',
                'time_limit_sec' => 1.5,
                'description' => <<<'MD'
Given an array of `N` integers and a non-negative integer `K`, rotate the array to the right by `K` positions.

### Input Format
- First line: two integers `N` and `K`.
- Second line: `N` space-separated integers.

### Output Format
- Print the rotated array on a single line separated by spaces.

### Constraints
- `1 <= N <= 10^5`
- `0 <= K <= 10^9`
MD,
                'test_cases' => [
                    ['stdin' => "5 2\n1 2 3 4 5\n", 'expected_output' => "4 5 1 2 3\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "4 4\n10 20 30 40\n", 'expected_output' => "10 20 30 40\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "5 7\n1 2 3 4 5\n", 'expected_output' => "4 5 1 2 3\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "1 100\n99\n", 'expected_output' => "99\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "6 0\n-1 -2 -3 4 5 6\n", 'expected_output' => "-1 -2 -3 4 5 6\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'binary-search-target',
                'title' => 'Binary Search',
                'difficulty' => 'medium',
                'time_limit_sec' => 1.5,
                'description' => <<<'MD'
Given a **sorted** array of `N` distinct integers in ascending order and a target value `T`, find the **0-based index** of `T`. If not found, print `-1`.

### Input Format
- First line: two integers `N` and `T`.
- Second line: `N` sorted space-separated integers.

### Output Format
- A single integer: the 0-based index of `T`, or `-1`.

### Constraints
- `1 <= N <= 10^5`
- `-10^9 <= A[i], T <= 10^9`
MD,
                'test_cases' => [
                    ['stdin' => "6 9\n-1 0 3 5 9 12\n", 'expected_output' => "4\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "6 2\n-1 0 3 5 9 12\n", 'expected_output' => "-1\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "1 5\n5\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "5 -10\n-10 -5 0 5 10\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "5 10\n-10 -5 0 5 10\n", 'expected_output' => "4\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'longest-common-prefix',
                'title' => 'Longest Common Prefix',
                'difficulty' => 'medium',
                'time_limit_sec' => 1.5,
                'description' => <<<'MD'
Given `N` lowercase strings, find their longest common prefix. If there is no common prefix, print `NONE`.

### Input Format
- First line: integer `N`.
- Next `N` lines: one lowercase word per line.

### Output Format
- Print the longest common prefix, or `NONE` if it is empty.

### Constraints
- `1 <= N <= 1000`
- `1 <= |word| <= 1000`
MD,
                'test_cases' => [
                    ['stdin' => "3\nflower\nflow\nflight\n", 'expected_output' => "fl\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "3\ndog\nracecar\ncar\n", 'expected_output' => "NONE\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "1\nalgorithm\n", 'expected_output' => "algorithm\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "3\ninterspecies\ninterstellar\ninterstate\n", 'expected_output' => "inters\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "2\nabc\nabcdef\n", 'expected_output' => "abc\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'merge-overlapping-intervals',
                'title' => 'Merge Overlapping Intervals',
                'difficulty' => 'medium',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
Given `N` closed intervals `[L, R]`, merge all overlapping or touching intervals and output the merged intervals sorted by start time.

### Input Format
- First line: integer `N`.
- Next `N` lines: two integers `L R` (`L <= R`).

### Output Format
- Print each merged interval `L R` on its own line in ascending order.

### Constraints
- `1 <= N <= 10^5`
- `-10^9 <= L <= R <= 10^9`
MD,
                'test_cases' => [
                    ['stdin' => "4\n1 3\n2 6\n8 10\n15 18\n", 'expected_output' => "1 6\n8 10\n15 18\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "2\n1 4\n4 5\n", 'expected_output' => "1 5\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "3\n5 10\n1 3\n2 6\n", 'expected_output' => "1 10\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "1\n7 7\n", 'expected_output' => "7 7\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "4\n-10 -5\n-6 0\n2 3\n10 20\n", 'expected_output' => "-10 0\n2 3\n10 20\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'subarray-sum-equals-k',
                'title' => 'Subarray Sum Equals K',
                'difficulty' => 'medium',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
Given an array of `N` integers (which may include zeros and negative numbers) and an integer `K`, count the total number of **contiguous non-empty subarrays** whose sum equals `K`.

### Input Format
- First line: two integers `N` and `K`.
- Second line: `N` space-separated integers.

### Output Format
- A single integer: the count of matching subarrays.

### Constraints
- `1 <= N <= 10^5`
- `-10^9 <= A[i], K <= 10^9`
MD,
                'test_cases' => [
                    ['stdin' => "3 2\n1 1 1\n", 'expected_output' => "2\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "3 3\n1 2 3\n", 'expected_output' => "2\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "5 0\n0 0 0 0 0\n", 'expected_output' => "15\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "5 3\n1 -1 1 2 1\n", 'expected_output' => "4\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "4 -2\n-1 -1 2 -2\n", 'expected_output' => "3\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'matrix-transpose',
                'title' => 'Matrix Transpose',
                'difficulty' => 'medium',
                'time_limit_sec' => 1.5,
                'description' => <<<'MD'
Given an `R x C` integer matrix, compute and print its transpose (`C x R`), where row `i` of the output is column `i` of the input.

### Input Format
- First line: two integers `R` and `C`.
- Next `R` lines: `C` space-separated integers each.

### Output Format
- `C` lines, each containing `R` space-separated integers.

### Constraints
- `1 <= R, C <= 500`
MD,
                'test_cases' => [
                    ['stdin' => "2 3\n1 2 3\n4 5 6\n", 'expected_output' => "1 4\n2 5\n3 6\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "2 2\n1 2\n3 4\n", 'expected_output' => "1 3\n2 4\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "1 4\n9 8 7 6\n", 'expected_output' => "9\n8\n7\n6\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "3 1\n5\n10\n15\n", 'expected_output' => "5 10 15\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "1 1\n42\n", 'expected_output' => "42\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'count-primes-range',
                'title' => 'Count Primes in Range',
                'difficulty' => 'medium',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
Given two integers `L` and `R`, count how many **prime numbers** exist in the inclusive range `[L, R]`.

*Hint:* Remember that `1` is not prime. Use the Sieve of Eratosthenes for large ranges.

### Input Format
- A single line with two integers `L` and `R`.

### Output Format
- A single integer: the count of prime numbers between `L` and `R` inclusive.

### Constraints
- `1 <= L <= R <= 10^5`
MD,
                'test_cases' => [
                    ['stdin' => "1 10\n", 'expected_output' => "4\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "10 20\n", 'expected_output' => "4\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "1 1\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "1 100\n", 'expected_output' => "25\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "1 1000\n", 'expected_output' => "168\n", 'is_sample' => false, 'points' => 20],
                ],
            ],

            // =========================================================
            // HARD TASKS (10)
            // =========================================================
            [
                'slug' => 'longest-increasing-subsequence',
                'title' => 'Longest Increasing Subsequence',
                'difficulty' => 'hard',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
Given an array of `N` integers, find the length of the longest **strictly increasing subsequence**.

### Input Format
- First line: integer `N`.
- Second line: `N` space-separated integers.

### Output Format
- A single integer: the length of the LIS.

### Constraints
- `1 <= N <= 5000`
- `-10^9 <= A[i] <= 10^9`
MD,
                'test_cases' => [
                    ['stdin' => "8\n10 9 2 5 3 7 101 18\n", 'expected_output' => "4\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "6\n0 1 0 3 2 3\n", 'expected_output' => "4\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "4\n7 7 7 7\n", 'expected_output' => "1\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "5\n5 4 3 2 1\n", 'expected_output' => "1\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "10\n3 10 2 1 20 4 6 7 8 9\n", 'expected_output' => "6\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'coin-change-minimum',
                'title' => 'Minimum Coin Change',
                'difficulty' => 'hard',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
Given `N` coin denominations and a target amount `T`, find the **minimum number of coins** required to make up exactly `T` (you have an unlimited supply of each coin). If it is impossible, print `-1`.

### Input Format
- First line: two integers `N` and `T`.
- Second line: `N` positive space-separated integers representing coin values.

### Output Format
- A single integer: minimum number of coins, or `-1`.

### Constraints
- `1 <= N <= 100`
- `0 <= T <= 10^4`
MD,
                'test_cases' => [
                    ['stdin' => "3 11\n1 2 5\n", 'expected_output' => "3\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "1 3\n2\n", 'expected_output' => "-1\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "1 0\n5\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "3 6\n1 3 4\n", 'expected_output' => "2\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "4 27\n2 5 10 25\n", 'expected_output' => "2\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'edit-distance',
                'title' => 'Edit Distance (Levenshtein)',
                'difficulty' => 'hard',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
Given two strings `A` and `B`, compute the minimum number of single-character operations (**insert**, **delete**, or **replace**) required to transform `A` into `B`.

### Input Format
- First line: string `A`.
- Second line: string `B`.

### Output Format
- A single integer representing the minimum edit distance.

### Constraints
- `0 <= |A|, |B| <= 1000`
MD,
                'test_cases' => [
                    ['stdin' => "horse\nros\n", 'expected_output' => "3\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "intention\nexecution\n", 'expected_output' => "5\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "abc\nabc\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "kitten\nsitting\n", 'expected_output' => "3\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "saturday\nsunday\n", 'expected_output' => "3\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'zero-one-knapsack',
                'title' => '0/1 Knapsack',
                'difficulty' => 'hard',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
You are given `N` items, each with a `weight` and a `value`, and a knapsack with maximum capacity `W`. Each item can be selected **at most once**. Find the maximum total value you can fit into the knapsack.

### Input Format
- First line: two integers `N` and `W`.
- Next `N` lines: two integers `weight value`.

### Output Format
- A single integer: the maximum achievable value.

### Constraints
- `1 <= N <= 200`
- `1 <= W <= 10^4`
MD,
                'test_cases' => [
                    ['stdin' => "3 4\n1 15\n3 20\n4 30\n", 'expected_output' => "35\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "3 50\n10 60\n20 100\n30 120\n", 'expected_output' => "220\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "2 5\n10 100\n6 50\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "4 7\n1 1\n3 4\n4 5\n5 7\n", 'expected_output' => "9\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "5 10\n2 3\n3 4\n4 8\n5 8\n9 10\n", 'expected_output' => "16\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'longest-common-subsequence',
                'title' => 'Longest Common Subsequence',
                'difficulty' => 'hard',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
Given two strings `A` and `B`, find the length of their **Longest Common Subsequence (LCS)**. A subsequence keeps relative character order but does not need to be contiguous.

### Input Format
- First line: string `A`.
- Second line: string `B`.

### Output Format
- A single integer: the length of the LCS.

### Constraints
- `1 <= |A|, |B| <= 1000`
MD,
                'test_cases' => [
                    ['stdin' => "abcde\nace\n", 'expected_output' => "3\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "abc\ndef\n", 'expected_output' => "0\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "abc\nabc\n", 'expected_output' => "3\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "AGGTAB\nGXTXAYB\n", 'expected_output' => "4\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "programming\ngaming\n", 'expected_output' => "6\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'maximum-subarray-sum',
                'title' => 'Maximum Subarray Sum (Kadane)',
                'difficulty' => 'hard',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
Given an integer array of length `N`, find the **contiguous non-empty subarray** with the largest sum and print that sum.

### Input Format
- First line: integer `N`.
- Second line: `N` space-separated integers.

### Output Format
- A single integer: the maximum subarray sum.

### Constraints
- `1 <= N <= 10^5`
- `-10^9 <= A[i] <= 10^9`
MD,
                'test_cases' => [
                    ['stdin' => "9\n-2 1 -3 4 -1 2 1 -5 4\n", 'expected_output' => "6\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "3\n-5 -2 -8\n", 'expected_output' => "-2\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "1\n7\n", 'expected_output' => "7\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "5\n5 4 -1 7 8\n", 'expected_output' => "23\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "6\n-1 3 -2 5 -10 4\n", 'expected_output' => "6\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'word-break',
                'title' => 'Word Break',
                'difficulty' => 'hard',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
Given a target string `S` and a dictionary of `M` words, determine whether `S` can be segmented into a sequence of one or more dictionary words (words may be reused).

### Input Format
- First line: string `S`.
- Second line: integer `M`.
- Third line: `M` space-separated dictionary words.

### Output Format
- Print `YES` if `S` can be segmented, otherwise `NO`.

### Constraints
- `1 <= |S| <= 1000`
- `1 <= M <= 1000`
MD,
                'test_cases' => [
                    ['stdin' => "leetcode\n2\nleet code\n", 'expected_output' => "YES\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "catsandog\n5\ncats dog sand and cat\n", 'expected_output' => "NO\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "applepenapple\n2\napple pen\n", 'expected_output' => "YES\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "aaaaaaa\n2\naaaa aaa\n", 'expected_output' => "YES\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "cars\n3\ncar ca rs\n", 'expected_output' => "YES\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'trapping-rain-water',
                'title' => 'Trapping Rain Water',
                'difficulty' => 'hard',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
Given `N` non-negative integers representing an elevation map where the width of each bar is `1`, compute how much rainwater it can trap after raining.

### Input Format
- First line: integer `N`.
- Second line: `N` non-negative space-separated integers.

### Output Format
- A single integer: total units of trapped water.

### Constraints
- `1 <= N <= 10^5`
- `0 <= H[i] <= 10^5`
MD,
                'test_cases' => [
                    ['stdin' => "12\n0 1 0 2 1 0 1 3 2 1 2 1\n", 'expected_output' => "6\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "6\n4 2 0 3 2 5\n", 'expected_output' => "9\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "3\n1 2 3\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "1\n5\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "5\n5 0 0 0 5\n", 'expected_output' => "15\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'unique-paths-obstacles',
                'title' => 'Unique Paths with Obstacles',
                'difficulty' => 'hard',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
A robot starts at the top-left corner `(0, 0)` of an `R x C` grid and wants to reach the bottom-right corner `(R-1, C-1)`. It can only move **right** or **down**. Cells marked `1` are obstacles; cells marked `0` are open.

Count the number of unique valid paths.

### Input Format
- First line: two integers `R` and `C`.
- Next `R` lines: `C` space-separated integers (`0` or `1`).

### Output Format
- A single integer: the number of unique paths.

### Constraints
- `1 <= R, C <= 30`
MD,
                'test_cases' => [
                    ['stdin' => "3 3\n0 0 0\n0 1 0\n0 0 0\n", 'expected_output' => "2\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "2 2\n0 1\n0 0\n", 'expected_output' => "1\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "2 2\n1 0\n0 0\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "3 3\n0 0 0\n0 0 0\n0 0 0\n", 'expected_output' => "6\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "3 4\n0 0 0 0\n0 1 0 0\n0 0 0 0\n", 'expected_output' => "4\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
            [
                'slug' => 'shortest-path-unweighted',
                'title' => 'Shortest Path in Unweighted Graph',
                'difficulty' => 'hard',
                'time_limit_sec' => 2.0,
                'description' => <<<'MD'
Given an **undirected, unweighted** graph with `N` vertices (numbered `1` to `N`) and `M` edges, find the shortest distance (minimum number of edges) from start vertex `S` to target vertex `T`. If `T` is unreachable, print `-1`.

### Input Format
- First line: two integers `N` and `M`.
- Next `M` lines: two integers `u v` representing an undirected edge between `u` and `v`.
- Last line: two integers `S` and `T`.

### Output Format
- A single integer: shortest distance from `S` to `T`, or `-1`.

### Constraints
- `1 <= N <= 10^4`
- `0 <= M <= 10^5`
MD,
                'test_cases' => [
                    ['stdin' => "5 5\n1 2\n2 3\n3 5\n1 4\n4 5\n1 5\n", 'expected_output' => "2\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "4 2\n1 2\n3 4\n1 4\n", 'expected_output' => "-1\n", 'is_sample' => true, 'points' => 20],
                    ['stdin' => "3 0\n2 2\n", 'expected_output' => "0\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "6 6\n1 2\n2 3\n3 4\n4 5\n5 6\n2 5\n1 6\n", 'expected_output' => "3\n", 'is_sample' => false, 'points' => 20],
                    ['stdin' => "5 4\n1 2\n2 3\n3 4\n4 5\n1 5\n", 'expected_output' => "4\n", 'is_sample' => false, 'points' => 20],
                ],
            ],
        ];
    }
}
